import { existsSync, readdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import * as replicad from "replicad";
import openCascade from "replicad-opencascadejs";
import type { EdgeFinder, FinderFunction, Shape3D } from "replicad";
import { box, openEdges, weld, type Mesh } from "./mesh";

/** OpenCascade, the CAD kernel, driven through replicad: exact solids with real fillets, not triangles. */

/** Beside the bundle for a profile's agents (src/profiles/runtime.ts), else in node_modules. */
const wasmPath = () => process.env.NUO_PART_WASM ?? fileURLToPath(import.meta.resolve("replicad-opencascadejs/wasm"));

let ready: Promise<void> | undefined;

export function startKernel(): Promise<void> {
  return (ready ??= (async () => {
    const start = openCascade as unknown as (o: { locateFile: () => string; print: () => void }) => Promise<Parameters<typeof replicad.setOC>[0]>;
    // It reports each STEP file on stdout, where the report goes.
    replicad.setOC(await start({ locateFile: wasmPath, print: () => {} }));
  })());
}

/** The kernel throws bare numbers (the address of its exception). */
export function kernelError(e: unknown): string {
  const message = e instanceof Error ? e.message : "";
  if (typeof e === "number" || /^\d*$/.test(message)) return "the CAD kernel refused an operation (often a fillet or a shell too large for its edges, or shapes that only touch)";
  return message;
}

export function meshOf(shape: Shape3D): Mesh {
  const m = shape.mesh({ tolerance: 0.02, angularTolerance: 0.12 });
  return weld(m.vertices, m.triangles);
}

/** Rounding edges keeps a solid closed and inside the box it had. */
function isSound(eased: Shape3D, original: Shape3D): boolean {
  const mesh = (s: Shape3D) => {
    const m = s.mesh({ tolerance: 0.2, angularTolerance: 0.5 });
    return weld(m.vertices, m.triangles);
  };
  const [m, source] = [mesh(eased), mesh(original)];
  if (!m.faces.length || openEdges(m) > openEdges(source)) return false;
  const [now, before] = [box([m]), box([source])];
  return [0, 1, 2].every((k) => now.min[k]! > before.min[k]! - 0.3 && now.max[k]! < before.max[k]! + 0.3);
}

type Point2 = [number, number];

/**
 * The outline of a band of constant thickness that follows a line of points, its bends rounded inside and out and its
 * ends round: a stand, a hook, a clip or a handle seen from the side, in one stroke.
 */
function ribbon(points: Point2[], thickness: number, radius: number | number[] = thickness): replicad.Drawing {
  if (points.length < 2) throw new Error("ribbon needs two points or more");
  const half = thickness / 2;
  const toward = (a: Point2, b: Point2): Point2 => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!l) throw new Error("ribbon has the same point twice in a row");
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  const along = (p: Point2, d: Point2, by: number): Point2 => [p[0] + d[0] * by, p[1] + d[1] * by];
  type Step = { to: Point2; via?: Point2 };
  const left: Step[] = [];
  const right: Step[] = [];
  const first = toward(points[0]!, points[1]!);
  const normal = (d: Point2): Point2 => [-d[1], d[0]];
  left.push({ to: along(points[0]!, normal(first), half) });
  right.push({ to: along(points[0]!, normal(first), -half) });
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i]!;
    const [before, after] = [toward(points[i - 1]!, p), toward(p, points[i + 1]!)];
    const turn = Math.atan2(before[0] * after[1] - before[1] * after[0], before[0] * after[0] + before[1] * after[1]);
    if (Math.abs(turn) < 1e-3) continue;
    // Tighter than half the thickness, the inside of the bend would fold over itself.
    const r = Math.max((Array.isArray(radius) ? radius[i - 1] : radius) ?? thickness, half + 0.1);
    const cut = r * Math.tan(Math.abs(turn) / 2);
    const side = Math.sign(turn);
    const start = along(p, before, -cut);
    const center = along(start, normal(before), side * r);
    const middle = toward(center, p);
    for (const [list, offset] of [[left, half], [right, -half]] as const) {
      list.push({ to: along(start, normal(before), offset) });
      list.push({ to: along(along(p, after, cut), normal(after), offset), via: along(center, middle, r - side * offset) });
    }
  }
  const end = points.at(-1)!;
  const last = toward(points.at(-2)!, end);
  left.push({ to: along(end, normal(last), half) });
  right.push({ to: along(end, normal(last), -half) });
  const pen = replicad.draw(left[0]!.to);
  const go = (s: Step) => (s.via ? pen.threePointsArcTo(s.to, s.via) : pen.lineTo(s.to));
  left.slice(1).forEach(go);
  pen.threePointsArcTo(right.at(-1)!.to, along(end, last, half));
  // Back along the other side: each arc now starts where it ended.
  for (let i = right.length - 1; i > 0; i--) go({ to: right[i - 1]!.to, via: right[i]!.via });
  pen.threePointsArcTo(left[0]!.to, along(points[0]!, first, -half));
  return pen.close();
}

