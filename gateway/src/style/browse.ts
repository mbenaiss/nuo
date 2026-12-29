import { mkdirSync, rmSync } from "node:fs";
import { join, relative } from "node:path";
import { Cdp } from "../browser/cdp";
import { cutInPage, isArticle, readGallery, readPictures, readProduct, readState, readText, type PageState, type Picture, type Product } from "./page";

const LOAD_MS = 20_000;
/** Pages read at the same time: more would look like a robot to the shops. */
const TOGETHER = 3;
const IMAGE_BYTES = 12 * 1024 * 1024;
const ON_A_SHEET = 16;
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif" };

export class StyleError extends Error {}

export interface Saved {
  /** Its number on the sheet, or the name a piece of the wardrobe goes by. */
  n: number | string;
  file: string;
}

export type FoundPicture = Picture & Saved & { n: number; source: string };
export interface Look {
  pictures: FoundPicture[];
  sheet?: string;
  /** Pages that gave little or nothing, with the reason. */
  problems: { url: string; site: string; wall?: PageState["wall"]; found: number }[];
}
export type FoundProduct = Product & { url: string; n: number; file?: string; problem?: string };

/** All a product page says of its article. */
export interface ArticlePage extends Product {
  /** Its address once redirected. */
  url: string;
  /** Why nothing could be read. */
  problem?: string;
  /** The page in words. */
  text: string;
  /** The main photo, for who judges the article. */
  photo?: { mime: string; bytes: Uint8Array };
}

const nothing = () => ({ images: [], colors: [], sizes: [], materials: [] });

export const siteName = (url: string) => {
  const host = new URL(url).hostname.replace(/^www\./, "");
  if (/(^|\.)pinterest\./.test(host) || host === "pin.it") return "Pinterest";
  if (/(^|\.)instagram\.com$/.test(host)) return "Instagram";
  return host;
};

/** Where a site shows what it has on a few words. Instagram has no search page to link to, only a page per tag. */
export function searchPages(query: string, sites: string[]): string[] {
  return sites.map((site) => {
    if (site === "pinterest") return `https://www.pinterest.com/search/pins/?q=${encodeURIComponent(query)}`;
    if (site === "instagram") {
      const tag = query.toLowerCase().normalize("NFD").replace(/[^\p{L}\p{N}]/gu, "");
      return `https://www.instagram.com/explore/tags/${encodeURIComponent(tag)}/`;
    }
    throw new StyleError(`--on knows pinterest and instagram, not ${site}: give the address of any other page instead`);
  });
}

/** One tab of the shared browser, closed at the end: the user's own tabs are never touched. */
export class Tab {
  private constructor(
    private readonly cdp: Cdp,
    private readonly target: string,
    private readonly session: string,
  ) {}

  /** `browserContextId`: a private window (Target.createBrowserContext), without the user's sign-ins. */
  static async open(cdp: Cdp, browserContextId?: string): Promise<Tab> {
    const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank", ...(browserContextId ? { browserContextId } : {}) });
    const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
    const tab = new Tab(cdp, targetId, sessionId);
    await tab.send("Page.enable");
    // Pages load their pictures only in a tab the user is looking at.
    await tab.send("Emulation.setFocusEmulationEnabled", { enabled: true });
    return tab;
  }

  send<T = any>(method: string, params: Record<string, unknown> = {}) {
    return this.cdp.send<T>(method, params, this.session);
  }

  async run<T>(read: (() => T) | string): Promise<T> {
    const expression = typeof read === "string" ? read : `(${read})()`;
    const r = await this.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description?.split("\n")[0] ?? "the page could not be read");
    return r.result.value as T;
  }

  async load(url: string): Promise<void> {
    const r = await this.send("Page.navigate", { url });
    if (r.errorText) throw new Error(r.errorText);
  }

  /** "" while the page is between two documents, as when it redirects. */
  stage(): Promise<string> {
    return this.run<string>("location.href === 'about:blank' ? '' : document.readyState").catch(() => "");
  }

  async go(url: string): Promise<void> {
    await this.load(url);
    const deadline = Date.now() + LOAD_MS;
    while (Date.now() < deadline) {
      await Bun.sleep(300);
      if ((await this.stage()) === "complete") return;
    }
  }

  /** A picture the page already holds, for the sites that only give it to their own pages. */
  async held(url: string): Promise<{ mime: string; bytes: Uint8Array } | undefined> {
    const { frameTree } = await this.send("Page.getResourceTree");
    const kept = (frameTree.resources as { url: string; mimeType: string }[]).find((r) => r.url === url);
    if (!kept) return undefined;
    const { content, base64Encoded } = await this.send("Page.getResourceContent", { frameId: frameTree.frame.id, url });
    return base64Encoded ? { mime: kept.mimeType, bytes: new Uint8Array(Buffer.from(content, "base64")) } : undefined;
  }

  async close() {
    await this.cdp.send("Target.closeTarget", { targetId: this.target }).catch(() => {});
  }
}

