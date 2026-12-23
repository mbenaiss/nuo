import { mkdir } from "node:fs/promises";
import { basename, dirname, resolve } from "node:path";
import { exportSTEP, measureDistanceBetween, measureVolume, type Shape3D } from "replicad";
import { readSTL, write3MF, writeSTL, type NamedMesh } from "./files";
import { kernelError, meshOf, startKernel, toolkit, type Toolkit } from "./kernel";
import { analyse, box, boxSize, hull, insideBy, type Analysis, type Mesh, type Vec } from "./mesh";
import type { Look, PageData, PageStep, Place } from "./page/data";
import { packFloats, packMesh, packShares, writePage } from "./page/page";
import { limit, weakest, type Standing } from "./page/tipping";
import { drawSheet, PALETTE, type Drawn, type Section } from "./render";
import { strength, type Strength } from "./strength";

/** A mistake in the script or its arguments, said as it is to the bot. */
export class PartError extends Error {}

type Param = number | string | boolean;

interface PartSpec {
  name: string;
  shape: Shape3D;
  color?: string;
  /** Turns the part from how it is used to how it lies on the bed. */
  lay?: (shape: Shape3D) => Shape3D;
  /** The way it comes from when it is put together. */
  from?: Vec;
}

interface ReferenceSpec {
  name: string;
  shape: Shape3D;
  /** Grams, for the balance of what it stands on. */
  mass?: number;
  /** The table, the wall: it holds the part, instead of being carried by it. */
  fixed?: boolean;
  /** The part grips it: they overlap on purpose. */
  press?: boolean;
  look?: Look;
  from?: Vec;
}

interface PrintSettings {
  walls: number;
  /** %. */
  infill: number;
  material: string;
}

