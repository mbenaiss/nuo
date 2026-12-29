import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import { effectiveInstructions } from "../src/bots/instructions";
import type { BotConfig } from "../src/protocol";
import { wardrobeGuide } from "../src/style/guide";
import { filterPieces, outfitsCard, pieceLine, readCrop, reviewReport } from "../src/style/wardrobe";
import type { Outfit, Piece } from "../src/wardrobe/service";
import { startTestApp, type TestApp } from "./helpers";

const piece = (ref: string, name: string, over: Partial<Piece> = {}): Piece => ({ id: `${ref}00`, ref, name, colors: [], seasons: [], styles: [], worn: 0, gone: false, image: `/api/data/files?path=${ref}`, ...over });
const card = (report: string) => JSON.parse(report.split("\n").find((l) => l.startsWith("::outfits "))!.slice("::outfits ".length));

describe("what the stylist reads of the wardrobe", () => {
  const marine = piece("a1b2c3", "Pull col zippé marine", { category: "Pulls", colors: ["Marine"], seasons: ["Automne", "Hiver"], styles: ["Bureau"], brand: "Uniqlo", size: "M", worn: 3, lastWorn: "2026-12-20" });
  const chino = piece("d4e5f6", "Chino beige", { category: "Pantalons", colors: ["Beige"], seasons: ["Printemps", "Été"], styles: ["Bureau"], condition: "Usé" });
  const bare = piece("0f9e8d", "Ceinture", { category: "Accessoires" });

  test("a line says what a piece is, and how much it is worn", () => {
    expect(pieceLine(marine)).toBe("a1b2c3  Pull col zippé marine | Pulls, Marine | Uniqlo, size M | Automne+Hiver | Bureau | worn 3 days, last 2026-12-20");
    expect(pieceLine({ ...chino, image: undefined, gone: true })).toEndWith("state: Usé | not worn yet | NO LONGER IN THE WARDROBE | no photo");
  });

  test("a piece without a season goes with every season", () => {
    const names = (f: Parameters<typeof filterPieces>[1]) => filterPieces([marine, chino, bare], f).map((p) => p.ref);
    expect(names({ season: "hiver" })).toEqual(["a1b2c3", "0f9e8d"]);
    expect(names({ season: "ete", style: "Bureau" })).toEqual(["d4e5f6", "0f9e8d"]);
    expect(names({ category: "Pulls, pantalons" })).toEqual(["a1b2c3", "d4e5f6"]);
  });

  test("a crop that is not in hundredths is refused rather than guessed", () => {
    expect(readCrop([8, 5, 92, 96])).toEqual([8, 5, 92, 96]);
    expect(readCrop(undefined)).toBeUndefined();
    for (const bad of [[80, 50, 920, 960], [50, 50, 20, 90], [10, 10, 11, 90], [1, 2, 3], "8,5,92,96"]) expect(() => readCrop(bad)).toThrow("hundredths of the photo");
  });

  test("the review says nothing of unworn clothes before it knows what is worn", () => {
    const pulls = ["111111", "222222"].map((r) => piece(r, `Pull ${r}`, { category: "Pulls", colors: ["Marine"], seasons: ["Hiver"], styles: ["Bureau"] }));
    const pieces = [marine, chino, bare, ...pulls];
    const early = reviewReport({ pieces, wear: { days: 2, since: "2026-12-19" }, today: "2026-12-29" });
    expect(early).toContain("- Pulls: 3 (0 / 3)");
    expect(early).toContain("- Accessoires: 1 (1 / 1)");
    expect(early).toContain("- Pulls Marine: a1b2c3 Pull col zippé marine; 111111 Pull 111111; 222222 Pull 222222");
    expect(early).toContain("Worn out or damaged: d4e5f6 Chino beige");
    expect(early).toContain("Missing a category, colors, seasons or styles (complete them with `edit`): 0f9e8d Ceinture");
    expect(early).toContain("too little to say that a piece is never worn");
    expect(early).not.toContain("Not worn");
    const later = reviewReport({ pieces, wear: { days: 40, since: "2026-06-01" }, today: "2027-07-20" });
    expect(later).toContain("Not worn since then: d4e5f6 Chino beige; 0f9e8d Ceinture");
    expect(later).toContain("Not worn for six months: a1b2c3 Pull col zippé marine");
    expect(reviewReport({ pieces: [], wear: { days: 0 }, today: "2026-12-29" })).toContain("empty");
  });

  test("the card holds the photos, the reason and what is missing", () => {
    const outfit: Outfit = { id: "0b1c2d", ref: "0b1c2d", title: "Marine et beige", day: "2026-12-29", status: "Proposée", occasion: "Bureau, 6 °C", notes: "Le beige adoucit le marine.", pieces: [marine, { ...bare, image: undefined }] };
    expect(card(outfitsCard([{ outfit, missing: ["Bottines marron"] }], "Pour demain"))).toEqual({
      title: "Pour demain",
      items: [
        {
          id: "0b1c2d",
          title: "Marine et beige",
          occasion: "Bureau, 6 °C",
          note: "Le beige adoucit le marine.",
          pieces: [{ id: "a1b2c300", name: "Pull col zippé marine", category: "Pulls", image: "/api/data/files?path=a1b2c3" }, { id: "0f9e8d00", name: "Ceinture", category: "Accessoires" }],
          missing: ["Bottines marron"],
        },
      ],
    });
  });

  test("the stylist knows of the wardrobe, and its guide names only options the collection has", () => {
    const config = { name: "Cobot", instructions: "Tu aides.", permissionPolicy: "auto", toolServers: [] } as unknown as BotConfig;
    const browser = { cli: "nuo-browser", endpoint: "http://127.0.0.1:9222", profileDir: "/p" };
    expect(effectiveInstructions(config, undefined, "", undefined, browser, "", undefined, undefined, undefined, "nuo-style")).toContain("`nuo-style guide wardrobe`");
    const text = wardrobeGuide("nuo-style").replace(/\s+/g, " ");
    const sql = readFileSync(join(import.meta.dir, "../src/data/schema/012_garde_robe.sql"), "utf8");
    for (const column of ["categorie", "couleurs", "saisons", "styles", "etat", "avis"]) {
      const options = JSON.parse(sql.match(new RegExp(`'garde_robe', '${column}', '[^']+', '\\w+', '(\\[.*?\\])'`))![1]!) as { name: string }[];
      expect(text).toContain(options.map((o) => o.name).join(", "));
    }
  });
});

