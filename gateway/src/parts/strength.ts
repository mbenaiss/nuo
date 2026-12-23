import { box, boxSize, type Mesh, type Vec } from "./mesh";

/**
 * How much a part held by one thing (a table, a wall) bends under another: finite elements on small cubes. An order of
 * magnitude, for the bot to size a hook and for the user to try it: it knows neither the layers nor a hidden flaw.
 */

/** PLA as usually printed (a solid skin, a light middle), in N/mm². */
const STIFFNESS = 1900;
const POISSON = 0.35;
/** Where it gives, along the layers: printed PLA holds about 32 N/mm², less what cubes this large blur of the peak. */
const BREAKS = 27;
const KGF = 9.81;
const MAX_CUBES = 8_000;

export interface Strength {
  /** mm of bend under 1 kg, at the most. */
  bend: number;
  /** kg that break it. */
  breaks: number;
  at: Vec;
  /** mm under 1 kg, x, y, z per point of the mesh. */
  moves: Float32Array;
  /** 0 to 1 per point: how hard it works next to the hardest place. */
  strain: Float32Array;
}

type Grid = { size: number; n: Vec; origin: Vec; solid: Uint8Array };

/** Fills the mesh with cubes: along each column, inside is between an entry and an exit. */
function voxels(m: Mesh, size: number): Grid {
  const b = box([m]);
  const n = boxSize(b).map((s) => Math.max(1, Math.round(s / size))) as Vec;
  const pad = boxSize(b).map((s, k) => (s - n[k]! * size) / 2);
  const origin = b.min.map((v, k) => v + pad[k]!) as Vec;
  const hits: number[][] = Array.from({ length: n[0] * n[1] }, () => []);
  for (let f = 0; f < m.faces.length; f += 3) {
    const [a, c, d] = [0, 1, 2].map((k) => m.faces[f + k]! * 3) as Vec;
    const P = m.points;
    const [x1, y1, x2, y2, x3, y3] = [P[a]!, P[a + 1]!, P[c]!, P[c + 1]!, P[d]!, P[d + 1]!];
    const det = (x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1);
    if (Math.abs(det) < 1e-9) continue;
    // Off the cubes' middles by a hair, so that no ray runs along an edge.
    const cx = (i: number) => origin[0] + (i + 0.5) * size + 1.234e-4;
    const cy = (j: number) => origin[1] + (j + 0.5) * size + 2.345e-4;
    const i0 = Math.max(0, Math.floor((Math.min(x1, x2, x3) - origin[0]) / size - 0.5));
    const i1 = Math.min(n[0] - 1, Math.ceil((Math.max(x1, x2, x3) - origin[0]) / size));
    const j0 = Math.max(0, Math.floor((Math.min(y1, y2, y3) - origin[1]) / size - 0.5));
    const j1 = Math.min(n[1] - 1, Math.ceil((Math.max(y1, y2, y3) - origin[1]) / size));
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const u = ((cx(i) - x1) * (y3 - y1) - (x3 - x1) * (cy(j) - y1)) / det;
        const v = ((x2 - x1) * (cy(j) - y1) - (cx(i) - x1) * (y2 - y1)) / det;
        if (u >= 0 && v >= 0 && u + v <= 1) hits[i * n[1] + j]!.push(P[a + 2]! + u * (P[c + 2]! - P[a + 2]!) + v * (P[d + 2]! - P[a + 2]!));
      }
    }
  }
  const solid = new Uint8Array(n[0] * n[1] * n[2]);
  hits.forEach((column, at) => {
    column.sort((a, b) => a - b);
    for (let h = 0; h + 1 < column.length; h += 2) {
      const from = Math.max(0, Math.ceil((column[h]! - origin[2]) / size - 0.5));
      const to = Math.min(n[2] - 1, Math.floor((column[h + 1]! - origin[2]) / size - 0.5));
      for (let k = from; k <= to; k++) solid[at * n[2] + k] = 1;
    }
  });
  return { size, n, origin, solid };
}

/** The corners of a cube, x then y then z. */
const CORNERS: Vec[] = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c >> 2, (c >> 1) & 1, c & 1]);

