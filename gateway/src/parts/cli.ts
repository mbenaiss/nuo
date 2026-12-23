import { extname } from "node:path";
import { parseArgs } from "node:util";
import { buildPart, checkFile, DEFAULT_LIMITS, PartError, type Limits, type Report } from "./build";
import { findForma, FORMA_BED, sendToForma } from "./forma";
import { guide } from "./guide";
import type { Vec } from "./mesh";

/**
 * The bots' 3D workshop (src/bots/instructions.ts, partSection). A command and not a tool of the `nuo` server: it runs
 * the script the bot wrote, so it goes through the bot's shell and the permission that comes with it. A profile's
 * agents have it as `nuo-part` (src/profiles/runtime.ts).
 */
const name = process.env.NUO_PART_NAME ?? `bun run ${process.argv[1]}`;
const USAGE = `usage:
  ${name} guide                     how to design a part, with an example: read it first
  ${name} build <script.js> [--out <path without extension>] [--set <parameter>=<value>]... [--bed 256x256x256] [--min-wall 0.8]
  ${name} check <file.stl> [--bed …] [--min-wall …]
  ${name} forma <file.stl|file.3mf> [--name "<title>"] [--design <id>] [--print] [--material PLA|PETG|TPU]
                                       put the part in Forma, the user's printing app; --print asks for a print there`;
const MATERIALS = ["PLA", "PETG", "TPU"];

function limitsFrom(bed: string | undefined, wall: string | undefined): Limits {
  const sides = bed ? bed.split(/[x×*]/).map(Number) : findForma() ? FORMA_BED : DEFAULT_LIMITS.bed;
  if (sides.length !== 3 || !sides.every((s) => s > 0)) throw new PartError("--bed is written 256x256x256");
  const minWall = wall === undefined ? DEFAULT_LIMITS.minWall : Number(wall);
  if (!(minWall > 0)) throw new PartError("--min-wall is a number of millimetres");
  return { bed: sides as Vec, minWall };
}

function print({ files, lines }: Report): number {
  for (const f of files) console.log(`${f.path}  (${f.what})`);
  console.log();
  const order = { error: 0, warning: 1, ok: 2 };
  for (const l of [...lines].sort((a, b) => order[a.level] - order[b.level])) console.log(`${l.level.toUpperCase().padEnd(7)} ${l.text}`);
  console.log(`\nNow open ${files.find((f) => f.path.endsWith(".png"))!.path} and look at the six views before you show anything.${files.some((f) => f.path.endsWith(".html")) ? " Then show the .html, not the .stl." : ""}`);
  return lines.some((l) => l.level === "error") ? 1 : 0;
}

async function main(argv: string[]): Promise<number> {
  const [command, ...rest] = argv;
  if (command === "guide") {
    console.log(guide(name, !!findForma()));
    return 0;
  }
  if (command !== "build" && command !== "check" && command !== "forma") throw new PartError(USAGE);
  const { values, positionals } = parseArgs({
    args: rest,
    options: { out: { type: "string" }, set: { type: "string", multiple: true }, bed: { type: "string" }, "min-wall": { type: "string" },
      name: { type: "string" }, design: { type: "string" }, print: { type: "boolean" }, material: { type: "string" } },
    allowPositionals: true,
    strict: true,
  });
  const [file] = positionals;
  if (!file || positionals.length > 1) throw new PartError(USAGE);
  if (!(await Bun.file(file).exists())) throw new PartError(`${file} does not exist`);
  if (command === "forma") {
    const forma = findForma();
    if (!forma) throw new PartError("Forma is not set up on this machine");
    const material = (values.material ?? "PLA").toUpperCase();
    if (!MATERIALS.includes(material)) throw new PartError(`--material is ${MATERIALS.join(", ")}`);
    const { lines, ok } = await sendToForma(forma, file, { name: values.name, design: values.design, ...(values.print ? { print: { material } } : {}) });
    console.log(lines.join("\n"));
    return ok ? 0 : 1;
  }
  const limits = limitsFrom(values.bed, values["min-wall"]);
  const out = values.out ?? file.slice(0, file.length - extname(file).length);
  if (command === "check") return print(await checkFile(file, out, limits));
  const params = Object.fromEntries(
    (values.set ?? []).map((s) => {
      const at = s.indexOf("=");
      if (at < 1) throw new PartError(`--set ${s}: write it parameter=value`);
      return [s.slice(0, at), s.slice(at + 1)];
    }),
  );
  return print(await buildPart(file, out, { params, limits, forma: !!findForma() }));
}

main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  (e) => {
    console.error(e instanceof PartError ? e.message : `error: ${(e as Error)?.message ?? e}`);
    process.exit(1);
  },
);