const CHROME = [process.env.NUO_BROWSER_BIN, "/usr/bin/google-chrome", "/usr/bin/chromium", "/opt/pw-browsers/chromium"].find((p) => p && existsSync(p));
const CLI = join(import.meta.dir, "../src/style/cli.ts");

/** A blue garment on the left third, a red one on the rest. */
function photo(width: number, height: number): Buffer {
  const row = Buffer.alloc(1 + width * 3);
  for (let x = 0; x < width; x++) (x < width / 3 ? [20, 30, 90] : [170, 20, 30]).forEach((v, i) => (row[1 + x * 3 + i] = v));
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(Bun.hash.crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(Buffer.concat(Array(height).fill(row)))), chunk("IEND", Buffer.alloc(0))]);
}

function jpegSize(b: Uint8Array): [number, number] {
  for (let i = 2; i < b.length; ) {
    const size = (b[i + 2]! << 8) | b[i + 3]!;
    if (b[i + 1]! >= 0xc0 && b[i + 1]! <= 0xc2) return [(b[i + 7]! << 8) | b[i + 8]!, (b[i + 5]! << 8) | b[i + 6]!];
    i += 2 + size;
  }
  throw new Error("not a JPEG");
}

// The command as a bot runs it, against a real gateway and a real browser, which cuts the photos.
describe.skipIf(!CHROME)("wardrobe: from the photos of a conversation to an outfit worn", () => {
  const dir = mkdtempSync(join(tmpdir(), "nuo-wardrobe-"));
  const bot = join(dir, "bot");
  let chrome: ReturnType<typeof Bun.spawn>;
  let t: TestApp;
  let conversation = "";

  beforeAll(async () => {
    mkdirSync(bot);
    chrome = Bun.spawn([CHROME!, "--headless=new", "--no-sandbox", "--no-proxy-server", "--remote-debugging-port=0", `--user-data-dir=${join(dir, "profile")}`, "about:blank"], { stdout: "ignore", stderr: "ignore" });
    const portFile = join(dir, "profile", "DevToolsActivePort");
    for (let i = 0; i < 100 && !existsSync(portFile); i++) await Bun.sleep(100);
    await Bun.sleep(100);
    const cdpPort = Number(readFileSync(portFile, "utf8").split("\n")[0]);
    t = await startTestApp({ localToken: "local-test-token", browser: { cdpPort, systemctl: async () => {} }, scheduler: { now: () => Date.parse("2026-12-29T09:00:00Z") } });
    const id = (await t.api("POST", "/api/bots", { name: "Styliste" })).data.id;
    await t.api("POST", `/api/bots/${id}/publish`, {});
    conversation = (await t.api("POST", "/api/conversations", { botId: id })).data.id;
    const image = (w: number, h: number) => ({ kind: "image", mime: "image/png", dataBase64: photo(w, h).toString("base64") });
    expect((await t.api("POST", `/api/conversations/${conversation}/prompt`, { text: "Mes pulls", attachments: [image(600, 400), image(300, 500)] })).status).toBeLessThan(300);
  }, 40_000);

  afterAll(async () => {
    await t?.app.scheduler.idle();
    await t?.close();
    chrome?.kill();
    await chrome?.exited;
    rmSync(dir, { recursive: true, force: true });
  });

  const run = async (args: string[], input?: unknown) => {
    const p = Bun.spawn(["bun", "run", CLI, "wardrobe", ...args], {
      cwd: bot,
      env: { ...process.env, NUO_URL: t.base, NUO_LOCAL_TOKEN: "local-test-token", NUO_CONVERSATION_ID: conversation, NUO_ENV_FILE: "" },
      stdin: input === undefined ? "ignore" : new Blob([JSON.stringify(input)]),
      stdout: "pipe",
      stderr: "pipe",
    });
    const [out, err, code] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text(), p.exited]);
    return { out, err, code };
  };
  const rows = async (collection: string, query = "") => (await t.api("GET", `/api/data/collections/${collection}/rows${query}`)).data.rows as { id: string; title: string; values: Record<string, any>; refs?: Record<string, string> }[];

  test("each garment is cut out of its photo, filed, offered, worn and put away", async () => {
    const sent = await run(["photos"]);
    const files = sent.out.trim().split("\n").slice(1).map((l) => l.split("  ")[1]!);
    expect(files).toHaveLength(2);
    expect(files.every((f) => existsSync(join(bot, f)))).toBe(true);

    const added = await run(["add", "-"], [
      { photo: files[0], crop: [0, 0, 33, 100], nom: "Pull marine", categorie: "Pulls", couleurs: ["Marine"], saisons: ["Hiver"], styles: ["Bureau"], etat: "Bon" },
      { photo: files[0], crop: [34, 0, 100, 100], turn: 90, nom: "Gilet rouge", categorie: "Pulls", couleurs: ["Rouge"] },
      { photo: files[1], nom: "Chino", categorie: "Pantalon", couleurs: ["Beige"] },
    ]);
    expect(added.code).toBe(1);
    expect(added.out).toContain("| Pulls, Marine |");
    expect(added.out).toMatch(/NOT ADDED, number 3 \(Chino\): .*categorie/);
    expect(existsSync(join(bot, "artifacts/style/added/sheet-1.jpg"))).toBe(true);

    const [gilet, pull] = await rows("garde_robe", "?sort=nom:asc");
    expect([gilet!.title, pull!.title]).toEqual(["Gilet rouge", "Pull marine"]);
    const size = async (row: typeof pull) => {
      const res = await fetch(`${t.base}/api/data/files?path=${encodeURIComponent(row!.values.photos[0].path)}`, { headers: { authorization: `Bearer ${t.token}` } });
      return jpegSize(new Uint8Array(await res.arrayBuffer()));
    };
    expect(await size(pull)).toEqual([198, 400]);
    // Turned a quarter: what was its width is its height.
    expect(await size(gilet)).toEqual([400, 396]);

    const twin = await run(["add", "-"], [{ nom: "Pull bleu nuit", categorie: "Pulls", couleurs: ["Marine"] }]);
    expect(twin.out).toContain(`looks like one already there: ${pull!.id.slice(0, 6)} Pull marine`);
    const twinRef = twin.out.slice(0, 6);
    expect((await run(["edit", "-"], [{ id: twinRef, gone: true }, { id: pull!.id.slice(0, 6), marque: "Uniqlo", photo: files[1] }])).out).toContain("NO LONGER IN THE WARDROBE");
    const edited = (await rows("garde_robe")).find((r) => r.title === "Pull marine");
    expect(edited!.values.photos).toHaveLength(1);
    expect(await size(edited)).toEqual([300, 500]);

    const listed = await run(["list", "--season", "hiver", "--sheet"]);
    expect(listed.out).toContain("2 pieces.");
    expect(existsSync(join(bot, "artifacts/style/wardrobe/sheet-1.jpg"))).toBe(true);

    const refs = [pull!, gilet!].map((r) => r.id.slice(0, 6));
    const offered = await run(["outfit", "-"], [{ title: "Marine et rouge", occasion: "Bureau", note: "Le rouge réveille le marine.", pieces: refs, missing: ["Bottines marron"] }]);
    const outfit = card(offered.out).items[0];
    expect(outfit.pieces.map((p: { name: string }) => p.name).sort()).toEqual(["Gilet rouge", "Pull marine"]);
    expect((await fetch(t.base + outfit.pieces[0].image, { headers: { authorization: `Bearer ${t.token}` } })).status).toBe(200);
    expect((await rows("garde_robe"))[0]!.values.portee_fois).toBe(0);

    expect((await run(["wear", outfit.id.slice(0, 6)])).out).toContain("2026-12-29  Portée  Marine et rouge");
    expect((await run(["wear", outfit.id, "--day", "2026-12-30"])).code).toBe(0);
    expect((await rows("garde_robe")).find((r) => r.title === "Pull marine")!.values).toMatchObject({ portee_fois: 2, portee_le: "2026-12-30", marque: "Uniqlo" });
    const worn = await rows("tenues");
    expect(worn.map((r) => [r.values.jour, r.values.statut])).toEqual([["2026-12-30", "Portée"], ["2026-12-29", "Portée"]]);
    expect(worn[0]!.refs!.pieces).toContain("Pull marine");
    expect((await run(["refuse", outfit.id])).err).toContain("was worn on 2026-12-29");
    expect((await run(["review"])).out).toContain("known for 2 days only");
  }, 60_000);

  test("a photo is given only to the conversation it was sent in, and nothing without the local token", async () => {
    const local = (path: string, token = "local-test-token") => fetch(t.base + path, { headers: { authorization: `Bearer ${token}` } });
    const [first] = (await (await local(`/api/wardrobe/photos?conversation=${conversation}`)).json()) as { id: string }[];
    expect((await local(`/api/wardrobe/photos/${first!.id}?conversation=${conversation}`)).status).toBe(200);
    const other = (await t.api("POST", "/api/conversations", { botId: (await t.api("GET", "/api/bots")).data[0].id })).data.id;
    expect((await local(`/api/wardrobe/photos/${first!.id}?conversation=${other}`)).status).toBe(404);
    expect((await local("/api/wardrobe/pieces", t.token)).status).toBe(404);
  });
});
