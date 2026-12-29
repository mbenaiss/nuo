/**
 * What the stylist does in a page of the shared browser. These functions run inside the page (their source is sent
 * through DevTools), so they use nothing from this file but their arguments.
 */
export interface Picture {
  /** The largest version worth showing on a phone. */
  image: string;
  /** The version the page shows, which the browser already holds. */
  shown: string;
  link?: string;
  /** What is written on its card: a caption, or a shop's brand, name and price. */
  text?: string;
}

export interface PageState {
  url: string;
  title: string;
  /** The page asks to sign in, or refuses an automated visit. */
  wall?: "login" | "refused";
}

/** The pictures of a wall of photos (Pinterest, Instagram, a shop's list), in reading order, without icons and avatars. */
export function readPictures(): Picture[] {
  const LEAST = 130;
  const WANTED = 640;
  const squash = (s: string) => s.replace(/\s+/g, " ").trim();
  const big = (el: Element) => {
    const b = el.getBoundingClientRect();
    return b.width >= LEAST && b.height >= LEAST && b.width / b.height > 0.35 && b.width / b.height < 1.9;
  };
  const address = (i: HTMLImageElement) => i.currentSrc || i.src;
  const times = new Map<string, number>();
  for (const i of document.images) times.set(address(i), (times.get(address(i)) ?? 0) + 1);
  // The same picture again and again is what a list shows until its own are loaded.
  const pictures = [...document.images].filter((i) => big(i) && i.naturalWidth >= 150 && /^https?:/.test(address(i)) && times.get(address(i))! < 3);
  // Those not loaded yet count too: without them, a card would take in its neighbors, and their links.
  const places = [...document.images].filter(big);
  const count = (el: Element) => places.filter((i) => el.contains(i)).length;
  const best = (img: HTMLImageElement) => {
    const width = img.getBoundingClientRect().width;
    const choices = (img.srcset || "")
      .split(/,\s+/)
      .map((c) => c.trim().split(/\s+/))
      .filter(([url]) => url)
      .map(([url, size]) => ({ url: new URL(url!, document.baseURI).href, width: /w$/.test(size ?? "") ? parseFloat(size!) : parseFloat(size ?? "1") * width }))
      .filter((c) => c.width > 0)
      .sort((a, b) => a.width - b.width);
    return (choices.find((c) => c.width >= WANTED) ?? choices.at(-1))?.url ?? address(img);
  };
  const seen = new Set<string>();
  const out: Picture[] = [];
  for (const img of pictures) {
    const image = best(img);
    // The card is the largest block that holds this picture and no other.
    let card: Element = img;
    for (let up = img.parentElement; up && up !== document.body && count(up) === 1; up = up.parentElement) card = up;
    // A card may also link to its brand: that address is short, and often on other cards.
    const elsewhere = (a: HTMLAnchorElement) => [...document.links].some((l) => l.href === a.href && !card.contains(l));
    const longest = (links: HTMLAnchorElement[]) => links.sort((a, b) => b.pathname.length - a.pathname.length)[0];
    let link = img.closest<HTMLAnchorElement>("a[href]") ?? undefined;
    // The nearest one to the picture.
    for (let up = img.parentElement; !link && up && card.contains(up); up = up.parentElement) {
      const links = [...up.querySelectorAll<HTMLAnchorElement>("a[href]")];
      link = links.find((a) => big(a)) ?? longest(links.filter((a) => !elsewhere(a))) ?? (up === card ? longest(links) : undefined);
    }
    const href = link && /^https?:/.test(link.href) ? link.href : undefined;
    const key = href ?? image;
    if (seen.has(key) || seen.has(image)) continue;
    seen.add(key).add(image);
    const written = squash((card as HTMLElement).innerText ?? "") || squash(link?.getAttribute("aria-label") ?? "") || squash(img.alt);
    out.push({ image, shown: address(img), ...(href ? { link: href } : {}), ...(written ? { text: written.slice(0, 220) } : {}) });
  }
  return out;
}

export interface Product {
  name?: string;
  brand?: string;
  /** As the page's language writes it, currency included. */
  price?: string;
  oldPrice?: string;
  image?: string;
  /** The photos of the article in the published data; the page often shows more (readGallery). */
  images: string[];
  available?: boolean;
  /** What the shop's customers give it. */
  rating?: { value: number; best: number; count?: number };
  colors: string[];
  sizes: { name: string; available?: boolean }[];
  /** Composition lines as printed ("100 % laine"). */
  materials: string[];
  description?: string;
}