/** A circle whose rim is cut by `count` round grooves: extruded with a twist, a fluted foot, a knob, a vase. */
function fluted(radius: number, count: number, depth: number): replicad.Drawing {
  const wide = (2 * Math.PI * radius) / count;
  if (!(count >= 3 && depth > 0 && depth < wide / 2)) throw new Error(`fluted: a depth of ${depth} mm needs fewer grooves (at most ${Math.floor((Math.PI * radius) / depth) - 1})`);
  const at = (i: number, r: number): Point2 => [r * Math.cos((i * Math.PI) / count), r * Math.sin((i * Math.PI) / count)];
  const pen = replicad.draw(at(0, radius));
  // A groove then a rounded ridge, so that no edge is sharp.
  for (let i = 0; i < count; i++) pen.threePointsArcTo(at(i * 2 + 1.4, radius - depth * 0.35), at(i * 2 + 0.7, radius - depth)).threePointsArcTo(at(i * 2 + 2, radius), at(i * 2 + 1.7, radius + depth * 0.05));
  return pen.close();
}

type Edges = FinderFunction<EdgeFinder, replicad.AnyShape>;

const FONT_FOLDERS = ["/usr/share/fonts", "/usr/local/share/fonts", "/System/Library/Fonts/Supplemental", "/Library/Fonts"];
const FONTS = ["Inter-Bold.ttf", "DejaVuSans-Bold.ttf", "LiberationSans-Bold.ttf", "NotoSans-Bold.ttf", "Roboto-Bold.ttf", "Arial Bold.ttf"];

/** What a part's script gets: all of replicad, and what its bare functions lack. */
export function toolkit(note: (text: string) => void) {
  const eased = (kind: "fillet" | "chamfer") => (shape: Shape3D, radius: number, edges?: Edges): Shape3D => {
    for (const share of [1, 0.75, 0.5, 0.3, 0.15]) {
      const r = Math.round(radius * share * 100) / 100;
      try {
        const out = shape.clone()[kind](r, edges);
        // A fillet too large can come back as a broken solid instead of an error.
        if (!isSound(out, shape)) continue;
        if (share < 1) note(`a ${kind} of ${radius} mm did not fit its edges: ${r} mm used`);
        return out;
      } catch {
        // smaller
      }
    }
    note(`a ${kind} of ${radius} mm did not fit its edges at any size: left out`);
    return shape;
  };
  return {
    ...replicad,
    ribbon,
    fluted,
    softFillet: eased("fillet"),
    softChamfer: eased("chamfer"),
    /** Loads a TTF for drawText: the one given, else a bold sans of this machine. */
    async useFont(path?: string): Promise<void> {
      const found = path ?? systemFont();
      if (!found) throw new Error("no TTF font found on this machine: pass the path of one to useFont");
      const bytes = await readFile(found);
      await replicad.loadFont(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, "default", true);
    },
  };
}

function systemFont(): string | undefined {
  const files = FONT_FOLDERS.filter(existsSync).flatMap((folder) => readdirSync(folder, { recursive: true, encoding: "utf8" }).map((f) => `${folder}/${f}`));
  for (const name of FONTS) {
    const file = files.find((f) => f.endsWith(`/${name}`));
    if (file) return file;
  }
  return undefined;
}

export type Toolkit = ReturnType<typeof toolkit>;