/** Strain from the moves of the corners, at a point of the cube (each -1 to 1), one row per component. */
function strainRows(p: Vec, size: number): number[][] {
  const B = Array.from({ length: 6 }, () => new Array<number>(24).fill(0));
  CORNERS.forEach((c, i) => {
    const s = c.map((v) => v * 2 - 1);
    const f = [0, 1, 2].map((k) => (1 + p[k]! * s[k]!) / 2);
    const d = [0, 1, 2].map((k) => (s[k]! / size) * f[(k + 1) % 3]! * f[(k + 2) % 3]!);
    const [x, y, z] = [i * 3, i * 3 + 1, i * 3 + 2];
    B[0]![x] = B[3]![y] = B[5]![z] = d[0]!;
    B[1]![y] = B[3]![x] = B[4]![z] = d[1]!;
    B[2]![z] = B[4]![y] = B[5]![x] = d[2]!;
  });
  return B;
}

const LAME = (STIFFNESS * POISSON) / ((1 + POISSON) * (1 - 2 * POISSON));
const SHEAR = STIFFNESS / (2 * (1 + POISSON));

const stressOf = (e: number[]) => {
  const swell = LAME * (e[0]! + e[1]! + e[2]!);
  return [swell + 2 * SHEAR * e[0]!, swell + 2 * SHEAR * e[1]!, swell + 2 * SHEAR * e[2]!, SHEAR * e[3]!, SHEAR * e[4]!, SHEAR * e[5]!];
};

function cubeStiffness(size: number): Float64Array {
  const K = new Float64Array(24 * 24);
  const g = 1 / Math.sqrt(3);
  for (const c of CORNERS) {
    const B = strainRows(c.map((v) => (v ? g : -g)) as Vec, size);
    for (let j = 0; j < 24; j++) {
      const s = stressOf(B.map((row) => row[j]!));
      for (let i = 0; i < 24; i++) K[i * 24 + j]! += (B.reduce((sum, row, r) => sum + row[i]! * s[r]!, 0) * size ** 3) / 8;
    }
  }
  return K;
}

/** Points spread over the surface of what touches the part, looked up by cell. */
function surface(meshes: Mesh[], step: number, near: { min: Vec; max: Vec }) {
  const cells = new Map<string, Vec[]>();
  const cell = (v: number) => Math.floor(v / step);
  for (const m of meshes) {
    for (let f = 0; f < m.faces.length; f += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((x) => m.points[m.faces[f + k]! * 3 + x]!) as Vec) as [Vec, Vec, Vec];
      if ([0, 1, 2].some((k) => Math.max(a[k]!, b[k]!, c[k]!) < near.min[k]! - 2 * step || Math.min(a[k]!, b[k]!, c[k]!) > near.max[k]! + 2 * step)) continue;
      const long = Math.max(...[[a, b], [b, c], [c, a]].map(([p, q]) => Math.hypot(p![0] - q![0], p![1] - q![1], p![2] - q![2])));
      const cuts = Math.min(400, Math.max(1, Math.ceil(long / (step / 2))));
      for (let i = 0; i <= cuts; i++) {
        for (let j = 0; j <= cuts - i; j++) {
          const p = [0, 1, 2].map((k) => a[k]! + ((b[k]! - a[k]!) * i + (c[k]! - a[k]!) * j) / cuts) as Vec;
          if (p.some((v, k) => v < near.min[k]! - 2 * step || v > near.max[k]! + 2 * step)) continue;
          const key = p.map(cell).join();
          const list = cells.get(key);
          if (!list) cells.set(key, [p]);
          else if (list.length < 12) list.push(p);
        }
      }
    }
  }
  return (p: Vec) => {
    let best = Infinity;
    const [x, y, z] = p.map(cell) as Vec;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) for (const q of cells.get(`${x + i},${y + j},${z + k}`) ?? []) best = Math.min(best, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]));
    return best;
  };
}