/** A product page, from the data shops publish for search engines, completed by what the page shows. */
export function readProduct(): Product {
  type Node = Record<string, any>;
  const text = (v: any): string | undefined => {
    const s = typeof v === "string" ? v : typeof v === "number" ? String(v) : v && typeof v === "object" ? (v.name ?? v["@value"]) : undefined;
    if (typeof s !== "string") return undefined;
    let plain = s;
    try {
      plain = new DOMParser().parseFromString(s, "text/html").body.textContent ?? "";
    } catch {
      // Some sites forbid parsing (Trusted Types): the text stays as it is.
    }
    return plain.replace(/\s+/g, " ").trim() || undefined;
  };
  const list = (v: any): any[] => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);
  const is = (n: Node, type: string) => list(n["@type"]).some((t) => String(t).replace(/^.*[/#]/, "") === type);
  const found: Node[] = [];
  const walk = (v: any, depth = 0) => {
    if (!v || typeof v !== "object" || depth > 6) return;
    if (Array.isArray(v)) return v.forEach((x) => walk(x, depth + 1));
    if (is(v, "Product") || is(v, "ProductGroup")) return void found.push(v);
    for (const key of ["@graph", "mainEntity", "item", "itemListElement"]) walk(v[key], depth + 1);
  };
  for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      walk(JSON.parse(s.textContent ?? ""));
    } catch {}
  }
  const meta = (...names: string[]) => {
    for (const n of names) {
      const v = document.querySelector(`meta[property="${n}"],meta[name="${n}"],meta[itemprop="${n}"]`)?.getAttribute("content")?.trim();
      if (v) return v;
    }
    return undefined;
  };
  // Other products of the page (recommendations) come after its own.
  const main = found.find((n) => is(n, "ProductGroup")) ?? found.find((n) => n.offers) ?? found[0] ?? {};
  const variants = list(main.hasVariant).filter((v) => v && typeof v === "object" && !!(v.offers ?? v.size));
  const offers = [main, ...variants].flatMap((n) => list(n.offers).flatMap((o) => (o?.offers ? [o, ...list(o.offers)] : [o])).filter((o) => o && typeof o === "object"));
  const stock = (o: Node | undefined) => {
    const a = typeof o?.availability === "string" ? o.availability.replace(/^.*\//, "") : "";
    return /^(InStock|LimitedAvailability|OnlineOnly|PreOrder|BackOrder)$/i.test(a) ? true : /^(OutOfStock|SoldOut|Discontinued)$/i.test(a) ? false : undefined;
  };
  const number = (v: any) => {
    const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(/[^\d.,]/g, "").replace(/,(?=\d{1,2}$)/, ".").replace(/,/g, "")) : NaN;
    return Number.isFinite(n) && n > 0 ? n : undefined;
  };
  let currency: string | undefined;
  const inStock: number[] = [];
  const others: number[] = [];
  const before: number[] = [];
  for (const o of offers) {
    currency ??= o.priceCurrency;
    const specs = list(o.priceSpecification);
    currency ??= specs.find((p) => p?.priceCurrency)?.priceCurrency;
    const struck = (p: Node) => /Strikethrough|ListPrice|RegularPrice|SRP|MSRP/i.test(String(p?.priceType ?? ""));
    const price = number(o.price) ?? number(o.lowPrice) ?? number(specs.find((p) => !struck(p))?.price);
    const old = number(specs.find(struck)?.price);
    if (price) (stock(o) === false ? others : inStock).push(price);
    if (old) before.push(old);
  }
  const price = inStock[0] ?? others[0] ?? number(meta("product:sale_price:amount", "product:price:amount", "og:price:amount", "price"));
  const old = before[0] ?? number(meta("product:original_price:amount"));
  currency ??= meta("product:price:currency", "og:price:currency", "priceCurrency");
  const money = (n: number | undefined) => {
    if (n === undefined) return undefined;
    if (!currency) return String(n);
    try {
      return new Intl.NumberFormat(document.documentElement.lang || undefined, { style: "currency", currency, minimumFractionDigits: Number.isInteger(n) ? 0 : 2 }).format(n);
    } catch {
      return `${n} ${currency}`;
    }
  };
  // The page's own picture shows the color of its address; the published data often starts with a detail.
  const image = meta("og:image:secure_url", "og:image") ?? [main, ...variants].flatMap((n) => list(n.image)).map((i) => (typeof i === "string" ? i : (i?.contentUrl ?? i?.url))).find((i) => typeof i === "string" && i);
  const addresses = (n: Node | undefined) => [
    ...new Set(
      list(n?.image)
        .flatMap((i) => list(typeof i === "string" ? i : (i?.contentUrl ?? i?.url)))
        .filter((i) => typeof i === "string" && i)
        .map((i) => new URL(i, document.baseURI).href),
    ),
  ];
  // Without photos of its own, the group takes those of the variant this page is about, not of every color.
  const shownVariant = variants.find((v) => [v.url, v["@id"], ...list(v.offers).map((o) => o?.url)].some((u) => typeof u === "string" && URL.canParse(u, document.baseURI) && new URL(u, document.baseURI).href === location.href));
  const images = addresses(main).length ? addresses(main) : addresses(shownVariant ?? variants.find((v) => v.image));
  const marks = main.aggregateRating;
  const average = number(marks?.ratingValue);
  const best = number(marks?.bestRating) ?? 5;
  const votes = number(marks?.reviewCount) ?? number(marks?.ratingCount);
  const sizes = new Map<string, boolean | undefined>();
  const colors = new Set<string>();
  for (const n of [main, ...variants]) {
    for (const c of list(n.color)) if (text(c)) colors.add(text(c)!);
    for (const s of list(n.size)) {
      const name = text(s);
      if (!name) continue;
      const states = list(n.offers).map(stock);
      const state = states.includes(true) ? true : states.includes(false) ? false : undefined;
      sizes.set(name, sizes.get(name) === true || (state ?? sizes.get(name)));
    }
  }
  const states = offers.map(stock);
  // Without the published material, only what follows the word "composition": other products of the page have theirs.
  const printed = [...(document.body?.innerText ?? "").matchAll(/(?:composition|mati[èe]res?|materials?|fabric)\b[^%]{0,120}?(\d{1,3}(?:[.,]\d)?\s?%[^\n]{2,160})/giu)].map((m) => m[1]!.replace(/\s+/g, " ").trim());
  const published = [main, ...variants].flatMap((n) => list(n.material)).map(text).filter((m) => m !== undefined);
  const materials = [...new Set(published.length ? published : printed)];
  // A page's title often ends with the shop's name.
  const name = text(main.name) ?? (meta("og:title")?.split(/\s\|\s/)[0]!.trim() || undefined) ?? (document.querySelector("h1")?.innerText.replace(/\s+/g, " ").trim() || undefined);
  const old$ = old && price && old > price ? money(old) : undefined;
  const description = (text(main.description) ?? meta("og:description", "description"))?.slice(0, 300);
  const brand = text(main.brand);
  const available = states.includes(true) ? true : states.includes(false) ? false : undefined;
  return {
    ...(name ? { name } : {}),
    ...(brand ? { brand } : {}),
    ...(price ? { price: money(price) } : {}),
    ...(old$ ? { oldPrice: old$ } : {}),
    ...(image ? { image: new URL(image, document.baseURI).href } : {}),
    images,
    ...(available === undefined ? {} : { available }),
    ...(average && average <= best ? { rating: { value: average, best, ...(votes ? { count: votes } : {}) } } : {}),
    colors: [...colors].slice(0, 8),
    sizes: [...sizes].slice(0, 30).map(([name, available]) => ({ name, ...(available === undefined ? {} : { available }) })),
    materials: materials.slice(0, 3),
    ...(description ? { description } : {}),
  };
}

