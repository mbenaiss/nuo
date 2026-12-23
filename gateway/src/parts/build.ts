import { mkdir } from "node:fs/promises";
import { basename, dirname, resolve } from "node:path";
import { exportSTEP, measureDistanceBetween, measureVolume, type Shape3D } from "replicad";
import { readSTL, write3MF, writeSTL, type NamedMesh } from "./files";
import { kernelError, meshOf, startKernel, toolkit, type Toolkit } from "./kernel";
import { analyse, box, boxSize, insideBy, type Analysis, type Mesh, type Vec } from "./mesh";
import { drawSheet, type Drawn, type Section } from "./render";

/** A mistake in the script or its arguments, said as it is to the bot. */
export class PartError extends Error {}

type Param = number | string | boolean;

interface PartSpec {
  name: string;
  shape: Shape3D;
  color?: string;
  /** Turns the part from how it is used to how it lies on the bed. */
  lay?: (shape: Shape3D) => Shape3D;
}

interface ReferenceSpec {
  name: string;
  shape: Shape3D;
  /** Grams, for the balance of what it stands on. */
  mass?: number;
}

export interface Design {
  parts: PartSpec[];
  references?: ReferenceSpec[];
  section?: Section;
}

export interface Limits {
  bed: Vec;
  /** mm: two lines of a 0.4 mm nozzle. */
  minWall: number;
}

export const DEFAULT_LIMITS: Limits = { bed: [256, 256, 256], minWall: 0.8 };

export interface Line {
  level: "ok" | "warning" | "error";
  text: string;
}

export interface Report {
  /** The one to show the user, then the others. */
  files: { path: string; what: string }[];
  lines: Line[];
}

/** g per mm³. */
const PLA = 0.00124;
/** About three walls and 15 % of infill. */
const USUAL_FILL = 0.45;

const mm = (v: number) => v.toFixed(1);
const place = (v: Vec) => `x ${mm(v[0])}, y ${mm(v[1])}, z ${mm(v[2])}`;
const slug = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "part";

const isShape = (v: unknown): v is Shape3D => !!v && typeof (v as Shape3D).mesh === "function" && typeof (v as Shape3D).clone === "function";

function readDesign(v: unknown): Design {
  if (isShape(v)) return { parts: [{ name: "part", shape: v }] };
  const design = v as Design | undefined;
  if (!design || !Array.isArray(design.parts) || !design.parts.length) throw new PartError("the script must return a solid, or { parts: [{ name, shape }] }");
  const names = new Set<string>();
  for (const [kind, list] of [["part", design.parts], ["reference", design.references ?? []]] as const) {
    for (const p of list) {
      if (typeof p?.name !== "string" || !isShape(p.shape)) throw new PartError(`each ${kind} needs a name and a shape that is a solid (did you extrude the drawing?)`);
    }
  }
  for (const p of design.parts) {
    if (names.has(slug(p.name))) throw new PartError(`two parts are named "${p.name}"`);
    names.add(slug(p.name));
    if (p.color !== undefined && !/^#[0-9a-f]{6}$/i.test(p.color)) throw new PartError(`the color of "${p.name}" must be written #RRGGBB`);
  }
  const { section } = design;
  if (section && !(["x", "y", "z"].includes(section.axis) && Number.isFinite(section.at))) throw new PartError('section must be { axis: "x", "y" or "z", at: a number }');
  return design;
}

function readParams(defaults: Record<string, Param>, given: Record<string, string>): Record<string, Param> {
  const out = { ...defaults };
  for (const [key, text] of Object.entries(given)) {
    const known = defaults[key];
    if (known === undefined) throw new PartError(`the script has no parameter "${key}" (it has: ${Object.keys(defaults).join(", ") || "none"})`);
    const value = typeof known === "number" ? Number(text) : typeof known === "boolean" ? text === "true" : text;
    if (typeof value === "number" && !Number.isFinite(value)) throw new PartError(`the parameter "${key}" must be a number`);
    out[key] = value;
  }
  return out;
}

async function runScript(path: string, given: Record<string, string>, note: (text: string) => void): Promise<Design> {
  let script: { default?: unknown; params?: Record<string, Param> };
  try {
    script = await import(resolve(path));
  } catch (e) {
    throw new PartError(`${basename(path)} cannot be read: ${(e as Error)?.message ?? e}`);
  }
  if (typeof script.default !== "function") throw new PartError(`${basename(path)} must export its function: export default (cad, p) => …`);
  const params = readParams(script.params ?? {}, given);
  try {
    return readDesign(await (script.default as (cad: Toolkit, p: typeof params) => unknown)(toolkit(note), params));
  } catch (e) {
    if (e instanceof PartError) throw e;
    const where = e instanceof Error ? e.stack?.split("\n").find((l) => l.includes(basename(path)))?.match(/:(\d+):\d+\)?$/)?.[1] : undefined;
    throw new PartError(`${basename(path)}${where ? `, line ${where}` : ""}: ${kernelError(e)}`);
  }
}