/** Undefined when what holds the part, or what weighs on it, does not touch it. */
export function strength(part: Mesh, holds: Mesh[], loads: Mesh[]): Strength | undefined {
  const volume = Math.abs(meshVolume(part));
  if (!volume || !holds.length || !loads.length) return undefined;
  const size = Math.max(0.6, Math.cbrt(volume / MAX_CUBES));
  const g = voxels(part, size);
  const [nx, ny, nz] = g.n;
  const node = (i: number, j: number, k: number) => (i * (ny + 1) + j) * (nz + 1) + k;
  const ids = new Int32Array((nx + 1) * (ny + 1) * (nz + 1)).fill(-1);
  const at: Vec[] = [];
  const cubes: Int32Array[] = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) {
    if (!g.solid[(i * ny + j) * nz + k]) continue;
    cubes.push(Int32Array.from(CORNERS, ([a, b, c]) => {
      const n = node(i + a, j + b, k + c);
      if (ids[n]! < 0) {
        ids[n] = at.length;
        at.push([g.origin[0] + (i + a) * size, g.origin[1] + (j + b) * size, g.origin[2] + (k + c) * size]);
      }
      return ids[n]!;
    }));
  }
  if (!cubes.length) return undefined;
  const near = box([part]);
  const touching = (meshes: Mesh[]) => {
    const distance = surface(meshes, 2 * size, near);
    const all = at.map(distance);
    const closest = all.reduce((a, b) => Math.min(a, b), Infinity);
    return closest > 3 ? [] : all.flatMap((d, i) => (d < closest + 0.8 * size ? [i] : []));
  };
  const held = touching(holds);
  const loaded = touching(loads);
  if (held.length < 3 || !loaded.length) return undefined;

  const free = new Uint8Array(at.length * 3).fill(1);
  for (const n of held) free.fill(0, n * 3, n * 3 + 3);
  const push = new Float64Array(at.length * 3);
  const carried = loaded.filter((n) => free[n * 3]);
  if (!carried.length) return undefined;
  for (const n of carried) push[n * 3 + 2] = -KGF / carried.length;
  const u = solve(Int32Array.from(cubes.flatMap((c) => [...c])), cubeStiffness(size), free, push);
  if (!u) return undefined;

  // Read at each corner: at the middle of a cube, the skin that works hardest would be missed.
  const rows = CORNERS.map((c) => strainRows(c.map((v) => v * 2 - 1) as Vec, size));
  const sums = new Float64Array(at.length);
  const counts = new Uint8Array(at.length);
  for (const c of cubes) {
    c.forEach((n, corner) => {
      const e = rows[corner]!.map((row) => row.reduce((s, v, i) => s + v * u[c[(i / 3) | 0]! * 3 + (i % 3)]!, 0));
      const [x, y, z, a, b, d] = stressOf(e) as [number, number, number, number, number, number];
      sums[n]! += Math.sqrt(((x - y) ** 2 + (y - z) ** 2 + (z - x) ** 2) / 2 + 3 * (a * a + b * b + d * d));
      counts[n]!++;
    });
  }
  const stress = sums.map((s, i) => s / counts[i]!);
  // The very corner of a cube says too much: the hardest place is taken a little below the top.
  const ranked = [...stress].sort((a, b) => a - b);
  const most = ranked[Math.floor(ranked.length * 0.995)]!;
  const hardest = stress.reduce((best, s, i) => (Math.abs(s - most) < Math.abs(stress[best]! - most) ? i : best), 0);

  const points = part.points.length / 3;
  const moves = new Float32Array(points * 3);
  const strain = new Float32Array(points);
  let bend = 0;
  for (let p = 0; p < points; p++) {
    const xyz = [0, 1, 2].map((k) => part.points[p * 3 + k]!) as Vec;
    const c = xyz.map((v, k) => (v - g.origin[k]!) / size);
    let weight = 0;
    const out = [0, 0, 0, 0];
    for (let i = -1; i <= 2; i++) for (let j = -1; j <= 2; j++) for (let k = -1; k <= 2; k++) {
      const [a, b, d] = [Math.floor(c[0]!) + i, Math.floor(c[1]!) + j, Math.floor(c[2]!) + k];
      if (a < 0 || b < 0 || d < 0 || a > nx || b > ny || d > nz) continue;
      const n = ids[node(a, b, d)]!;
      if (n < 0) continue;
      const w = 1 / (0.02 + (c[0]! - a) ** 2 + (c[1]! - b) ** 2 + (c[2]! - d) ** 2) ** 2;
      weight += w;
      for (let x = 0; x < 3; x++) out[x]! += w * u[n * 3 + x]!;
      out[3]! += w * stress[n]!;
    }
    if (!weight) continue;
    for (let x = 0; x < 3; x++) moves[p * 3 + x] = out[x]! / weight;
    strain[p] = Math.min(1, out[3]! / weight / most);
    bend = Math.max(bend, Math.hypot(out[0]!, out[1]!, out[2]!) / weight);
  }
  return { bend, breaks: BREAKS / most, at: at[hardest]!, moves, strain };
}

