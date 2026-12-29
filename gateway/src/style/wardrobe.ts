import { mkdirSync } from "node:fs";
import { extname, join } from "node:path";
import { parseArgs } from "node:util";
import { callGateway, localGateway } from "../browser/cli";
import type { Outfit, Piece, SentPhoto } from "../wardrobe/service";
import { cardPath, cutPhotos, drawSheets, emptyFolder, name, StyleError, type Crop, type Saved } from "./browse";

/**
 * The user's own clothes, for the stylist (src/wardrobe keeps them): `nuo-style wardrobe …`. What the bot writes about
 * a piece goes under the collection's own column names, which the gateway checks against their options.
 */
export const wardrobeUsage = (cli: string) => `  ${cli} wardrobe photos [--messages 1]             the photos the user sent in this conversation, as files
  ${cli} wardrobe add <pieces.json | ->         files garments: [{"photo":"…","crop":[l,t,r,b],"nom":"…","categorie":"…",…}]
  ${cli} wardrobe list [--category Pulls] [--season Hiver] [--style Bureau] [--sheet] [--gone]
  ${cli} wardrobe edit <changes.json | ->       [{"id":"a1b2c3","etat":"Usé",…}]; "gone":true files a piece away
  ${cli} wardrobe review                        what the wardrobe holds, lacks, repeats and leaves unworn
  ${cli} wardrobe outfit <outfits.json | ->     offers outfits: [{"title":"…","pieces":["a1b2c3",…],"note":"…"}]
  ${cli} wardrobe outfits                       the last outfits, worn or not
  ${cli} wardrobe wear <outfit> [--day YYYY-MM-DD]   or  wear --pieces a1b2c3,d4e5f6 [--title "…"] [--day …]
  ${cli} wardrobe refuse <outfit> [--reason "…"]`;

const DIR = join("artifacts", "style");
const MOST_AT_ONCE = 30;
const COLD = ["Automne", "Hiver"];

export interface Closet {
  pieces: Piece[];
  wear: { since?: string; days: number };
  today: string;
}

type Entry = Record<string, unknown>;

async function readEntries(source: string | undefined, usage: string): Promise<Entry[]> {
  if (!source) throw new StyleError(usage);
  let parsed: unknown;
  try {
    parsed = JSON.parse(source === "-" ? await Bun.stdin.text() : await Bun.file(source).text());
  } catch (e) {
    throw new StyleError(`${source === "-" ? "the text given" : source} is not JSON that can be read: ${(e as Error).message}`);
  }
  const list = Array.isArray(parsed) ? parsed : [parsed];
  if (!list.length || !list.every((e) => e && typeof e === "object" && !Array.isArray(e))) throw new StyleError("expected a list of objects");
  if (list.length > MOST_AT_ONCE) throw new StyleError(`${MOST_AT_ONCE} at most in one go`);
  return list as Entry[];
}

/** Hundredths of the photo; a list in thousandths or pixels, or a corner and a size, is refused rather than guessed. */
export function readCrop(v: unknown): Crop | undefined {
  if (v === undefined || v === null) return undefined;
  const ok = Array.isArray(v) && v.length === 4 && v.every((n) => typeof n === "number" && n >= 0 && n <= 100);
  if (!ok || v[2] - v[0] < 3 || v[3] - v[1] < 3) throw new StyleError(`crop is [left, top, right, bottom] in hundredths of the photo, from 0 to 100, not ${JSON.stringify(v)}`);
  return v as Crop;
}

function readTurn(v: unknown): number {
  if (v === undefined || v === null) return 0;
  if (![0, 90, 180, 270].includes(v as number)) throw new StyleError("turn is 90, 180 or 270 degrees, clockwise");
  return v as number;
}

