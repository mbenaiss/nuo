/** Triangles in millimetres, Z up, whose corners are shared: an edge between two faces names the same two points. */
export interface Mesh {
  /** x, y, z per point. */
  points: Float64Array;
  /** Three points per triangle, counterclockwise seen from outside. */
  faces: Uint32Array;
}

export type Vec = [number, number, number];

export interface Box {
  min: Vec;
  max: Vec;
}

export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const length = (a: Vec) => Math.hypot(a[0], a[1], a[2]);

export const point = (m: Mesh, i: number): Vec => [m.points[i * 3]!, m.points[i * 3 + 1]!, m.points[i * 3 + 2]!];

/** The normal of each face, its length twice the area. */
export function faceNormals(m: Mesh): Vec[] {
  const out: Vec[] = [];
  for (let i = 0; i < m.faces.length; i += 3) {
    const a = point(m, m.faces[i]!);
    out.push(cross(sub(point(m, m.faces[i + 1]!), a), sub(point(m, m.faces[i + 2]!), a)));
  }
  return out;
}

export function box(meshes: Mesh[]): Box {
  const b: Box = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  for (const { points } of meshes) {
    for (let i = 0; i < points.length; i++) {
      const axis = i % 3;
      b.min[axis] = Math.min(b.min[axis]!, points[i]!);
      b.max[axis] = Math.max(b.max[axis]!, points[i]!);
    }
  }
  return b;
}

export const boxSize = (b: Box): Vec => sub(b.max, b.min);

/** How the edges of a mesh fail to close it: an edge of a solid has one face on each side. */
export function openEdges(m: Mesh): number {
  const seen = new Map<number, number>();
  const count = m.points.length / 3;
  for (let i = 0; i < m.faces.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const a = m.faces[i + k]!;
      const b = m.faces[i + ((k + 1) % 3)]!;
      const key = Math.min(a, b) * count + Math.max(a, b);
      seen.set(key, (seen.get(key) ?? 0) + (a < b ? 1 : -1));
    }
  }
  let open = 0;
  for (const n of seen.values()) if (n !== 0) open++;
  return open;
}

function mergeOn(points: ArrayLike<number>, faces: ArrayLike<number>, step: number, shift: number): Mesh {
  const known = new Map<string, number>();
  const kept: number[] = [];
  const target = new Uint32Array(points.length / 3);
  for (let i = 0; i < target.length; i++) {
    const [x, y, z] = [points[i * 3]!, points[i * 3 + 1]!, points[i * 3 + 2]!];
    const key = [x, y, z].map((v) => Math.floor(v / step + shift)).join();
    let index = known.get(key);
    if (index === undefined) {
      index = kept.length / 3;
      known.set(key, index);
      kept.push(x, y, z);
    }
    target[i] = index;
  }
  const out: number[] = [];
  for (let i = 0; i < faces.length; i += 3) {
    const [a, b, c] = [target[faces[i]!]!, target[faces[i + 1]!]!, target[faces[i + 2]!]!];
    if (a !== b && b !== c && a !== c) out.push(a, b, c);
  }
  return { points: Float64Array.from(kept), faces: Uint32Array.from(out) };
}

/**
 * Joins the points two faces each have a copy of. Two copies can fall on either side of a grid line: another grid is
 * tried when the first one leaves edges open.
 */
export function weld(points: ArrayLike<number>, faces: ArrayLike<number>): Mesh {
  let best: { mesh: Mesh; open: number } | undefined;
  for (const [step, shift] of [[1e-4, 0.5], [1e-4, 0.13], [1e-3, 0.5], [1e-3, 0.13]] as const) {
    const mesh = mergeOn(points, faces, step, shift);
    const open = openEdges(mesh);
    if (!best || open < best.open) best = { mesh, open };
    if (!open) break;
  }
  return best!.mesh;
}

/** Signed: a body turned inside out, or a closed hole inside one, counts below zero. */
function volumes(m: Mesh, groupOf: (face: number) => number, groups: number): { volume: number[]; center: Vec } {
  const volume = new Array<number>(groups).fill(0);
  const moment: Vec = [0, 0, 0];
  let total = 0;
  for (let i = 0; i < m.faces.length; i += 3) {
    const a = point(m, m.faces[i]!);
    const b = point(m, m.faces[i + 1]!);
    const c = point(m, m.faces[i + 2]!);
    const v = dot(a, cross(b, c)) / 6;
    volume[groupOf(i / 3)]! += v;
    total += v;
    for (let k = 0; k < 3; k++) moment[k]! += (v * (a[k]! + b[k]! + c[k]!)) / 4;
  }
  return { volume, center: total ? (moment.map((x) => x / total) as Vec) : [0, 0, 0] };
}

