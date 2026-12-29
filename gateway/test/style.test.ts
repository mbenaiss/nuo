import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { effectiveInstructions } from "../src/bots/instructions";
import type { BotConfig } from "../src/protocol";
import { publishArtifacts } from "../src/runner/artifacts";
import { look, readArticle, ShopWindow, searchPages, shop, type FoundProduct } from "../src/style/browse";
import { lookReport, shopReport } from "../src/style/cli";
import { guide } from "../src/style/guide";

const card = (report: string, kind: string) => JSON.parse(report.split("\n").find((l) => l.startsWith(`::${kind} `))!.slice(kind.length + 3));

describe("stylist: where to look and what the bot reads", () => {
  test("words become a Pinterest search and an Instagram tag", () => {
    expect(searchPages("Tenue homme été", ["pinterest", "instagram"])).toEqual([
      "https://www.pinterest.com/search/pins/?q=Tenue%20homme%20%C3%A9t%C3%A9",
      "https://www.instagram.com/explore/tags/tenuehommeete/",
    ]);
    expect(() => searchPages("manteau", ["tiktok"])).toThrow("--on knows pinterest and instagram");
  });

  test("a board gives a card to choose from, a shop's list does not", () => {
    const photo = { image: "https://i.pinimg.com/736x/a.jpg", shown: "https://i.pinimg.com/236x/a.jpg", link: "https://www.pinterest.com/pin/1/", text: "Manteau long" };
    const board = lookReport({ pictures: [{ ...photo, n: 1, file: join(process.cwd(), "artifacts/style/manteau/01.jpg"), source: "Pinterest" }], problems: [{ url: "https://www.instagram.com/explore/tags/manteau/", site: "Instagram", wall: "login", found: 0 }] });
    expect(card(board, "inspirations").items).toEqual([{ id: 1, image: "artifacts/style/manteau/01.jpg", source: "Pinterest", url: "https://www.pinterest.com/pin/1/" }]);
    expect(board).toContain('browser-login-needed --site "Instagram"');
    const list = lookReport({ pictures: [{ ...photo, n: 1, file: "/x/01.jpg", source: "lumen.example" }], problems: [] });
    expect(list).not.toContain("::inspirations");
  });

  test("an article out of stock or not read is reported but left out of the card", () => {
    const base = { images: [], colors: [], sizes: [], materials: [] };
    const products: FoundProduct[] = [
      { ...base, n: 1, url: "https://lumen.example/a", name: "Damavand", brand: "Napapijri", price: "78 €", oldPrice: "130 €", available: true, sizes: [{ name: "M", available: true }, { name: "L", available: false }] },
      { ...base, n: 2, url: "https://lumen.example/b", name: "Pull", price: "65 €", available: false },
      { ...base, n: 3, url: "https://lumen.example/c", problem: "refuses automated visits" },
    ];
    const report = shopReport(products);
    expect(report).toContain("sizes: M, L (out of stock)");
    expect(report).toContain("OUT OF STOCK");
    expect(report).toContain("NOT READ, refuses automated visits");
    expect(report).toContain("material: not on the page");
    expect(card(report, "articles").items).toEqual([{ name: "Damavand", brand: "Napapijri", price: "78 €", oldPrice: "130 €", url: "https://lumen.example/a" }]);
  });

  test("only the bots that use the shared browser are stylists", () => {
    const config = { name: "Cobot", instructions: "Tu aides.", permissionPolicy: "auto", toolServers: [] } as unknown as BotConfig;
    const browser = { cli: "nuo-browser", endpoint: "http://127.0.0.1:9222", profileDir: "/p" };
    const read = (c: BotConfig, b?: typeof browser) => effectiveInstructions(c, undefined, "", undefined, b, "", undefined, undefined, undefined, "nuo-style");
    expect(read(config, browser)).toContain("`nuo-style guide`");
    expect(read(config)).not.toContain("nuo-style");
    expect(read({ ...config, permissionPolicy: "readonly" }, browser)).not.toContain("nuo-style");
    expect(guide("nuo-style")).toContain('nuo-style look "');
  });
});