async function eachTogether<T, R>(items: T[], run: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(TOGETHER, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await run(items[i]!, i);
      }
    }),
  );
  return out;
}

export async function fetchImage(url: string, page: string): Promise<{ mime: string; bytes: Uint8Array } | undefined> {
  if (!/^https?:/.test(url)) return undefined;
  try {
    const res = await fetch(url, {
      headers: { accept: "image/webp,image/jpeg,image/png,image/*;q=0.5", referer: `${new URL(page).origin}/`, "user-agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36" },
      signal: AbortSignal.timeout(15_000),
    });
    const mime = res.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ?? "";
    if (!res.ok || !EXT[mime] || Number(res.headers.get("content-length") ?? 0) > IMAGE_BYTES) return undefined;
    const bytes = new Uint8Array(await res.arrayBuffer());
    return bytes.length > 1000 && bytes.length <= IMAGE_BYTES ? { mime, bytes } : undefined;
  } catch {
    return undefined;
  }
}

const dataAddress = (p: { mime: string; bytes: Uint8Array }) => `data:${p.mime};base64,${Buffer.from(p.bytes).toString("base64")}`;

async function keep(tab: Tab, p: { image: string; shown?: string }, page: string) {
  return (await fetchImage(p.image, page)) ?? (p.shown ? await tab.held(p.shown).catch(() => undefined) : undefined);
}

export const name = (n: number) => String(n).padStart(2, "0");

/** Every picture with its number on one image: the bot looks at a single file. */
async function drawSheet(cdp: Cdp, pictures: Saved[], out: string, called = "sheet.jpg"): Promise<string | undefined> {
  if (!pictures.length) return undefined;
  const path = join(out, called);
  const held = await Promise.all(pictures.map(async ({ n, file }) => ({ n, mime: Bun.file(file).type, bytes: await Bun.file(file).bytes() })));
  await Bun.write(path, await sheetOf(cdp, held));
  return path;
}

/** A JPEG, four pictures to a row. */
async function sheetOf(cdp: Cdp, pictures: { n: number | string; mime: string; bytes: Uint8Array }[], browserContextId?: string): Promise<Uint8Array> {
  const tab = await Tab.open(cdp, browserContextId);
  try {
    const cells = pictures.map((p) => `<figure><img src="${dataAddress(p)}"><b>${p.n}</b></figure>`);
    const { frameTree } = await tab.send("Page.getFrameTree");
    await tab.send("Page.setDocumentContent", {
      frameId: frameTree.frame.id,
      html: `<style>body{margin:0;width:1200px;display:grid;grid-template-columns:repeat(4,1fr);gap:8px;background:#fff}
figure{margin:0;position:relative;height:400px;background:#eee}img{width:100%;height:100%;object-fit:contain}
b{position:absolute;left:0;top:0;background:#000;color:#fff;font:bold 30px sans-serif;padding:4px 12px}</style>${cells.join("")}`,
    });
    await tab.run("Promise.all([...document.images].map((i) => i.decode().catch(() => {}))).then(() => true)");
    const height = Math.ceil(pictures.length / 4) * 408;
    const { data } = await tab.send("Page.captureScreenshot", { format: "jpeg", quality: 80, captureBeyondViewport: true, clip: { x: 0, y: 0, width: 1200, height, scale: 1 } });
    return Buffer.from(data, "base64");
  } finally {
    await tab.close();
  }
}

export function emptyFolder(out: string) {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
}

