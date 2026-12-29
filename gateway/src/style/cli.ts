import { join } from "node:path";
import { parseArgs } from "node:util";
import { callGateway } from "../browser/cli";
import { cardPath, look, searchPages, shop, StyleError, type FoundProduct, type Look } from "./browse";
import { guide, wardrobeGuide } from "./guide";
import { wardrobeCommand, wardrobeUsage } from "./wardrobe";

/**
 * What the bots need to be a stylist and a shopper (src/bots/instructions.ts, styleSection): photos to choose from, and
 * shop pages read in one go. A command like the browser's, whose tabs it opens; a profile's agents have it as
 * `nuo-style` (src/profiles/runtime.ts).
 */
const name = process.env.NUO_STYLE_NAME ?? `bun run ${process.argv[1]}`;
const USAGE = `usage:
  ${name} guide                                  how to go from a wish to the articles: read it first
  ${name} guide wardrobe                         the user's own clothes: filing them, outfits, what is missing
  ${name} look "<words>"... [--on pinterest,instagram] [--count 12] [--name <folder>]
  ${name} look <page address>... [--count 12]    the pictures of any page: a board, a pin, a post, a shop's list
  ${name} shop <product page address>...         price, stock, sizes, material and photo of up to 12 product pages
${wardrobeUsage(name)}`;
const MOST = 30;

const isAddress = (s: string) => /^https?:\/\//i.test(s);
const slug = (s: string) => s.normalize("NFD").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/ /g, "-").slice(0, 40);

export function lookReport({ pictures, sheet, problems }: Look): string {
  const lines: string[] = [];
  if (sheet) lines.push(`${cardPath(sheet)}  (all the photos with their number: open it before you show anything)`, "");
  for (const p of pictures) lines.push(`${p.n}  ${p.source}  ${cardPath(p.file)}${p.link ? `  ${p.link}` : ""}`, ...(p.text ? [`   ${p.text}`] : []));
  for (const p of problems) {
    const why =
      p.wall === "login"
        ? `asks to sign in: run browser-login-needed --site "${p.site}" --url "${p.url}" once, or go on with the other sites`
        : p.wall === "refused"
          ? "refuses automated visits: leave it, do not insist"
          : "gave little: try other words, or sign in there if the user has an account";
    lines.push("", `${p.site}: ${p.found} photo${p.found === 1 ? "" : "s"}, ${why}`);
  }
  const ideas = pictures.filter((p) => p.source === "Pinterest" || p.source === "Instagram");
  if (ideas.length) {
    const items = ideas.map((p) => ({ id: p.n, image: cardPath(p.file), source: p.source, ...(p.link ? { url: p.link } : {}) }));
    lines.push("", "Card, once you have removed what does not fit and written the title:", `::inspirations ${JSON.stringify({ title: "…", items })}`);
  } else if (pictures.length) lines.push("", `Now read the product pages worth it with \`${name} shop\`: a list says too little to recommend anything.`);
  return lines.join("\n");
}

export function shopReport(products: FoundProduct[], sheet?: string): string {
  const lines: string[] = [];
  if (sheet) lines.push(`${cardPath(sheet)}  (the articles with their number: compare them with the photos the user chose)`, "");
  const unknown = "not on the page";
  for (const p of products) {
    lines.push(`${p.n}  ${p.problem ? `NOT READ, ${p.problem}` : [p.brand, p.name].filter(Boolean).join(", ")}`, `   ${p.url}`);
    if (p.problem) continue;
    const stock = p.available === undefined ? unknown : p.available ? "in stock" : "OUT OF STOCK";
    const sizes = p.sizes.map((s) => (s.available === false ? `${s.name} (out of stock)` : s.name)).join(", ");
    lines.push(
      `   price ${p.price}${p.oldPrice ? ` instead of ${p.oldPrice}` : ""}; stock: ${stock}; sizes: ${sizes || unknown}`,
      `   material: ${p.materials.join(" | ") || unknown}; colors: ${p.colors.join(", ") || unknown}`,
      ...(p.description ? [`   ${p.description}`] : []),
    );
  }
  const items = products
    .filter((p) => !p.problem && p.available !== false)
    .map((p) => ({ name: p.name, ...(p.brand ? { brand: p.brand } : {}), price: p.price, ...(p.oldPrice ? { oldPrice: p.oldPrice } : {}), ...(p.file ? { image: cardPath(p.file) } : {}), url: p.url }));
  if (items.length) lines.push("", "Card, once you have kept the best ones and added title, facts and note:", `::articles ${JSON.stringify({ title: "…", items })}`);
  return lines.join("\n");
}

async function main(argv: string[]): Promise<number> {
  const [command, ...rest] = argv;
  if (command === "guide") {
    if (rest[0] && rest[0] !== "wardrobe") throw new StyleError(USAGE);
    console.log(rest[0] ? wardrobeGuide(name) : guide(name));
    return 0;
  }
  if (command === "wardrobe") return wardrobeCommand(name, rest);
  if (command !== "look" && command !== "shop") throw new StyleError(USAGE);
  const { values, positionals } = parseArgs({
    args: rest,
    options: { on: { type: "string" }, count: { type: "string" }, name: { type: "string" } },
    allowPositionals: true,
    strict: true,
  });
  if (!positionals.length) throw new StyleError(USAGE);
  const out = join("artifacts", "style", slug(values.name ?? "") || (command === "shop" ? "articles" : slug(positionals.find((p) => !isAddress(p)) ?? "") || "photos"));
  if (command === "shop") {
    if (positionals.length > 12) throw new StyleError("12 pages at most in one go");
    const wrong = positionals.find((p) => !isAddress(p));
    if (wrong) throw new StyleError(`${wrong} is not the address of a page`);
    const { endpoint } = await callGateway("POST", "/api/browser/start");
    const { products, sheet } = await shop(endpoint, positionals, out);
    console.log(shopReport(products, sheet));
    return products.some((p) => !p.problem) ? 0 : 1;
  }
  const count = values.count === undefined ? 12 : Number(values.count);
  if (!Number.isInteger(count) || count < 1 || count > MOST) throw new StyleError(`--count is between 1 and ${MOST}`);
  const sites = (values.on ?? "pinterest,instagram").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  const pages = positionals.flatMap((p) => (isAddress(p) ? [p] : searchPages(p, sites)));
  if (pages.length > 6) throw new StyleError("6 pages at most in one go");
  const { endpoint } = await callGateway("POST", "/api/browser/start");
  const found = await look(endpoint, pages, count, out);
  console.log(lookReport(found));
  return found.pictures.length ? 0 : 1;
}

if (import.meta.main) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (e) => {
      console.error(e instanceof StyleError ? e.message : `error: ${(e as Error)?.message ?? e}`);
      process.exit(1);
    },
  );
}