describe("photos of a card of several", () => {
  const dir = mkdtempSync(join(tmpdir(), "nuo-style-cards-"));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  test("files of the bot get an address, a lost one leaves the board but not the articles", async () => {
    mkdirSync(join(dir, "bot"));
    writeFileSync(join(dir, "bot", "01.jpg"), "jpg");
    writeFileSync(join(dir, "secret.jpg"), "secret");
    let n = 0;
    const options = { bases: [join(dir, "bot")], roots: [join(dir, "bot")], save: async () => `m${++n}.jpg` };
    const text = [
      '::inspirations {"title":"Lesquelles ?","items":[{"id":1,"image":"01.jpg"},{"id":2,"image":"../secret.jpg"},{"id":3,"image":"https://i.example/3.jpg"}]}',
      '::articles {"items":[{"name":"Pull","image":"01.jpg","url":"https://lumen.example/a"},{"name":"Gilet","image":"02.jpg"}]}',
      '::articles {"items":[{"name":"Pull","image":"//cdn.example/a.jpg"}]}',
    ];
    const lines = (await publishArtifacts(text.join("\n"), options)).split("\n");
    expect(JSON.parse(lines[0]!.slice("::inspirations ".length)).items).toEqual([{ id: 1, image: "/api/media/m1.jpg" }, { id: 3, image: "https://i.example/3.jpg" }]);
    expect(JSON.parse(lines[1]!.slice("::articles ".length)).items).toEqual([{ name: "Pull", image: "/api/media/m2.jpg", url: "https://lumen.example/a" }, { name: "Gilet" }]);
    expect(lines[2]).toBe(text[2]!);
    // While the turn goes on, a card with a photo not written yet waits for the end.
    expect(await publishArtifacts(text[1]!, { ...options, later: true })).toBe(text[1]!);
  });
});

// The pages are read by a real browser: DevTools and layout cannot be faked. Skipped where there is none.
const CHROME = [process.env.NUO_BROWSER_BIN, "/usr/bin/google-chrome", "/usr/bin/chromium", "/opt/pw-browsers/chromium"].find((p) => p && existsSync(p));