/** Scrolls as a reader would until `wanted` pictures are there or the page gives no more. */
async function gather(tab: Tab, wanted: number, { pause = 900, patience = 5 } = {}): Promise<Picture[]> {
  const all = new Map<string, Picture>();
  let still = 0;
  // A wall of photos drops the ones scrolled past, so they are read at each stop.
  for (let i = 0; i < 25 && all.size < wanted && still < patience; i++) {
    const before = all.size;
    for (const p of await tab.run(readPictures).catch(() => [] as Picture[])) if (!all.has(p.link ?? p.image)) all.set(p.link ?? p.image, p);
    still = all.size === before ? still + 1 : 0;
    if (all.size >= wanted) break;
    if (all.size) await tab.run("window.scrollBy(0, window.innerHeight * 0.8)").catch(() => {});
    await Bun.sleep(pause);
  }
  return [...all.values()].slice(0, wanted);
}

/** Part of a photo, in hundredths of its width and height: left, top, right, bottom. */
export type Crop = [number, number, number, number];
export interface CutPhoto {
  mime: "image/jpeg";
  dataBase64: string;
}

/**
 * Each photo cut to its garment, upright and small enough for a phone, in the shared browser: nothing else on the
 * machine reads pictures. A photo that cannot be read gives its reason.
 */
export async function cutPhotos(endpoint: string, photos: { file: string; crop?: Crop; turn?: number }[]): Promise<(CutPhoto | { problem: string })[]> {
  const cdp = await Cdp.connect(await browserSocket(endpoint));
  try {
    const tab = await Tab.open(cdp);
    try {
      const out: (CutPhoto | { problem: string })[] = [];
      for (const p of photos) {
        try {
          const file = Bun.file(p.file);
          const source = `data:${file.type};base64,${Buffer.from(await file.arrayBuffer()).toString("base64")}`;
          const cut = await tab.run<string>(`(${cutInPage})(${JSON.stringify(source)}, ${JSON.stringify(p.crop ?? [0, 0, 100, 100])}, ${p.turn ?? 0})`);
          out.push({ mime: "image/jpeg", dataBase64: cut.slice(cut.indexOf(",") + 1) });
        } catch (e) {
          out.push({ problem: `the photo ${p.file} cannot be read (${(e as Error).message})` });
        }
      }
      return out;
    } finally {
      await tab.close();
    }
  } finally {
    cdp.close();
  }
}

/** Every garment with its id, on as many images as it takes for the bot to see each one. */
export async function drawSheets(endpoint: string, pictures: Saved[], out: string): Promise<string[]> {
  const cdp = await Cdp.connect(await browserSocket(endpoint));
  try {
    const sheets: string[] = [];
    for (let i = 0; i < pictures.length; i += ON_A_SHEET) sheets.push((await drawSheet(cdp, pictures.slice(i, i + ON_A_SHEET), out, `sheet-${sheets.length + 1}.jpg`))!);
    return sheets;
  } finally {
    cdp.close();
  }
}

export async function look(endpoint: string, urls: string[], count: number, out: string): Promise<Look> {
  const cdp = await Cdp.connect(await browserSocket(endpoint));
  try {
    const share = Math.ceil(count / urls.length);
    const problems: Look["problems"] = [];
    const found = await eachTogether(urls, async (url) => {
      const tab = await Tab.open(cdp);
      const kept: { picture: Picture; mime: string; bytes: Uint8Array }[] = [];
      let state: PageState | undefined;
      try {
        await tab.go(url);
        for (const picture of await gather(tab, share + 3)) {
          if (kept.length === share) break;
          const file = await keep(tab, picture, url);
          if (file) kept.push({ picture, ...file });
        }
        state = await tab.run(readState);
      } catch (e) {
        console.error(`${url}: ${(e as Error).message}`);
      } finally {
        await tab.close();
      }
      if (kept.length < Math.min(4, share)) problems.push({ url, site: siteName(url), wall: state?.wall, found: kept.length });
      return kept.map((k) => ({ ...k, source: siteName(url) }));
    });
    emptyFolder(out);
    const pictures: FoundPicture[] = [];
    const seen = new Set<string>();
    // One from each page in turn, so that the first photos do not all come from the same site.
    for (let i = 0; i < share; i++) {
      for (const list of found) {
        const one = list[i];
        if (!one) continue;
        const hash = Bun.hash(one.bytes).toString();
        if (seen.has(hash)) continue;
        seen.add(hash);
        const n = pictures.length + 1;
        const file = join(out, `${name(n)}.${EXT[one.mime]}`);
        await Bun.write(file, one.bytes);
        pictures.push({ ...one.picture, n, file, source: one.source });
      }
    }
    return { pictures, sheet: await drawSheet(cdp, pictures, out), problems };
  } finally {
    cdp.close();
  }
}