/** Whether the page is about one article: a shop's list may also publish products, those it lists. */
export function isArticle(): boolean {
  if (/product/i.test(document.querySelector('meta[property="og:type"]')?.getAttribute("content") ?? "")) return true;
  // Some shops only publish a price, without saying it is a product: a list has several, or none.
  if (document.querySelector('meta[property="product:price:amount"],meta[property="product:sale_price:amount"],meta[property="og:price:amount"]')) return true;
  if (new Set([...document.querySelectorAll('meta[itemprop="price"]')].map((m) => m.getAttribute("content"))).size === 1) return true;
  const about = (v: any, depth = 0): boolean => {
    if (!v || typeof v !== "object" || depth > 3) return false;
    if (Array.isArray(v)) return v.some((x) => about(x, depth + 1));
    if ([v["@type"]].flat().some((t) => /(^|[/#])Product(Group)?$/.test(String(t)))) return true;
    return about(v["@graph"], depth + 1) || about(v.mainEntity, depth + 1);
  };
  return [...document.querySelectorAll('script[type="application/ld+json"]')].some((s) => {
    try {
      return about(JSON.parse(s.textContent ?? ""));
    } catch {
      return false;
    }
  });
}

/**
 * Every photo of the article: the published ones, or those of the gallery the page shows around its main photo when it
 * holds more. The first is the main one.
 */
export function readGallery(published: string[], main: string | null): string[] {
  const MOST = 12;
  const WANTED = 1200;
  const LEAST = 400;
  const address = (u: string | null | undefined) => {
    if (!u || !URL.canParse(u, document.baseURI)) return undefined;
    const a = new URL(u, document.baseURI);
    return /^https?:$/.test(a.protocol) && !/\.svg$/i.test(a.pathname) ? a.href : undefined;
  };
  // A photo comes in many sizes: its address without what says the size.
  const key = (u: string) => {
    let a = new URL(u);
    const inner = a.searchParams.get("url") ?? a.searchParams.get("src");
    if (inner && URL.canParse(inner, a)) a = new URL(inner, a);
    const path = a.pathname
      .toLowerCase()
      .replace(/\/[^/]*\b(?:w|h|width|height)[_=]\d[^/]*(?=\/)/g, "")
      .replace(/[-_@.]?\d{2,4}x\d{0,4}(?=[-_.@/]|$)/g, "")
      .replace(/[-_](?:small|medium|large|thumb|thumbnail|zoom|grande)(?=\.|$)/g, "")
      .replace(/\.(?:jpe?g|png|webp|avif|gif)$/, "");
    return `${path}?${a.searchParams.get("id") ?? ""}`;
  };
  const once = (urls: (string | undefined)[]) => [...new Map(urls.filter((u) => u !== undefined).reverse().map((u) => [key(u), u])).values()].reverse();
  const list = once(published.map(address));
  const mainKey = main && address(main) ? key(address(main)!) : undefined;
  const known = new Set([...list.map(key), ...(mainKey ? [mainKey] : [])]);

  const elsewhere = (img: Element) => {
    const a = img.closest<HTMLAnchorElement>("a[href]");
    // Other articles are links to their page; a gallery's photos lead nowhere, or to their large version.
    return !!a && /^https?:$/.test(a.protocol) && a.pathname !== location.pathname && !/\.(?:jpe?g|png|webp|avif)$/i.test(a.pathname);
  };
  const photos: { img: HTMLImageElement; url: string; key: string; width: number }[] = [];
  for (const img of document.images) {
    if (img.closest("header, footer, nav") || elsewhere(img)) continue;
    const box = img.getBoundingClientRect();
    const [w, h] = img.naturalWidth ? [img.naturalWidth, img.naturalHeight] : [box.width, box.height];
    if (w && h && (w / h < 0.3 || w / h > 2.3)) continue;
    const sets = [img.srcset, img.dataset.srcset, ...[...(img.closest("picture")?.querySelectorAll("source") ?? [])].map((s) => s.srcset || s.dataset.srcset)];
    const choices = sets
      .flatMap((s) => (s ?? "").split(/,\s+/))
      .map((c) => c.trim().split(/\s+/))
      .map(([url, size]) => ({ url: address(url), width: /w$/.test(size ?? "") ? parseFloat(size!) : parseFloat(size ?? "1") * box.width }))
      .filter((c): c is { url: string; width: number } => !!c.url && c.width > 0)
      .sort((a, b) => a.width - b.width);
    const large = choices.find((c) => c.width >= WANTED) ?? choices.at(-1);
    const zoom = address(img.dataset.zoomImage ?? img.dataset.zoom ?? img.dataset.large);
    const plain = address(img.dataset.src) ?? address(img.currentSrc || img.src);
    const url = zoom ?? (large && large.width >= Math.max(LEAST, img.naturalWidth) ? large.url : plain);
    if (!url) continue;
    // Not loaded yet, its size is unknown: it counts if it stands in the gallery.
    const width = Math.max(large?.width ?? 0, img.naturalWidth, box.width * 1.5, zoom || (!img.naturalWidth && !box.width) ? LEAST : 0);
    if (width < LEAST && !known.has(key(url))) continue;
    photos.push({ img, url, key: key(url), width });
  }
  // The gallery is the largest block around the main photo that does not reach the name of the article.
  const anchor = photos.find((p) => p.key === mainKey) ?? photos.find((p) => known.has(p.key)) ?? photos[0];
  const title = document.querySelector("h1");
  const inside = (el: Element) => new Set(photos.filter((p) => el.contains(p.img)).map((p) => p.key)).size;
  let block: Element | undefined;
  for (let up = anchor?.img.parentElement; up && up !== document.body && !(title && up.contains(title)); up = up.parentElement) {
    block = up;
    if (!title && inside(up) > 1) break;
  }
  // In the order of the page, each in its largest version: its thumbnail often comes first.
  const largest = new Map<string, { url: string; width: number }>();
  for (const p of photos) if (block?.contains(p.img) && (largest.get(p.key)?.width ?? -1) < p.width) largest.set(p.key, p);
  const gallery = [...largest.values()].map((p) => p.url);
  const all = gallery.length > list.length ? gallery : list;
  if (!all.length) return main && address(main) ? [address(main)!] : [];
  const first = all.findIndex((u) => key(u) === mainKey);
  if (first > 0) all.unshift(...all.splice(first, 1));
  return all.slice(0, MOST);
}

/** What the page says in words, for an opinion on the article: care, cut, customers' comments. */
export function readText(): string {
  const MOST = 8000;
  const whole = document.querySelector<HTMLElement>("main, [role=main]")?.innerText ?? "";
  return (whole.length > 400 ? whole : (document.body?.innerText ?? "")).replace(/[ \t\u00a0]+/g, " ").replace(/\s*\n\s*/g, "\n").trim().slice(0, MOST);
}

/** Where the page stands: some sites answer with a sign-in page or a robot check instead of what was asked. */
export function readState(): PageState {
  const shown = document.body?.innerText ?? "";
  const refused =
    /access denied|accès refusé|verify you are human|vérifiez que vous êtes humain|are you a robot|n'êtes pas un robot|unusual traffic|pardon our interruption|captcha/i.test(`${document.title} ${shown.length < 2500 ? shown : ""}`) ||
    !!document.querySelector('iframe[src*="captcha-delivery.com"], iframe[src*="challenges.cloudflare.com"], #px-captcha');
  const login = /\/(login|signin|sign-in|accounts\/login|auth)\b/i.test(location.pathname) || [...document.querySelectorAll('input[type="password"]')].some((i) => i.getBoundingClientRect().width > 0);
  return { url: location.href, title: document.title, ...(refused ? { wall: "refused" as const } : login ? { wall: "login" as const } : {}) };
}

/** `crop` in hundredths of the photo, `turn` in degrees clockwise once it is cut. Gives a JPEG as a data address. */
export async function cutInPage(source: string, crop: number[], turn: number): Promise<string> {
  const LONGEST = 1200;
  const img = new Image();
  img.src = source;
  await img.decode();
  const [left, top, right, bottom] = crop as [number, number, number, number];
  const x = (left / 100) * img.naturalWidth;
  const y = (top / 100) * img.naturalHeight;
  const w = Math.max(1, ((right - left) / 100) * img.naturalWidth);
  const h = Math.max(1, ((bottom - top) / 100) * img.naturalHeight);
  const scale = Math.min(1, LONGEST / Math.max(w, h));
  const across = turn % 180 !== 0;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round((across ? h : w) * scale);
  canvas.height = Math.round((across ? w : h) * scale);
  const c = canvas.getContext("2d")!;
  // A cut-out without a background would come out black.
  c.fillStyle = "#fff";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.translate(canvas.width / 2, canvas.height / 2);
  c.rotate((turn * Math.PI) / 180);
  c.drawImage(img, x, y, w, h, (-w * scale) / 2, (-h * scale) / 2, w * scale, h * scale);
  return canvas.toDataURL("image/jpeg", 0.86);
}