export interface Design {
  /** For the user, in their language. */
  title?: string;
  parts: PartSpec[];
  references?: ReferenceSpec[];
  section?: Section;
  place?: Place;
  /** Putting it together. */
  steps?: PageStep[];
  buy?: string[];
  print?: Partial<PrintSettings>;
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
const USUAL: PrintSettings = { walls: 2, infill: 15, material: "PLA" };
/** mm, for a 0.4 mm nozzle. */
const LINE = 0.42;
/** Under what a conversation can carry (MAX_MEDIA_BYTES). */
const MAX_PAGE = 19 * 1024 * 1024;
const LOOKS: Look[] = ["phone", "headphones", "wood", "metal", "fabric", "glass"];
const PLACES: Place[] = ["desk", "kitchen"];

/** Grams once printed: solid walls, a light middle. */
function printedWeight(a: Analysis, { walls, infill }: PrintSettings): number {
  const shell = Math.min(a.volume, a.area * walls * LINE);
  return (shell + ((a.volume - shell) * infill) / 100) * PLA;
}

const mm = (v: number) => v.toFixed(1);
const place = (v: Vec) => `x ${mm(v[0])}, y ${mm(v[1])}, z ${mm(v[2])}`;
export const slug = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "part";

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
  const isVec = (v: unknown) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite) && v.some(Boolean);
  for (const p of [...design.parts, ...(design.references ?? [])]) {
    if (p.from !== undefined && !isVec(p.from)) throw new PartError(`"from" of "${p.name}" must be a direction, such as [0, 0, 1]`);
  }
  for (const r of design.references ?? []) {
    if (r.look !== undefined && !LOOKS.includes(r.look)) throw new PartError(`the look of "${r.name}" is one of ${LOOKS.join(", ")}`);
  }
  if (design.place !== undefined && !PLACES.includes(design.place)) throw new PartError(`place is one of ${PLACES.join(", ")}`);
  const known = [...design.parts, ...(design.references ?? [])].map((p) => p.name);
  for (const s of design.steps ?? []) {
    if (typeof s?.title !== "string" || !Array.isArray(s.adds)) throw new PartError("each step is { title, text, adds: [names of the parts it puts in place] }");
    const lost = s.adds.find((n) => !known.includes(n));
    if (lost !== undefined) throw new PartError(`the step "${s.title}" adds "${lost}", which is neither a part nor a reference`);
  }
  if (design.buy !== undefined && !(Array.isArray(design.buy) && design.buy.every((b) => typeof b === "string"))) throw new PartError("buy is a list of texts");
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
export async function buildPart(script: string, out: string, o: { params?: Record<string, string>; limits?: Limits; forma?: boolean } = {}): Promise<Report> {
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
  const settings = { ...USUAL, ...design.print };
  const laidFiles: string[] = [];
  const onBed = layOut(laid);
  if (single && !design.parts[0]!.color) {
    laidFiles.push(`${out}.stl`);
    await write(laidFiles[0]!, writeSTL(onBed), "to print");
  } else if (single) {
    laidFiles.push(`${out}.3mf`);
    await write(laidFiles[0]!, write3MF([{ ...design.parts[0]!, mesh: onBed[0]! }]), "to print");
  } else {
    const down: Vec = [0, 0, -box(used).min[2]];
    await write(`${out}.3mf`, write3MF(design.parts.map((p, i): NamedMesh => ({ name: p.name, color: p.color, mesh: moved(used[i]!, down) }))), "the parts, assembled");
    for (const [i, p] of design.parts.entries()) {
      laidFiles.push(`${out}-${slug(p.name)}.stl`);
      await write(laidFiles[i]!, writeSTL([layOut([laid[i]!])[0]!]), "one part, laid for printing");
    }
  }
  await write(`${out}.step`, exportSTEP(design.parts.map((p) => ({ name: p.name, shape: p.shape.clone(), ...(p.color ? { color: p.color } : {}) }))), "to edit in Fusion 360, FreeCAD…");
  const drawn: Drawn[] = [...design.parts.map((p, i) => ({ mesh: used[i]!, color: p.color })), ...references.map((_, i) => ({ mesh: around[i]!, reference: true }))];
  await write(`${out}.png`, drawSheet(drawn, design.parts.map((p, i) => ({ mesh: onBed[i]!, color: p.color })), design.section), "your views, to check");

  const lines: Line[] = notes.map((text) => ({ level: "warning", text }));
  const analyses = design.parts.map((p, i) => {
    const onItsBed = analyse(laid[i]!, limits.minWall);
    return { laid: onItsBed, used: p.lay ? analyse(used[i]!, 0) : onItsBed };
  });
  analyses.forEach((a, i) => lines.push(...describe(single ? "" : `${design.parts[i]!.name}: `, a.laid, limits, settings)));
  lines.push(...fit(design.parts, references));

  const carried = references.map((r, i) => ({ ...r, mesh: around[i]! }));
  const held = carried.filter((r) => r.fixed);
  const loads = carried.filter((r) => !r.fixed);
  const standing = held.length ? undefined : stand(analyses.map((a) => a.used), loads, settings);
  if (standing) lines.push(...balance(standing, loads, used));
  else if (!held.length && loads.some((l) => l.mass)) lines.push({ level: "warning", text: "no flat face under it: its balance is unknown" });
  const works = strength(joined(used), held.map((r) => r.mesh), loads.map((r) => r.mesh));
  const load = loads.reduce((s, l) => s + (l.mass ?? 0), 0) / 1000;
  if (works) lines.push(...resistance(works, load, loads));
  else if (held.length) lines.push({ level: "warning", text: "its strength is unknown: a fixed reference must touch the part, and so must what it carries" });

  const middle = centre(used);
  let first = 0;
  const data: PageData = {
    title: design.title ?? design.parts[0]!.name,
    place: design.place ?? "desk",
    parts: design.parts.map((p, i) => {
      const count = used[i]!.points.length / 3;
      const bent = works && { moves: packFloats(works.moves.slice(first * 3, (first + count) * 3)), strain: packShares(works.strain.slice(first, first + count)) };
      first += count;
      const { laid: a } = analyses[i]!;
      return {
        name: p.name,
        color: p.color ?? PALETTE[i % PALETTE.length]!,
        mesh: packMesh(used[i]!),
        up: p.lay ? pileUp(used[i]!, laid[i]!) : [0, 0, 1],
        ...(p.lay ? { laid: packMesh(laid[i]!) } : {}),
        from: p.from ?? away(centre([used[i]!]), middle),
        print: { size: boxSize(a.box), grams: printedWeight(a, settings), supports: a.overhang.leaning > SPECK, file: basename(laidFiles[i]!) },
        ...(bent ? { bent } : {}),
      };
    }),
    references: carried.map((r) => ({ name: r.name, mesh: packMesh(r.mesh), fixed: !!r.fixed, from: r.from ?? away(centre([r.mesh]), middle), ...(r.mass ? { mass: r.mass } : {}), ...(r.look ? { look: r.look } : {}) })),
    ...(standing ? { standing } : {}),
    ...(works ? { held: { bend: works.bend, breaks: works.breaks, ...(load ? { load } : {}) } } : {}),
    steps: design.steps ?? [],
    buy: design.buy ?? [],
    print: { bed: limits.bed, ...settings, forma: !!o.forma },
  };
  const page = await writePage(data);
  if (page.length > MAX_PAGE) lines.push({ level: "warning", text: "too many small details for a 3D page: show the .3mf or the .stl, or simplify the texture" });
  else {
    await Bun.write(`${out}.html`, page);
    files.unshift({ path: `${out}.html`, what: "the 3D page to show the user" });
  }
  return { files, lines };
}