/** Some shops write their product into the page after it is loaded, or load another page first. */
const WRITTEN_MS = 5_600;
/** The rest of a page whose article is known already: its photos, above all. */
const REST_MS = 1_500;

async function openProduct(tab: Tab, url: string): Promise<{ product: Product; state: PageState; problem?: string }> {
  await tab.load(url);
  const deadline = Date.now() + LOAD_MS;
  let product: Product | undefined;
  let complete: number | undefined;
  while (!product?.price && Date.now() < deadline && (!complete || Date.now() - complete < WRITTEN_MS)) {
    await Bun.sleep(250);
    const stage = await tab.stage();
    if (!stage || stage === "loading") continue;
    if (stage === "complete") complete ??= Date.now();
    product = await tab.run(readProduct).catch(() => product);
  }
  for (const rest = Date.now() + REST_MS; !complete && Date.now() < rest; await Bun.sleep(250)) if ((await tab.stage()) === "complete") break;
  product ??= await tab.run(readProduct);
  const state = await tab.run(readState);
  return { product, state, ...(state.wall ? { problem: state.wall === "login" ? "asks to sign in" : "refuses automated visits" } : {}) };
}

/** One article, with all its photos and what the page says, for its details in the app. */
export async function readArticle(endpoint: string, url: string): Promise<ArticlePage> {
  const cdp = await Cdp.connect(await browserSocket(endpoint));
  try {
    const tab = await Tab.open(cdp);
    try {
      const { product, state, problem } = await openProduct(tab, url);
      if (!product.price) return { ...nothing(), url: state.url, text: "", problem: problem ?? "no price found: probably not a product page, or gone" };
      const images = await tab.run<string[]>(`(${readGallery})(${JSON.stringify(product.images)}, ${JSON.stringify(product.image ?? null)})`);
      const text = await tab.run(readText);
      const main = images[0] ?? product.image;
      const photo = main ? await keep(tab, { image: main, shown: main }, url) : undefined;
      return { ...product, images, url: state.url, text, ...(photo ? { photo } : {}) };
    } finally {
      await tab.close();
    }
  } finally {
    cdp.close();
  }
}

export async function shop(endpoint: string, urls: string[], out: string): Promise<{ products: FoundProduct[]; sheet?: string }> {
  const cdp = await Cdp.connect(await browserSocket(endpoint));
  try {
    emptyFolder(out);
    const products = await eachTogether(urls, async (url, i): Promise<FoundProduct> => {
      const n = i + 1;
      const tab = await Tab.open(cdp);
      try {
        const { product, problem } = await openProduct(tab, url);
        if (problem && !product.price) return { ...nothing(), url, n, problem };
        const image = product.image && (await keep(tab, { image: product.image, shown: product.image }, url));
        const file = image ? join(out, `${name(n)}.${EXT[image.mime]}`) : undefined;
        if (image && file) await Bun.write(file, image.bytes);
        return { ...product, url, n, ...(file ? { file } : {}), ...(product.price ? {} : { problem: "no price found: probably not a product page, or gone" }) };
      } catch (e) {
        return { ...nothing(), url, n, problem: (e as Error).message };
      } finally {
        await tab.close();
      }
    });
    const pictured = products.flatMap((p) => (p.file ? [{ n: p.n, file: p.file }] : []));
    return { products, sheet: await drawSheet(cdp, pictured, out) };
  } finally {
    cdp.close();
  }
}

/** What a page shows to buy: the article it is about, or one of those a shop's list shows with its photo. */
export interface OnSale {
  url: string;
  /** The page of the article itself was read; else only its photo and its caption in a list. */
  read: boolean;
  photo: { mime: string; bytes: Uint8Array };
  /** The caption in the list: brand, name, price, as the shop writes them. */
  text?: string;
  product?: Product;
  /** All its page says, when all its photos could be read. */
  page?: ArticlePage;
}