function meshVolume(m: Mesh): number {
  let v = 0;
  const P = m.points;
  for (let f = 0; f < m.faces.length; f += 3) {
    const [a, b, c] = [m.faces[f]! * 3, m.faces[f + 1]! * 3, m.faces[f + 2]! * 3];
    v += P[a]! * (P[b + 1]! * P[c + 2]! - P[b + 2]! * P[c + 1]!) - P[a + 1]! * (P[b]! * P[c + 2]! - P[b + 2]! * P[c]!) + P[a + 2]! * (P[b]! * P[c + 1]! - P[b + 1]! * P[c]!);
  }
  return v / 6;
}

/** Conjugate gradient, without ever writing the whole matrix. Undefined when it does not settle: something floats. */
function solve(cubes: Int32Array, K: Float64Array, free: Uint8Array, b: Float64Array): Float64Array | undefined {
  const n = b.length;
  const diagonal = new Float64Array(n);
  for (let c = 0; c < cubes.length; c++) for (let k = 0; k < 3; k++) diagonal[cubes[c]! * 3 + k]! += K[((c % 8) * 3 + k) * 25]!;
  const x = new Float64Array(n);
  const r = b.map((v, i) => (free[i] ? v : 0));
  const z = r.map((v, i) => v / diagonal[i]!);
  const p = z.slice();
  const q = new Float64Array(n);
  const local = new Float64Array(24);
  const sum = (a: Float64Array, c: Float64Array) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += a[i]! * c[i]!;
    return s;
  };
  let rz = sum(r, z);
  const goal = 1e-4 * Math.sqrt(sum(r, r));
  for (let turn = 0; turn < 6000; turn++) {
    q.fill(0);
    for (let c = 0; c < cubes.length; c += 8) {
      for (let i = 0; i < 8; i++) {
        const from = cubes[c + i]! * 3;
        local[i * 3] = p[from]!;
        local[i * 3 + 1] = p[from + 1]!;
        local[i * 3 + 2] = p[from + 2]!;
      }
      for (let i = 0, at = 0; i < 24; i++) {
        let s = 0;
        for (let j = 0; j < 24; j += 4, at += 4) s += K[at]! * local[j]! + K[at + 1]! * local[j + 1]! + K[at + 2]! * local[j + 2]! + K[at + 3]! * local[j + 3]!;
        q[cubes[c + ((i / 3) | 0)]! * 3 + (i % 3)]! += s;
      }
    }
    for (let i = 0; i < n; i++) if (!free[i]) q[i] = 0;
    const step = rz / sum(p, q);
    if (!Number.isFinite(step)) return undefined;
    for (let i = 0; i < n; i++) {
      x[i]! += step * p[i]!;
      r[i]! -= step * q[i]!;
    }
    if (Math.sqrt(sum(r, r)) < goal) return x;
    for (let i = 0; i < n; i++) z[i] = r[i]! / diagonal[i]!;
    const now = sum(r, z);
    const keep = now / rz;
    rz = now;
    for (let i = 0; i < n; i++) p[i] = z[i]! + keep * p[i]!;
  }
  return undefined;
}