/** Takes photo, crop and turn out of an entry; the rest is what the collection keeps. */
function splitPhoto({ photo, crop, turn, ...values }: Entry): { values: Entry; photo?: { file: string; crop?: Crop; turn: number } } {
  if (photo === undefined) {
    if (crop !== undefined || turn !== undefined) throw new StyleError("crop and turn go with a photo");
    return { values };
  }
  if (typeof photo !== "string") throw new StyleError("photo is the path of a file");
  const box = readCrop(crop);
  return { values, photo: { file: photo, ...(box ? { crop: box } : {}), turn: readTurn(turn) } };
}

/** One line per garment: everything a bot needs to dress someone without opening the photos. */
export function pieceLine(p: Piece): string {
  const wear = p.worn ? `worn ${p.worn} day${p.worn === 1 ? "" : "s"}, last ${p.lastWorn}` : "not worn yet";
  return [
    `${p.ref}  ${p.name}`,
    [p.category, p.colors.join("+"), p.pattern, p.material, p.cut].filter(Boolean).join(", "),
    [p.brand, p.size && `size ${p.size}`].filter(Boolean).join(", "),
    p.seasons.join("+"),
    p.styles.join("+"),
    p.condition && `state: ${p.condition}`,
    wear,
    p.verdict && `verdict: ${p.verdict}${p.verdictReason ? ` (${p.verdictReason})` : ""}`,
    p.notes,
    p.gone && "NO LONGER IN THE WARDROBE",
    !p.image && "no photo",
  ]
    .filter(Boolean)
    .join(" | ");
}

const count = <T>(items: T[], keys: (item: T) => string[]): [string, T[]][] => {
  const by = new Map<string, T[]>();
  for (const item of items) for (const k of keys(item)) by.set(k, [...(by.get(k) ?? []), item]);
  return [...by].sort((a, b) => b[1].length - a[1].length);
};
const listed = (items: Piece[]) => items.map((p) => `${p.ref} ${p.name}`).join("; ");

/** Facts only: the judgement is the stylist's. */
export function reviewReport({ pieces, wear, today }: Closet): string {
  if (!pieces.length) return "The wardrobe is empty: ask the user for photos of their clothes.";
  const lines = [`${pieces.length} pieces.`, "", "By category (warm season / cold season):"];
  for (const [category, own] of count(pieces, (p) => [p.category ?? "no category"])) {
    const cold = own.filter((p) => !p.seasons.length || p.seasons.some((s) => COLD.includes(s))).length;
    const warm = own.filter((p) => !p.seasons.length || p.seasons.some((s) => !COLD.includes(s))).length;
    lines.push(`- ${category}: ${own.length} (${warm} / ${cold})`);
  }
  const tally = (title: string, keys: (p: Piece) => string[]) => {
    const found = count(pieces, keys);
    if (found.length) lines.push("", `${title}: ${found.map(([k, own]) => `${k} ${own.length}`).join(", ")}`);
  };
  tally("Colors", (p) => p.colors);
  tally("Styles", (p) => p.styles);

  const alike = count(pieces, (p) => (p.category && p.colors.length ? [`${p.category} ${[...p.colors].sort().join("+")}`] : [])).filter(([, own]) => own.length > 2);
  if (alike.length) lines.push("", "Three or more alike (same category, same colors):", ...alike.map(([k, own]) => `- ${k}: ${listed(own)}`));
  const tired = pieces.filter((p) => p.condition === "Usé" || p.condition === "Abîmé");
  if (tired.length) lines.push("", `Worn out or damaged: ${listed(tired)}`);
  const judged = pieces.filter((p) => p.verdict && p.verdict !== "À garder");
  if (judged.length) lines.push("", "Already judged:", ...judged.map((p) => `- ${p.ref} ${p.name}: ${p.verdict}${p.verdictReason ? `, ${p.verdictReason}` : ""}`));

  if (wear.days < 14) {
    lines.push("", `What they wear is known for ${wear.days} day${wear.days === 1 ? "" : "s"} only: too little to say that a piece is never worn. Ask them.`);
  } else {
    const never = pieces.filter((p) => !p.worn);
    const long = pieces.filter((p) => p.lastWorn && (Date.parse(today) - Date.parse(p.lastWorn)) / 86_400_000 > 180);
    lines.push("", `Worn is known since ${wear.since}, on ${wear.days} days. A season may explain the rest.`);
    if (never.length) lines.push(`Not worn since then: ${listed(never)}`);
    if (long.length) lines.push(`Not worn for six months: ${listed(long)}`);
    lines.push(`Worn most: ${listed([...pieces].sort((a, b) => b.worn - a.worn).slice(0, 5))}`);
  }
  const bare = pieces.filter((p) => !p.category || !p.colors.length || !p.seasons.length || !p.styles.length);
  if (bare.length) lines.push("", `Missing a category, colors, seasons or styles (complete them with \`edit\`): ${listed(bare)}`);
  return lines.join("\n");
}