/** The connected piece each face belongs to. */
function pieces(m: Mesh): { of: Uint32Array; count: number } {
  const parent = Uint32Array.from({ length: m.points.length / 3 }, (_, i) => i);
  const root = (i: number): number => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]!]!;
    return i;
  };
  for (let i = 0; i < m.faces.length; i += 3) {
    const a = root(m.faces[i]!);
    parent[root(m.faces[i + 1]!)] = a;
    parent[root(m.faces[i + 2]!)] = root(a);
  }
  const ids = new Map<number, number>();
  const of = new Uint32Array(m.faces.length / 3);
  for (let i = 0; i < of.length; i++) {
    const r = root(m.faces[i * 3]!);
    if (!ids.has(r)) ids.set(r, ids.size);
    of[i] = ids.get(r)!;
  }
  return { of, count: ids.size };
}

/** Faces that lean further than this from the vertical hang in the air without a support. */
const OVERHANG = Math.sin((46 * Math.PI) / 180);
const FLAT = 0.985;
const BED_GAP = 0.05;
/** Below this height above the bed, a chamfer or a fillet prints on the squashed first layers; a flat ceiling does not. */
const FIRST_LAYERS = 0.8;
/** A rounded edge that hangs higher than this over the bed shows. */
const ROUGH = 0.3;

const isFlat = (normal: Vec) => normal[2] < -FLAT * length(normal);

export const isOverhang = (normal: Vec, lowest: number, bed: number) =>
  normal[2] < -OVERHANG * length(normal) && lowest > bed + (isFlat(normal) ? BED_GAP : FIRST_LAYERS);

export interface Thickness {
  thinnest: number;
  at: Vec;
  /** Share of the measured surface under the limit, 0 to 1. */
  share: number;
}

export interface Analysis {
  box: Box;
  /** mm³. */
  volume: number;
  center: Vec;
  openEdges: number;
  insideOut: boolean;
  /** Pieces that do not touch each other. */
  bodies: number;
  /** Closed holes nothing can get out of. */
  cavities: number;
  /** mm² flat on the bed. */
  contact: number;
  footprint: [number, number][];
  /** mm², leaning faces and flat ceilings apart: a short ceiling is bridged. */
  overhang: { leaning: number; ceilings: number };
  /** mm² of rounded edge against the bed: no support, but printed rough. */
  rounded: number;
  /** mm². */
  area: number;
  thin?: Thickness;
}

export function analyse(m: Mesh, minWall: number): Analysis {
  const normals = faceNormals(m);
  const { of, count } = pieces(m);
  const { volume, center } = volumes(m, (f) => of[f]!, count);
  const b = box([m]);
  const bed = b.min[2];
  const overhang = { leaning: 0, ceilings: 0 };
  const touching: [number, number][] = [];
  let contact = 0;
  let skin = 0;
  let rounded = 0;
  let roundedTo = bed;
  normals.forEach((n, f) => {
    const area = length(n) / 2;
    if (!area) return;
    skin += area;
    const corners = [0, 1, 2].map((k) => point(m, m.faces[f * 3 + k]!));
    const lowest = Math.min(...corners.map((c) => c[2]));
    if (isFlat(n) && Math.max(...corners.map((c) => c[2])) < bed + BED_GAP) {
      contact += area;
      for (const c of corners) touching.push([c[0], c[1]]);
    } else if (isOverhang(n, lowest, bed)) {
      overhang[isFlat(n) ? "ceilings" : "leaning"] += area;
    } else if (n[2] < -OVERHANG * length(n)) {
      rounded += area;
      roundedTo = Math.max(roundedTo, ...corners.map((c) => c[2]));
    }
  });
  const total = volume.reduce((s, v) => s + v, 0);
  const open = openEdges(m);
  return {
    box: b,
    volume: Math.abs(total),
    center,
    openEdges: open,
    insideOut: total < 0,
    bodies: volume.filter((v) => v > 0 === total > 0).length,
    cavities: open ? 0 : volume.filter((v) => v > 0 !== total > 0).length,
    contact,
    footprint: hull(touching),
    overhang,
    rounded: roundedTo > bed + ROUGH ? rounded : 0,
    area: skin,
    thin: open || !minWall ? undefined : thickness(m, normals, minWall),
  };
}