function joined(meshes: Mesh[]): Mesh {
  if (meshes.length === 1) return meshes[0]!;
  const points: number[] = [];
  const faces: number[] = [];
  for (const m of meshes) {
    const from = points.length / 3;
    for (const v of m.points) points.push(v);
    for (const f of m.faces) faces.push(f + from);
  }
  return { points: Float64Array.from(points), faces: Uint32Array.from(faces) };
}

/** The way the layers pile up, seen on the part as it is used: what the height on the bed follows. */
function pileUp(used: Mesh, laid: Mesh): Vec {
  const n = used.points.length;
  if (laid.points.length !== n) return [0, 0, 1];
  const at = (m: Mesh, i: number, k: number) => m.points[i + k]! - m.points[k]!;
  const s = Array.from({ length: 3 }, () => [0, 0, 0, 0]);
  for (let i = 0; i < n; i += 3) for (let a = 0; a < 3; a++) for (let b = 0; b < 4; b++) s[a]![b]! += at(used, i, a) * (b < 3 ? at(used, i, b) : at(laid, i, 2));
  for (let a = 0; a < 3; a++) {
    const pivot = s[a]![a]!;
    if (Math.abs(pivot) < 1e-6) return [0, 0, 1];
    for (let r = 0; r < 3; r++) {
      if (r === a) continue;
      const f = s[r]![a]! / pivot;
      for (let b = a; b < 4; b++) s[r]![b]! -= f * s[a]![b]!;
    }
  }
  const up = s.map((row, a) => row[3]! / row[a]!) as Vec;
  // The same points in another order fit no direction.
  return Math.abs(Math.hypot(...up) - 1) < 0.01 ? (up.map((v) => Math.round(v * 1e4) / 1e4) as Vec) : [0, 0, 1];
}

const centre = (meshes: Mesh[]): Vec => {
  const b = box(meshes);
  return b.min.map((v, k) => (v + b.max[k]!) / 2) as Vec;
};

/** Away from the middle of the whole, else from above. */
function away(from: Vec, middle: Vec): Vec {
  const d = from.map((v, k) => v - middle[k]!) as Vec;
  return Math.hypot(...d) < 2 ? [0, 0, 1] : d;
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
  return { files: [{ path: `${out}.png`, what: "your views, to check" }], lines: describe("", analyse(mesh, limits.minWall), limits, USUAL) };
}

/** mm² of overhang nobody notices. */
const SPECK = 20;