/** Of one list, enough to see what the shop has. */
const ON_A_LIST = 16;
/** Pages open at the same time for one search, and of the same shop. */
const TABS = 16;
const TABS_EACH = 5;
/** What one page may take, then all those of a visit. */
const PAGE_MS = 14_000;
const VISIT_MS = 25_000;
/** Once most pages have answered, what the last ones still get. */
const MOST = 0.75;
const LAST_MS = 4_000;
/** A page still empty after that is loaded again: it often answers the second time. */
const EMPTY_MS = 4_000;

const within = <T>(ms: number, work: Promise<T>): Promise<T> => {
  let timer: Timer;
  const late = new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new Error("took too long")), ms)));
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
};

/**
 * Shops visited in a private window, without the user's sign-ins: which pages to open comes from a search made about a
 * stranger's post. `allowed` says which addresses may be opened or fetched.
 */
export class ShopWindow {
  /** Several outfits often want the same page. */
  private pages = new Map<string, Promise<OnSale[]>>();
  private waiting: { site: string; go: () => void }[] = [];
  private busy: string[] = [];
  private closed = false;

  private constructor(
    private readonly cdp: Cdp,
    private readonly context: string,
    private readonly allowed: (url: string) => boolean,
  ) {}

  static async open(socket: string, allowed: (url: string) => boolean): Promise<ShopWindow> {
    const cdp = await Cdp.connect(socket);
    try {
      const { browserContextId } = await cdp.send<{ browserContextId: string }>("Target.createBrowserContext", { disposeOnDetach: true });
      return new ShopWindow(cdp, browserContextId, allowed);
    } catch (e) {
      cdp.close();
      throw e;
    }
  }

  /**
   * What each page has to sell, in the order of the pages; one that shows nothing, refuses or is much slower than the others
   * gives nothing. `soon`: before the pages asked for earlier.
   */
  visit(urls: string[], soon = false): Promise<OnSale[][]> {
    const out: OnSale[][] = urls.map(() => []);
    return new Promise((resolve) => {
      let left = urls.length;
      let timer: Timer | undefined;
      const end = () => (clearTimeout(timer), resolve(out));
      if (!left) return end();
      timer = setTimeout(end, VISIT_MS);
      urls.forEach((url, i) => {
        void this.page(url, soon).then((found) => {
          out[i] = found;
          left--;
          if (!left) return end();
          if (urls.length - left !== Math.ceil(urls.length * MOST)) return;
          clearTimeout(timer);
          timer = setTimeout(end, LAST_MS);
        });
      });
    });
  }

  private page(url: string, soon: boolean): Promise<OnSale[]> {
    let page = this.pages.get(url);
    if (!page) this.pages.set(url, (page = this.allowed(url) ? this.inTurn(url, soon) : Promise.resolve([])));
    return page;
  }

  private async inTurn(url: string, soon: boolean): Promise<OnSale[]> {
    const site = siteName(url);
    await new Promise<void>((go) => {
      this.waiting[soon ? "unshift" : "push"]({ site, go });
      this.next();
    });
    try {
      if (this.closed) return [];
      const tab = await Tab.open(this.cdp, this.context);
      try {
        return await within(PAGE_MS, this.read(tab, url));
      } finally {
        await tab.close();
      }
    } catch (e) {
      if (!this.closed) console.warn(`[shops] ${site}: ${(e as Error).message}`);
      return [];
    } finally {
      this.busy.splice(this.busy.indexOf(site), 1);
      this.next();
    }
  }

  private next() {
    while (this.busy.length < TABS) {
      const at = this.waiting.findIndex((w) => this.busy.filter((s) => s === w.site).length < TABS_EACH);
      if (at < 0) return;
      const [{ site, go }] = this.waiting.splice(at, 1) as [{ site: string; go: () => void }];
      this.busy.push(site);
      go();
    }
  }