const moved = (m: Mesh, by: Vec): Mesh => ({ faces: m.faces, points: m.points.map((v, i) => v + by[i % 3]!) });

/** Side by side on the bed, 8 mm apart. */
function layOut(meshes: Mesh[]): Mesh[] {
  let x = 0;
  return meshes.map((m) => {
    const b = box([m]);
    const out = moved(m, [x - b.min[0], -b.min[1], -b.min[2]]);
    x += b.max[0] - b.min[0] + 8;
    return out;
  });
}

/** Builds the part a script describes, writes its files next to `out` and says what to know before printing it. */
export async function buildPart(script: string, out: string, o: { params?: Record<string, string>; limits?: Limits; step?: boolean } = {}): Promise<Report> {
  const limits = o.limits ?? DEFAULT_LIMITS;
  await startKernel();
  const notes: string[] = [];
  const design = await runScript(script, o.params ?? {}, (text) => notes.push(text));
  const references = design.references ?? [];
  let used: Mesh[];
  let laid: Mesh[];
  let around: Mesh[];
  try {
    used = design.parts.map((p) => meshOf(p.shape));
    // A transformation can use up the solid it is given.
    laid = design.parts.map((p, i) => (p.lay ? meshOf(p.lay(p.shape.clone())) : used[i]!));
    around = references.map((r) => meshOf(r.shape));
  } catch (e) {
    throw new PartError(`a solid of the script cannot be used: ${kernelError(e)}`);
  }
  const empty = design.parts.find((_, i) => !used[i]!.faces.length);
  if (empty) throw new PartError(`"${empty.name}" is empty: nothing is left of the solid`);

  await mkdir(dirname(resolve(out)), { recursive: true });
  const files: Report["files"] = [];
  const write = async (path: string, data: Uint8Array | Blob, what: string) => {
    await Bun.write(path, data);
    files.push({ path, what });
  };
  const single = design.parts.length === 1;
  const onBed = layOut(laid);
  if (single && !design.parts[0]!.color) {
    await write(`${out}.stl`, writeSTL(onBed), "to show and to print");
  } else if (single) {
    await write(`${out}.3mf`, write3MF([{ ...design.parts[0]!, mesh: onBed[0]! }]), "to show and to print");
  } else {
    const down: Vec = [0, 0, -box(used).min[2]];
    await write(`${out}.3mf`, write3MF(design.parts.map((p, i): NamedMesh => ({ name: p.name, color: p.color, mesh: moved(used[i]!, down) }))), "to show, assembled");
    for (const [i, p] of design.parts.entries()) await write(`${out}-${slug(p.name)}.stl`, writeSTL([layOut([laid[i]!])[0]!]), "one part, laid for printing");
  }
  if (o.step) await write(`${out}.step`, exportSTEP(design.parts.map((p) => ({ name: p.name, shape: p.shape.clone(), ...(p.color ? { color: p.color } : {}) }))), "for a CAD program");
  const drawn: Drawn[] = [...design.parts.map((p, i) => ({ mesh: used[i]!, color: p.color })), ...references.map((_, i) => ({ mesh: around[i]!, reference: true }))];
  await write(`${out}.png`, drawSheet(drawn, design.parts.map((p, i) => ({ mesh: onBed[i]!, color: p.color })), design.section), "your views, to check");

  const lines: Line[] = notes.map((text) => ({ level: "warning", text }));
  const usedAnalyses: Analysis[] = [];
  for (const [i, p] of design.parts.entries()) {
    const a = analyse(laid[i]!, limits.minWall);
    usedAnalyses.push(p.lay ? analyse(used[i]!, 0) : a);
    lines.push(...describe(single ? "" : `${p.name}: `, a, limits));
  }
  lines.push(...fit(design.parts, references), ...balance(usedAnalyses, references, around));
  return { files, lines };
}

/** The same checks on a file made elsewhere. */
export async function checkFile(path: string, out: string, limits = DEFAULT_LIMITS): Promise<Report> {
  let mesh: Mesh;
  try {
    mesh = readSTL(new Uint8Array(await Bun.file(path).arrayBuffer()));
  } catch (e) {
    throw new PartError(`${path}: ${(e as Error).message}`);
  }
  await mkdir(dirname(resolve(out)), { recursive: true });
  await Bun.write(`${out}.png`, drawSheet([{ mesh }], layOut([mesh]).map((m) => ({ mesh: m }))));
  return { files: [{ path: `${out}.png`, what: "your views, to check" }], lines: describe("", analyse(mesh, limits.minWall), limits) };
}