function describe(who: string, a: Analysis, { bed, minWall }: Limits, settings: PrintSettings): Line[] {
  const lines: Line[] = [];
  const say = (level: Line["level"], text: string) => lines.push({ level, text: who + text });
  const size = boxSize(a.box);
  // A part turns on the bed to fit, not up.
  const fits = size[2] <= bed[2] && Math.max(size[0], size[1]) <= Math.max(bed[0], bed[1]) && Math.min(size[0], size[1]) <= Math.min(bed[0], bed[1]);
  say(fits ? "ok" : "error", `${size.map(mm).join(" × ")} mm on the bed${fits ? "" : `, too large for a ${bed.join(" × ")} mm printer: split it or shrink it`}; about ${Math.round(printedWeight(a, settings))} g of ${settings.material} with ${settings.walls} walls and ${settings.infill} % of infill`);
  if (a.openEdges) say("error", `the surface is not closed (${a.openEdges} open edges): a slicer would guess what is inside`);
  else if (a.insideOut) say("error", "the surface is inside out");
  else say("ok", "closed solid");
  if (a.bodies > 1) say("warning", `${a.bodies} pieces that do not touch each other: join them, or make them separate parts`);
  if (a.cavities) say("warning", `${a.cavities} closed hollow(s) inside: supports printed there stay there`);
  const flat = a.contact / 100;
  if (a.contact < 25 || a.contact < size[2] ** 2 * 0.02) say("warning", `only ${flat.toFixed(1)} cm² flat on the bed for ${mm(size[2])} mm of height: it may come off; lay it on a larger face or widen its foot`);
  else say("ok", `${flat.toFixed(1)} cm² flat on the bed`);
  const { leaning, ceilings } = a.overhang;
  if (leaning > SPECK) say("warning", `${(leaning / 100).toFixed(1)} cm² lean more than 45° over nothing (red in the picture): supports needed, or another way up, or a chamfer under them`);
  if (ceilings > SPECK) say("warning", `${(ceilings / 100).toFixed(1)} cm² of flat ceilings (red in the picture): fine as bridges between two walls up to about 30 mm, else supports needed`);
  if (leaning <= SPECK && ceilings <= SPECK) say("ok", "prints without supports");
  if (a.rounded > SPECK) say("warning", "an edge against the bed is rounded: its underside prints rough and Forma reports it as an overhang; put a chamfer there");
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
        const grips = (b as ReferenceSpec).press === true;
        if (grips) {
          lines.push(shared > 0.5 ? { level: "ok", text: `${a.name} grips ${b.name}, as intended` } : { level: "warning", text: `${a.name} should grip ${b.name}, and does not press on it` });
          continue;
        }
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

type Load = ReferenceSpec & { mesh: Mesh };

/** The part and what it carries, as one thing on a table. Undefined without a flat face under it. */
function stand(parts: Analysis[], loads: Load[], settings: PrintSettings): Standing | undefined {
  const floor = Math.min(...parts.map((p) => p.box.min[2]));
  const foot = hull(parts.filter((p) => p.box.min[2] < floor + 0.05).flatMap((p) => p.footprint));
  if (foot.length < 3) return undefined;
  const weights = [
    ...loads.flatMap((l) => (l.mass ? [{ mass: l.mass / 1000, center: analyse(l.mesh, 0).center, size: boxSize(box([l.mesh])) }] : [])),
    ...parts.map((p) => ({ mass: printedWeight(p, settings) / 1000, center: p.center, size: boxSize(p.box) })),
  ];
  const mass = weights.reduce((s, w) => s + w.mass, 0);
  if (!(mass > 0)) return undefined;
  const center = [0, 1, 2].map((k) => weights.reduce((s, w) => s + w.mass * w.center[k]!, 0) / mass) as Vec;
  // Each as a full box, about any level axis: enough to fall at a believable speed.
  const inertia = weights.reduce((s, w) => s + w.mass * (Math.hypot(...w.size) ** 2 / 14 + w.center.reduce((d, v, k) => d + (v - center[k]!) ** 2, 0)), 0);
  return { mass, center, inertia, foot, floor };
}

/** Whether it stays up with what it carries, and what a push at the top does. */
function balance(s: Standing, loads: Load[], parts: Mesh[]): Line[] {
  const heavy = loads.filter((l) => l.mass);
  const carried = heavy.map((l) => l.name).join(" and ");
  const margin = insideBy(s.foot, s.center[0], s.center[1]);
  const what = carried ? ` with ${carried}` : "";
  if (margin < 0) return [{ level: "error", text: `it tips over${what}: the centre of mass is ${mm(-margin)} mm outside the foot` }];
  const lines: Line[] = [];
  if (carried) lines.push({ level: margin < 8 ? "warning" : "ok", text: `with ${carried}, the centre of mass is ${mm(margin)} mm inside the edge of the foot${margin < 8 ? ": a touch could tip it over" : ""}` });
  const b = box([...parts, ...heavy.map((l) => l.mesh)]);
  const { push, verdict } = weakest(s, [s.center[0], s.center[1], b.max[2]]);
  const grams = Math.round(verdict.force * 1000);
  const toward = Math.abs(push[0]) > Math.abs(push[1]) ? (push[0] > 0 ? "the right" : "the left") : push[1] > 0 ? "the back" : "the front";
  if (verdict.how === "tips") lines.push({ level: carried && grams < 40 ? "warning" : "ok", text: `pushed at its top toward ${toward}, it tips over from ${grams} g${what}${grams < 40 ? ": widen or weigh down the foot" : ""}` });
  else if (limit(s, s.center, push).how === "slides") lines.push({ level: "ok", text: `pushed at its top, it slides before it tips over${what}` });
  return lines;
}

function resistance(s: Strength, load: number, loads: Load[]): Line[] {
  const names = loads.map((l) => l.name).join(" and ");
  const kg = load || 1;
  const bend = s.bend * kg;
  const under = load ? `under ${names} (${Math.round(load * 1000)} g)` : "under 1 kg";
  const weak = load ? s.breaks < 3 * load : s.breaks < 1;
  return [
    { level: bend > 3 ? "warning" : "ok", text: `${under}, it bends by ${bend.toFixed(bend < 1 ? 2 : 1)} mm${bend > 3 ? ": make it thicker or shorter" : ""}` },
    { level: weak ? "warning" : "ok", text: `it would break around ${s.breaks.toFixed(1)} kg, near ${place(s.at)} (estimate, printed PLA; count on half)${weak ? ": thicken that place or round its inner corner" : ""}` },
  ];
}