export function outfitsReport(outfits: Outfit[]): string {
  if (!outfits.length) return "No outfit yet.";
  return outfits
    .map((o) => `${o.ref}  ${o.day}  ${o.status}  ${o.title}${o.occasion ? ` (${o.occasion})` : ""}: ${o.pieces.map((p) => `${p.ref} ${p.name}`).join(" + ")}${o.notes ? `\n        ${o.notes}` : ""}`)
    .join("\n");
}

/** The card of the outfits just saved. `missing` holds what each would still need. */
export function outfitsCard(outfits: { outfit: Outfit; missing: string[] }[], title = "…"): string {
  const items = outfits.map(({ outfit: o, missing }) => ({
    id: o.id,
    title: o.title,
    ...(o.occasion ? { occasion: o.occasion } : {}),
    ...(o.notes ? { note: o.notes } : {}),
    pieces: o.pieces.map((p) => ({ id: p.id, name: p.name, ...(p.category ? { category: p.category } : {}), ...(p.image ? { image: p.image } : {}) })),
    ...(missing.length ? { missing } : {}),
  }));
  return `::outfits ${JSON.stringify({ title, items })}`;
}

async function download(path: string, to: string): Promise<void> {
  const g = localGateway();
  const res = await fetch(g.url + path, { headers: { authorization: `Bearer ${g.token}` }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  await Bun.write(to, await res.arrayBuffer());
}

const browser = async (): Promise<string> => (await callGateway("POST", "/api/browser/start")).endpoint;

/** The photos the gateway keeps, side by side with the pieces' ids. */
async function sheets(pieces: Piece[], folder: string): Promise<string[]> {
  const out = join(DIR, folder);
  emptyFolder(out);
  const saved = await Promise.all(
    pieces
      .filter((p) => p.image)
      .map(async (p): Promise<Saved> => {
        const file = join(out, `${p.ref}.jpg`);
        await download(`/api/wardrobe/pieces/${p.id}/photo`, file);
        return { n: p.ref, file };
      }),
  );
  return saved.length ? await drawSheets(await browser(), saved, out) : [];
}

const sheetLines = (paths: string[], why: string) => (paths.length ? [`${paths.map(cardPath).join("  ")}  (${why})`, ""] : []);
const message = (e: unknown) => ((e as Error)?.message ?? String(e)).replace(/^(GET|POST|PATCH) \S+: \d+ /, "");

/** The photos of the entries, cut in one visit to the browser; `undefined` for an entry without one. */
async function cut(entries: ReturnType<typeof splitPhoto>[]) {
  const wanted = entries.flatMap((e) => (e.photo ? [e.photo] : []));
  for (const p of wanted) if (!(await Bun.file(p.file).exists())) throw new StyleError(`${p.file}: no such photo`);
  const done = wanted.length ? await cutPhotos(await browser(), wanted) : [];
  return entries.map((e) => (e.photo ? done.shift() : undefined));
}

async function photos(argv: string[]): Promise<number> {
  const { values } = parseArgs({ args: argv, options: { messages: { type: "string" } }, strict: true });
  const conversation = process.env.NUO_CONVERSATION_ID;
  if (!conversation) throw new StyleError("NUO_CONVERSATION_ID is missing: run this from the conversation's own shell");
  const query = `conversation=${encodeURIComponent(conversation)}&messages=${encodeURIComponent(values.messages ?? "1")}`;
  const sent = (await callGateway("GET", `/api/wardrobe/photos?${query}`)) as SentPhoto[];
  if (!sent.length) {
    console.log("No photo in this conversation. A photo sent as a file is already in your folder: give its path.");
    return 1;
  }
  const out = join(DIR, "clothes");
  mkdirSync(out, { recursive: true });
  console.log("In the order they were sent:");
  for (const [i, p] of sent.entries()) {
    // Named after the photo itself: the next ones sent do not take its place while it is still being filed.
    const file = join(out, `${name(i + 1)}-${p.id.slice(0, 8)}${extname(p.id)}`);
    await download(`/api/wardrobe/photos/${p.id}?${query}`, file);
    console.log(`${i + 1}  ${cardPath(file)}`);
  }
  return 0;
}

async function add(argv: string[], usage: string): Promise<number> {
  const entries = (await readEntries(argv[0], usage)).map(splitPhoto);
  const cuts = await cut(entries);
  const added: Piece[] = [];
  const lines: string[] = [];
  for (const [i, e] of entries.entries()) {
    const photo = cuts[i];
    try {
      if (photo && "problem" in photo) throw new Error(photo.problem);
      const { piece, alike } = (await callGateway("POST", "/api/wardrobe/pieces", { values: e.values, ...(photo ? { photo } : {}) })) as { piece: Piece; alike: Piece[] };
      added.push(piece);
      lines.push(pieceLine(piece));
      const before = alike.filter((p) => !added.some((a) => a.id === p.id));
      if (before.length) lines.push(`        looks like one already there: ${listed(before)}. If it is the same, edit this one with "gone": true`);
    } catch (e) {
      lines.push(`NOT ADDED, number ${i + 1} (${String(entries[i]!.values.nom ?? "no name")}): ${message(e)}`);
    }
  }
  const drawn = await sheets(added, "added").catch(() => []);
  console.log([...sheetLines(drawn, "what was filed: open it, and correct a bad crop with edit"), ...lines].join("\n"));
  return added.length === entries.length ? 0 : 1;
}

async function edit(argv: string[], usage: string): Promise<number> {
  const entries = (await readEntries(argv[0], usage)).map(({ id, gone, ...rest }) => {
    if (typeof id !== "string") throw new StyleError('each change needs the "id" of its piece');
    if (gone !== undefined && typeof gone !== "boolean") throw new StyleError('"gone" is true or false');
    return { id, gone: gone as boolean | undefined, ...splitPhoto(rest) };
  });
  const cuts = await cut(entries);
  let failed = 0;
  for (const [i, e] of entries.entries()) {
    const photo = cuts[i];
    try {
      if (photo && "problem" in photo) throw new Error(photo.problem);
      const body = { values: e.values, ...(photo ? { photo } : {}), ...(e.gone === undefined ? {} : { gone: e.gone }) };
      console.log(pieceLine((await callGateway("PATCH", `/api/wardrobe/pieces/${encodeURIComponent(e.id)}`, body)) as Piece));
    } catch (err) {
      failed++;
      console.log(`NOT CHANGED, ${e.id}: ${message(err)}`);
    }
  }
  return failed ? 1 : 0;
}

export interface ListFilter {
  category?: string;
  season?: string;
  style?: string;
}

/** A piece without a season or a style goes with all of them. */
export function filterPieces(pieces: Piece[], f: ListFilter): Piece[] {
  const same = (a: string, b: string) => a.localeCompare(b, "fr", { sensitivity: "base" }) === 0;
  const has = (list: string[], v?: string) => !v || !list.length || list.some((x) => same(x, v));
  return pieces.filter((p) => (!f.category || f.category.split(",").some((c) => same(c.trim(), p.category ?? ""))) && has(p.seasons, f.season) && has(p.styles, f.style));
}

async function list(argv: string[]): Promise<number> {
  const { values } = parseArgs({
    args: argv,
    options: { category: { type: "string" }, season: { type: "string" }, style: { type: "string" }, sheet: { type: "boolean" }, gone: { type: "boolean" } },
    strict: true,
  });
  const closet = (await callGateway("GET", `/api/wardrobe/pieces${values.gone ? "?gone=1" : ""}`)) as Closet;
  const found = filterPieces(closet.pieces, values);
  const drawn = values.sheet ? await sheets(found, "wardrobe") : [];
  const total = closet.pieces.length;
  const head = found.length === total ? `${total} pieces.` : `${found.length} of ${total} pieces.`;
  console.log([...sheetLines(drawn, "the pieces with their id"), total ? head : "The wardrobe is empty: ask the user for photos of their clothes.", ...found.map(pieceLine)].join("\n"));
  return 0;
}

async function outfit(argv: string[], usage: string): Promise<number> {
  const entries = await readEntries(argv[0], usage);
  if (entries.length > 5) throw new StyleError("5 outfits at most: a choice, not a catalog");
  const saved: { outfit: Outfit; missing: string[] }[] = [];
  for (const { missing, ...o } of entries) {
    const need = Array.isArray(missing) ? missing.filter((m): m is string => typeof m === "string") : [];
    saved.push({ outfit: (await callGateway("POST", "/api/wardrobe/outfits", o)) as Outfit, missing: need });
  }
  console.log([outfitsReport(saved.map((s) => s.outfit)), "", "Card, once you have written the title:", outfitsCard(saved)].join("\n"));
  return 0;
}

async function wear(argv: string[], usage: string): Promise<number> {
  const { values, positionals } = parseArgs({ args: argv, options: { pieces: { type: "string" }, title: { type: "string" }, day: { type: "string" } }, allowPositionals: true, strict: true });
  if (!positionals[0] === !values.pieces) throw new StyleError(usage);
  const day = values.day ? { day: values.day } : {};
  const pieces = values.pieces?.split(",").map((p) => p.trim()).filter(Boolean);
  const worn = pieces
    ? await callGateway("POST", "/api/wardrobe/outfits", { title: values.title ?? "Ma tenue", pieces, worn: true, ...day })
    : await callGateway("POST", `/api/wardrobe/outfits/${encodeURIComponent(positionals[0]!)}/worn`, day);
  console.log(outfitsReport([worn as Outfit]));
  return 0;
}

async function refuse(argv: string[], usage: string): Promise<number> {
  const { values, positionals } = parseArgs({ args: argv, options: { reason: { type: "string" } }, allowPositionals: true, strict: true });
  if (!positionals[0]) throw new StyleError(usage);
  const refused = (await callGateway("POST", `/api/wardrobe/outfits/${encodeURIComponent(positionals[0])}/refused`, values.reason ? { reason: values.reason } : {})) as Outfit;
  console.log(outfitsReport([refused]));
  return 0;
}

export async function wardrobeCommand(cli: string, argv: string[]): Promise<number> {
  const [command, ...rest] = argv;
  const usage = `usage:\n${wardrobeUsage(cli)}`;
  switch (command) {
    case "photos":
      return photos(rest);
    case "add":
      return add(rest, usage);
    case "edit":
      return edit(rest, usage);
    case "list":
      return list(rest);
    case "review":
      console.log(reviewReport((await callGateway("GET", "/api/wardrobe/pieces")) as Closet));
      return 0;
    case "outfit":
      return outfit(rest, usage);
    case "outfits":
      console.log(outfitsReport((await callGateway("GET", "/api/wardrobe/outfits")) as Outfit[]));
      return 0;
    case "wear":
      return wear(rest, usage);
    case "refuse":
      return refuse(rest, usage);
  }
  throw new StyleError(usage);
}