function describe(who: string, a: Analysis, { bed, minWall }: Limits): Line[] {
  const lines: Line[] = [];
  const say = (level: Line["level"], text: string) => lines.push({ level, text: who + text });
  const size = boxSize(a.box);
  // A part turns on the bed to fit, not up.
  const fits = size[2] <= bed[2] && Math.max(size[0], size[1]) <= Math.max(bed[0], bed[1]) && Math.min(size[0], size[1]) <= Math.min(bed[0], bed[1]);
  say(fits ? "ok" : "error", `${size.map(mm).join(" × ")} mm on the bed${fits ? "" : `, too large for a ${bed.join(" × ")} mm printer: split it or shrink it`}; ${Math.round(a.volume * PLA)} g of PLA if solid, about ${Math.round(a.volume * PLA * USUAL_FILL)} g as usually printed`);
  if (a.openEdges) say("error", `the surface is not closed (${a.openEdges} open edges): a slicer would guess what is inside`);
  else if (a.insideOut) say("error", "the surface is inside out");
  else say("ok", "closed solid");
  if (a.bodies > 1) say("warning", `${a.bodies} pieces that do not touch each other: join them, or make them separate parts`);
  if (a.cavities) say("warning", `${a.cavities} closed hollow(s) inside: supports printed there stay there`);
  const flat = a.contact / 100;
  if (a.contact < 25 || a.contact < size[2] ** 2 * 0.02) say("warning", `only ${flat.toFixed(1)} cm² flat on the bed for ${mm(size[2])} mm of height: it may come off; lay it on a larger face or widen its foot`);
  else say("ok", `${flat.toFixed(1)} cm² flat on the bed`);
  const { leaning, ceilings } = a.overhang;
  if (leaning > 20) say("warning", `${(leaning / 100).toFixed(1)} cm² lean more than 45° over nothing (red in the picture): supports needed, or another way up, or a chamfer under them`);
  if (ceilings > 20) say("warning", `${(ceilings / 100).toFixed(1)} cm² of flat ceilings (red in the picture): fine as bridges between two walls up to about 30 mm, else supports needed`);
  if (leaning <= 20 && ceilings <= 20) say("ok", "prints without supports");
  if (a.thin) {
    const { thinnest, at, share } = a.thin;
    if (share > 0.002) say("warning", `walls down to ${thinnest.toFixed(2)} mm near ${place(at)}: under ${minWall} mm they print badly or not at all`);
    else say("ok", `no wall under ${minWall} mm`);
  }
  return lines;
}

/** Whether the parts and what they are made for run into each other. */
function fit(parts: PartSpec[], references: ReferenceSpec[]): Line[] {
  const lines: Line[] = [];
  const all = [...parts, ...references];
  for (let i = 0; i < parts.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const [a, b] = [all[i]!, all[j]!];
      try {
        const shared = measureVolume(a.shape.clone().intersect(b.shape.clone()));
        if (shared > 0.5) {
          lines.push({ level: "warning", text: `${a.name} and ${b.name} overlap by ${shared.toFixed(1)} mm³: they cannot both be there` });
          continue;
        }
        const gap = measureDistanceBetween(a.shape, b.shape);
        lines.push({ level: "ok", text: gap < 0.01 ? `${a.name} and ${b.name} touch, without overlapping` : `${a.name} and ${b.name} are ${gap.toFixed(2)} mm apart at the closest` });
      } catch (e) {
        lines.push({ level: "warning", text: `${a.name} and ${b.name} could not be compared: ${kernelError(e)}` });
      }
    }
  }
  return lines;
}

/** Whether it stays up with what it carries. */
function balance(parts: Analysis[], references: ReferenceSpec[], around: Mesh[]): Line[] {
  const loads = references.flatMap((r, i) => (r.mass ? [{ name: r.name, mass: r.mass, center: analyse(around[i]!, 0).center }] : []));
  if (!loads.length) return [];
  const floor = Math.min(...parts.map((p) => p.box.min[2]));
  const foot = parts.find((p) => p.box.min[2] < floor + 0.05)!;
  const weights = [...loads, ...parts.map((p) => ({ mass: p.volume * PLA * USUAL_FILL, center: p.center }))];
  const total = weights.reduce((s, w) => s + w.mass, 0);
  const at = (k: 0 | 1) => weights.reduce((s, w) => s + w.mass * w.center[k], 0) / total;
  const margin = insideBy(foot.footprint, at(0), at(1));
  const carried = loads.map((l) => l.name).join(" and ");
  if (!Number.isFinite(margin)) return [{ level: "warning", text: `no flat face under it: its balance with ${carried} is unknown` }];
  if (margin < 0) return [{ level: "error", text: `it tips over with ${carried}: the centre of mass is ${mm(-margin)} mm outside the foot` }];
  return [{ level: margin < 8 ? "warning" : "ok", text: `with ${carried}, the centre of mass is ${mm(margin)} mm inside the edge of the foot${margin < 8 ? ": a touch could tip it over" : ""}` }];
}