describe.skipIf(!CHROME)("stylist: reading real pages", () => {
  const dir = mkdtempSync(join(tmpdir(), "nuo-style-"));
  let chrome: ReturnType<typeof Bun.spawn>;
  let site: ReturnType<typeof Bun.serve>;
  let endpoint = "";
  let base = "";
  let hurried = 0;

  // A photo of its own per number, large enough to pass for one.
  const bmp = (n: number) => {
    const w = 300, h = 400, row = Math.ceil((w * 3) / 4) * 4;
    const b = Buffer.alloc(54 + row * h, (n * 37) % 256);
    b.fill(0, 0, 54);
    b.write("BM");
    b.writeUInt32LE(b.length, 2);
    b.writeUInt32LE(54, 10);
    b.writeUInt32LE(40, 14);
    b.writeInt32LE(w, 18);
    b.writeInt32LE(h, 22);
    b.writeUInt16LE(1, 26);
    b.writeUInt16LE(24, 28);
    return b;
  };

  beforeAll(async () => {
    site = Bun.serve({
      port: 0,
      fetch(req) {
        const { pathname } = new URL(req.url);
        const html = (body: string) => new Response(`<!doctype html><html lang="fr"><body style="margin:0">${body}</body></html>`, { headers: { "content-type": "text/html; charset=utf-8" } });
        const photo = pathname.match(/^\/photo-(\d+)(-small|_\d+x\d+)?\.png$/);
        // Browsers read the format in the bytes: the declared type is what the stylist checks.
        if (photo) return new Response(bmp(Number(photo[1])), { headers: { "content-type": "image/png" } });
        if (pathname === "/wall") {
          const pin = (n: number) =>
            `<div style="width:236px;height:354px;float:left"><a href="/pin/${n}"><img alt="Épingle" width="236" height="320" src="/photo-${n}-small.png" srcset="/photo-${n}-small.png 1x, /photo-${n}.png 3x, /originals/${n}.png 9x"></a><span>Look ${n}</span></div>`;
          return html(`<img src="/photo-99.png" width="32" height="32">${[1, 2, 3, 4, 5, 6].map(pin).join("")}
            <div style="clear:both;height:3000px"></div><div id="more"></div>
            <script>let done; addEventListener("scroll", () => { if (done || scrollY < 900) return; done = true; document.querySelector("#more").innerHTML = ${JSON.stringify([7, 8].map(pin).join(""))} })</script>`);
        }
        if (pathname === "/brands")
          return html([1, 2, 3].map((n) => `<div style="width:236px;height:354px;float:left"><img alt="" width="236" height="320" src="/photo-${n}.png"><a href="/b/${n < 3 ? "sandro" : "maje"}">Marque</a> <a href="/p/veste-${n}">Veste ${n}</a></div>`).join(""));
        // The second card's picture is still to come.
        if (pathname === "/coming")
          return html(`<div>${[1, 2, 3].map((n) => `<div style="width:236px;height:354px;float:left"><div><img alt="" width="236" height="320" src="${n === 2 ? "/slow.png" : `/photo-${n}.png`}"></div><a href="/p/${n === 2 ? "un-pantalon-au-nom-bien-plus-long" : `veste-${n}`}">Article ${n}</a></div>`).join("")}</div>`);
        if (pathname === "/hurried")
          return html(++hurried < 2 ? "" : `<meta property="og:type" content="product"><meta property="og:title" content="Gilet"><meta property="og:image" content="/photo-3.png"><meta property="product:price:amount" content="40"><meta property="product:price:currency" content="EUR">`);
        if (pathname === "/unsaid")
          return html(`<meta property="og:type" content="article"><meta property="og:title" content="Blouson | LUMEN France"><meta property="og:image" content="/photo-5.png"><meta itemprop="price" content="79.99"><meta itemprop="priceCurrency" content="EUR"><img width="300" height="400" src="/photo-6.png"><a href="/marque">Marque</a>`);
        // Without a body for a moment, as a shop that builds its page itself.
        if (pathname === "/bare")
          return html(`<script>document.body.remove(); setTimeout(() => { document.documentElement.append(document.createElement("body")); document.body.innerHTML = '<meta property="og:type" content="product"><meta property="og:title" content="Manteau"><meta property="og:image" content="/photo-4.png"><meta property="product:price:amount" content="90"><meta property="product:price:currency" content="EUR">'; }, 1200)</script>`);
        if (pathname === "/login") return html('<form><input type="password"></form>');
        if (pathname === "/pull")
          return html(`<h1>Pull</h1><p>-40% sur tout. Vous aimerez : Pull 100% cachemire</p><script type="application/ld+json">${JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
              { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", name: "Pulls", item: "https://lumen.example/pulls" }] },
              {
                "@type": "ProductGroup",
                name: "Pull &agrave; col zippé",
                brand: { "@type": "Brand", name: "Lumen" },
                material: "80% Laine, 20% Polyamide",
                image: ["/photo-5.png"],
                hasVariant: ["S", "M", "L"].map((size, i) => ({
                  "@type": "Product",
                  size,
                  color: "Marine",
                  offers: { "@type": "Offer", price: i ? "78.00" : "90", priceCurrency: "EUR", availability: `https://schema.org/${i ? "InStock" : "OutOfStock"}`, priceSpecification: { priceType: "https://schema.org/StrikethroughPrice", price: 130 } },
                })),
              },
            ],
          })}</script>`);
        // One photo published, the others in a carousel: thumbnails, a slide not loaded yet, then other articles.
        if (pathname === "/chemise")
          return html(`<header><img src="/photo-50.png"></header><main>
            <div><div><button><img src="/photo-1-small.png" width="60" height="80"></button><button><img src="/photo-2-small.png" width="60" height="80"></button></div>
              <div style="display:flex;overflow:hidden;width:420px">${[1, 2, 3].map((n) => `<img width="420" height="560" src="/photo-${n}_420x560.png" srcset="/photo-${n}_420x560.png 420w, /photo-${n}_1200x1600.png 1200w, /photo-${n}_2400x3200.png 2400w">`).join("")}
              <img style="display:none" data-src="/photo-4.png"></div></div>
            <div><h1>Chemise Kenneth</h1><p>Popeline de coton, tissée en Italie.</p></div>
            <section><a href="/pull"><img width="420" height="560" src="/photo-9.png"></a></section></main>
            <script type="application/ld+json">${JSON.stringify({ "@type": "Product", name: "Chemise Kenneth", image: "/photo-2.png", aggregateRating: { ratingValue: "4,6", reviewCount: 128 }, offers: { price: 69, priceCurrency: "EUR", availability: "InStock" } })}</script>`);
        // Its product comes from a script, a while after the page.
        if (pathname === "/late")
          return html(`<p>Composition : 100 % coton</p><script>setTimeout(() => { for (const [p, c] of [["og:title","Chemise"],["product:price:amount","49,90"],["product:price:currency","EUR"]]) { const m = document.createElement("meta"); m.setAttribute("property", p); m.content = c; document.head.append(m) } }, 1200)</script>`);
        return new Response("Not found", { status: 404 });
      },
    });
    base = `http://127.0.0.1:${site.port}`;
    chrome = Bun.spawn([CHROME!, "--headless=new", "--no-sandbox", "--no-proxy-server", "--remote-debugging-port=0", `--user-data-dir=${join(dir, "profile")}`, "about:blank"], { stdout: "ignore", stderr: "ignore" });
    const portFile = join(dir, "profile", "DevToolsActivePort");
    for (let i = 0; i < 100 && !existsSync(portFile); i++) await Bun.sleep(100);
    await Bun.sleep(100);
    endpoint = `http://127.0.0.1:${readFileSync(portFile, "utf8").split("\n")[0]}`;
  }, 30_000);

  afterAll(async () => {
    chrome?.kill();
    await chrome?.exited;
    site?.stop(true);
    rmSync(dir, { recursive: true, force: true });
  });

  const tabs = async () => ((await (await fetch(`${endpoint}/json/list`)).json()) as { type: string }[]).filter((t) => t.type === "page").length;

  test("a wall of photos is scrolled, icons are left out and each photo keeps its link and its largest useful size", async () => {
    const before = await tabs();
    const r = await look(endpoint, [`${base}/wall`], 8, join(dir, "look"));
    expect(r.pictures.map((p) => p.link)).toEqual([1, 2, 3, 4, 5, 6, 7, 8].map((n) => `${base}/pin/${n}`));
    expect(r.pictures[0]).toMatchObject({ n: 1, image: `${base}/photo-1.png`, text: "Look 1" });
    expect(r.pictures.every((p) => existsSync(p.file))).toBe(true);
    expect(Bun.file(r.sheet!).size).toBeGreaterThan(5000);
    expect(r.problems).toEqual([]);
    expect(await tabs()).toBe(before);
  }, 60_000);

  test("a page that asks to sign in is named, and the others still give their photos", async () => {
    const r = await look(endpoint, [`${base}/login`, `${base}/wall`], 4, join(dir, "login"));
    expect(r.pictures).toHaveLength(2);
    expect(r.problems).toEqual([{ url: `${base}/login`, site: "127.0.0.1", wall: "login", found: 0 }]);
  }, 60_000);

  test("product pages give the price in stock, the sizes and the material of the product itself", async () => {
    const { products, sheet } = await shop(endpoint, [`${base}/pull`, `${base}/late`, `${base}/gone`], join(dir, "shop"));
    expect(products[0]).toMatchObject({
      name: "Pull à col zippé",
      brand: "Lumen",
      available: true,
      colors: ["Marine"],
      sizes: [{ name: "S", available: false }, { name: "M", available: true }, { name: "L", available: true }],
      materials: ["80% Laine, 20% Polyamide"],
    });
    expect(products[0]!.price?.replace(/\s/g, " ")).toBe("78 €");
    expect(products[0]!.oldPrice?.replace(/\s/g, " ")).toBe("130 €");
    expect(existsSync(products[0]!.file!)).toBe(true);
    expect(products[1]).toMatchObject({ name: "Chemise", materials: ["100 % coton"] });
    expect(products[1]!.price?.replace(/\s/g, " ")).toBe("49,90 €");
    expect(products[2]!.problem).toContain("no price found");
    expect(existsSync(sheet!)).toBe(true);
  }, 60_000);

  test("a page found by a search is an article or a shop's list, seen without the user's sign-ins", async () => {
    const socket = ((await (await fetch(`${endpoint}/json/version`)).json()) as { webSocketDebuggerUrl: string }).webSocketDebuggerUrl;
    const shops = await ShopWindow.open(socket, (url) => url.startsWith(base) && !url.endsWith("/pin/2"));
    try {
      const [pull, wall, login, late, elsewhere] = await shops.visit([`${base}/pull`, `${base}/wall`, `${base}/login`, `${base}/gone`, "http://127.0.0.1:1/x"]);
      expect(pull).toMatchObject([{ url: `${base}/pull`, read: true, product: { name: "Pull à col zippé" }, photo: { mime: "image/png" } }]);
      expect(wall!.map((s) => [s.url, s.read, s.text])).toEqual([1, 3, 4, 5, 6, 7, 8].map((n) => [`${base}/pin/${n}`, false, `Look ${n}`]));
      expect([login, late, elsewhere]).toEqual([[], [], []]);
      // The article's address and not its brand's; a page empty the first time, or without a body yet, is read all the same.
      const [brands, again, bare, unsaid] = await shops.visit(["brands", "hurried", "bare", "unsaid"].map((p) => `${base}/${p}`));
      expect(brands!.map((s) => s.url)).toEqual([1, 2, 3].map((n) => `${base}/p/veste-${n}`));
      const [coming] = await shops.visit([`${base}/coming`]);
      expect(coming!.map((s) => [s.url, s.text])).toEqual([1, 3].map((n) => [`${base}/p/veste-${n}`, `Article ${n}`]));
      expect([again, bare, unsaid].map((l) => l!.map((s) => s.product?.name))).toEqual([["Gilet"], ["Manteau"], ["Blouson"]]);
      // Asked for again, a page is not opened again; one with all its photos says all that its details show.
      const [same, shirt] = await shops.visit([`${base}/pull`, `${base}/chemise`]);
      expect(same).toBe(pull!);
      expect(shirt![0]!.page).toMatchObject({ url: `${base}/chemise`, name: "Chemise Kenneth", text: expect.stringContaining("tissée en Italie") });
      expect(shirt![0]!.page!.images).toHaveLength(4);
      const sheets = await shops.sheets(Array.from({ length: 17 }, (_, i) => ({ n: i + 1, ...wall![i % 7]!.photo })));
      expect(sheets.map((s) => s.bytes.length > 3000)).toEqual([true, true]);
      expect([...(await shops.small(pull![0]!.photo)).slice(0, 2)]).toEqual([0xff, 0xd8]);
    } finally {
      await shops.close();
    }
  }, 60_000);

  test("an article gives every photo of its gallery once, the main one first, and what its page says", async () => {
    const before = await tabs();
    const a = await readArticle(endpoint, `${base}/chemise`);
    expect(a.images).toEqual([2, 1, 3].map((n) => `${base}/photo-${n}_1200x1600.png`).concat(`${base}/photo-4.png`));
    expect(a).toMatchObject({ name: "Chemise Kenneth", available: true, rating: { value: 4.6, best: 5, count: 128 }, url: `${base}/chemise` });
    expect(a.text).toContain("tissée en Italie");
    expect(a.photo?.mime).toBe("image/png");
    // Nothing but the published photo on a page without a gallery, and nothing at all behind a sign-in.
    expect((await readArticle(endpoint, `${base}/pull`)).images).toEqual([`${base}/photo-5.png`]);
    expect(await readArticle(endpoint, `${base}/login`)).toMatchObject({ problem: "asks to sign in", images: [] });
    // Chrome says a tab is closed a moment before it is.
    for (let i = 0; i < 20 && (await tabs()) > before; i++) await Bun.sleep(100);
    expect(await tabs()).toBeLessThanOrEqual(before);
  }, 60_000);
});