const MAX_RAY_TESTS = 3e7;

/** Looks straight in from points spread over the surface for the opposite wall. */
function thickness(m: Mesh, normals: Vec[], limit: number): Thickness | undefined {
  const faces = normals.length;
  const samples = Math.floor(Math.min(4000, Math.max(200, MAX_RAY_TESTS / Math.max(faces, 1))));
  const areas = normals.map(length);
  const total = areas.reduce((s, a) => s + a, 0);
  // Laid flat, the triangles are read in order by the inner loop.
  const flat = new Float64Array(faces * 9);
  for (let f = 0; f < faces; f++) {
    const a = point(m, m.faces[f * 3]!);
    flat.set([...a, ...sub(point(m, m.faces[f * 3 + 1]!), a), ...sub(point(m, m.faces[f * 3 + 2]!), a)], f * 9);
  }
  // A fixed sequence: the same part always gets the same report.
  let seed = 1;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  let face = 0;
  let passed = areas[0] ?? 0;
  let measured = 0;
  let thin = 0;
  let best: { thinnest: number; at: Vec } | undefined;
  for (let s = 0; s < samples; s++) {
    const goal = ((s + 0.5) / samples) * total;
    while (passed < goal && face < faces - 1) passed += areas[++face]!;
    if (!areas[face]) continue;
    const n = normals[face]!.map((x) => -x / areas[face]!) as Vec;
    let [u, v] = [random(), random()];
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    const o = [0, 1, 2].map((k) => flat[face * 9 + k]! + u * flat[face * 9 + 3 + k]! + v * flat[face * 9 + 6 + k]!) as Vec;
    const hit = firstWall(flat, faces, o, n, face);
    // A wall that is not about parallel is the other side of an edge, thin by nature.
    if (!hit || dot(normals[hit.face]!, n) < 0.8 * areas[hit.face]!) continue;
    measured++;
    if (hit.distance < limit) thin++;
    if (!best || hit.distance < best.thinnest) best = { thinnest: hit.distance, at: o };
  }
  return best && { ...best, share: thin / measured };
}

function firstWall(flat: Float64Array, faces: number, o: Vec, d: Vec, from: number): { distance: number; face: number } | undefined {
  let distance = Infinity;
  let face = -1;
  const [dx, dy, dz] = d;
  for (let f = 0; f < faces; f++) {
    if (f === from) continue;
    const i = f * 9;
    const e1x = flat[i + 3]!, e1y = flat[i + 4]!, e1z = flat[i + 5]!;
    const e2x = flat[i + 6]!, e2y = flat[i + 7]!, e2z = flat[i + 8]!;
    const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
    const det = e1x * px + e1y * py + e1z * pz;
    if (det > -1e-12 && det < 1e-12) continue;
    const tx = o[0] - flat[i]!, ty = o[1] - flat[i + 1]!, tz = o[2] - flat[i + 2]!;
    const u = (tx * px + ty * py + tz * pz) / det;
    if (u < 0 || u > 1) continue;
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
    const v = (dx * qx + dy * qy + dz * qz) / det;
    if (v < 0 || u + v > 1) continue;
    const t = (e2x * qx + e2y * qy + e2z * qz) / det;
    if (t > 1e-3 && t < distance) {
      distance = t;
      face = f;
    }
  }
  return face < 0 ? undefined : { distance, face };
}

/** Convex, counterclockwise. */
export function hull(points: [number, number][]): [number, number][] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (sorted.length < 3) return sorted;
  const half = (list: [number, number][]) => {
    const out: [number, number][] = [];
    for (const p of list) {
      while (out.length > 1) {
        const [a, b] = [out.at(-2)!, out.at(-1)!];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        out.pop();
      }
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

/** How far a point is inside a convex outline, below zero when it is outside. */
export function insideBy(outline: [number, number][], x: number, y: number): number {
  if (outline.length < 3) return -Infinity;
  return Math.min(
    ...outline.map((a, i) => {
      const b = outline[(i + 1) % outline.length]!;
      const side = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / side;
    }),
  );
}