  /** As soon as the page shows an article or a list: the rest of its scripts and pictures are not waited for. */
  private async read(tab: Tab, url: string): Promise<OnSale[]> {
    await tab.load(url);
    let since = 0;
    let again = false;
    for (const end = Date.now() + PAGE_MS - 1000; Date.now() < end && !this.closed; ) {
      await Bun.sleep(250);
      const stage = await tab.stage();
      if (!stage || stage === "loading") continue;
      since ||= Date.now();
      const waited = Date.now() - since;
      const state = await tab.run(readState).catch(() => undefined);
      if (!state) continue;
      if (!this.allowed(state.url)) return [];
      if (state.wall) {
        if (waited > EMPTY_MS) return [];
        continue;
      }
      const product = await tab.run(readProduct).catch(() => undefined);
      if (await tab.run(isArticle).catch(() => false)) {
        // Without its price yet; its other photos are not other articles.
        if (!product?.price) continue;
        const article = await this.article(tab, state.url, product);
        return article ? [article] : [];
      }
      const shown = (await tab.run(readPictures).catch(() => [])).filter((p) => p.link && p.text).length;
      // An article's page may show others before it says what it is about.
      if (shown >= 8 ? waited > 1000 : shown && waited > 3000) {
        const list = await this.list(tab, state.url);
        if (list.length) return list;
      }
      if (!again && !shown && stage === "complete" && waited > EMPTY_MS) {
        again = true;
        since = 0;
        await tab.load(url);
      }
    }
    return [];
  }

  private async article(tab: Tab, url: string, product: Product): Promise<OnSale | undefined> {
    if (!product.image || !this.allowed(product.image)) return undefined;
    const gallery = async () => {
      const read = () => tab.run<string[]>(`(${readGallery})(${JSON.stringify(product.images)}, ${JSON.stringify(product.image)})`).catch(() => [] as string[]);
      const images = await read();
      if (images.length > 1) return images;
      await Bun.sleep(700);
      return read();
    };
    const [photo, images, text] = await Promise.all([keep(tab, { image: product.image, shown: product.image }, url), gallery(), tab.run(readText).catch(() => "")]);
    if (!photo) return undefined;
    return { url, read: true, photo, product, ...(images.length > 1 && text ? { page: { ...product, images, url, text, photo } } : {}) };
  }

  private async list(tab: Tab, page: string): Promise<OnSale[]> {
    const site = siteName(page);
    const found = await Promise.all(
      (await gather(tab, ON_A_LIST, { pause: 400, patience: 4 })).map(async (p): Promise<OnSale | undefined> => {
        // Its own articles only, not the advertisements nor the links of the menu to other sites.
        if (!p.link || !p.text || siteName(p.link) !== site || !this.allowed(p.link) || !this.allowed(p.image)) return undefined;
        const photo = await keep(tab, p, page);
        return photo && { url: p.link, read: false, photo, text: p.text };
      }),
    );
    return found.filter((s) => s !== undefined);
  }

  /** The photos numbered on as many images as it takes to see each one. */
  async sheets(photos: { n: number; mime: string; bytes: Uint8Array }[]): Promise<{ mime: string; bytes: Uint8Array }[]> {
    const parts = Array.from({ length: Math.ceil(photos.length / ON_A_SHEET) }, (_, i) => photos.slice(i * ON_A_SHEET, (i + 1) * ON_A_SHEET));
    return Promise.all(parts.map(async (part) => ({ mime: "image/jpeg", bytes: await sheetOf(this.cdp, part, this.context) })));
  }

  /** A photo small enough to keep, in a format every phone reads. */
  async small(photo: { mime: string; bytes: Uint8Array }): Promise<Uint8Array> {
    const tab = await Tab.open(this.cdp, this.context);
    try {
      const cut = await tab.run<string>(`(${cutInPage})(${JSON.stringify(dataAddress(photo))}, [0, 0, 100, 100], 0)`);
      return Buffer.from(cut.slice(cut.indexOf(",") + 1), "base64");
    } finally {
      await tab.close();
    }
  }

  async close() {
    this.closed = true;
    for (const w of this.waiting.splice(0)) w.go();
    await this.cdp.send("Target.disposeBrowserContext", { browserContextId: this.context }).catch(() => {});
    this.cdp.close();
  }
}

export async function browserSocket(endpoint: string): Promise<string> {
  const res = await fetch(`${endpoint}/json/version`, { signal: AbortSignal.timeout(5000) });
  const { webSocketDebuggerUrl } = (await res.json()) as { webSocketDebuggerUrl?: string };
  if (!webSocketDebuggerUrl) throw new StyleError("the shared browser does not answer");
  return webSocketDebuggerUrl;
}

/** As a card names it: relative to the bot's folder, which is where it runs the command. */
export const cardPath = (file: string) => {
  const path = relative(process.cwd(), file);
  return path.startsWith("..") ? file : path;
};
