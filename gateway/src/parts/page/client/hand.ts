import * as THREE from "three";

/** A hand with its index finger out: the tip is at the origin, the finger points toward +X, the arm goes back and up. */
export function hand(): THREE.Mesh {
  const mesh = new THREE.Mesh(surface(distance, [-470, -62, -62], [9, 58, 225], 4.4), new THREE.MeshStandardMaterial({ color: 0xe3a583, roughness: 0.62 }));
  mesh.castShadow = true;
  return mesh;
}

type Vec = [number, number, number];

/** From one point to another, as thick as said at each end, then how softly it joins the rest. */
const BONES: [Vec, Vec, number, number, number][] = [
  // Wrist and palm, as three bones side by side.
  [[-430, 0, 178], [-150, 0, 40], 33, 23, 0],
  [[-150, -16, 36], [-84, -20, 12], 17, 14, 16],
  [[-150, 4, 38], [-82, 2, 14], 17, 14, 16],
  [[-150, 22, 34], [-88, 24, 8], 16, 13, 16],
  // Index, out.
  [[-82, -21, 12], [-42, -8, 9], 10.5, 9, 10],
  [[-42, -8, 9], [-8.5, 0, 0], 9, 7.6, 5],
  // The three others, folded.
  [[-82, 2, 14], [-50, 4, 2], 10.5, 9.5, 6],
  [[-50, 4, 2], [-66, 4, -23], 9.5, 8.5, 4],
  [[-84, 18, 11], [-55, 21, -2], 10, 9, 6],
  [[-55, 21, -2], [-72, 20, -24], 9, 8, 4],
  [[-90, 32, 5], [-66, 36, -6], 9, 8, 6],
  [[-66, 36, -6], [-81, 34, -24], 8, 7, 4],
  // Thumb.
  [[-140, -30, 22], [-104, -44, -2], 13, 11, 14],
  [[-104, -44, -2], [-72, -32, -14], 10.5, 8.5, 5],
];

function distance(x: number, y: number, z: number): number {
  let d = Infinity;
  for (const [a, b, r0, r1, soft] of BONES) {
    const [bx, by, bz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [px, py, pz] = [x - a[0], y - a[1], z - a[2]];
    const t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
    const one = Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (r0 + (r1 - r0) * t);
    const k = Math.max(soft, 0.01);
    const h = Math.max(k - Math.abs(d - one), 0) / k;
    d = d === Infinity ? one : Math.min(d, one) - (h * h * k) / 4;
  }
  return d;
}

/** Surface nets: one point per cube the surface goes through, one square per side it crosses. */
function surface(f: (x: number, y: number, z: number) => number, min: Vec, max: Vec, size: number): THREE.BufferGeometry {
  const n = min.map((v, k) => Math.ceil((max[k]! - v) / size) + 1) as Vec;
  const at = (i: number, j: number, k: number) => (i * n[1] + j) * n[2] + k;
  const value = new Float32Array(n[0] * n[1] * n[2]);
  for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) for (let k = 0; k < n[2]; k++) value[at(i, j, k)] = f(min[0] + i * size, min[1] + j * size, min[2] + k * size);
  const points: number[] = [];
  const of = new Int32Array(value.length).fill(-1);
  const corner = (c: number): Vec => [c & 1, (c >> 1) & 1, (c >> 2) & 1];
  for (let i = 0; i < n[0] - 1; i++) for (let j = 0; j < n[1] - 1; j++) for (let k = 0; k < n[2] - 1; k++) {
    const sum: Vec = [0, 0, 0];
    let crossings = 0;
    for (let c = 0; c < 8; c++) for (const bit of [1, 2, 4]) {
      if (c & bit) continue;
      const [p, q] = [corner(c), corner(c | bit)];
      const [u, v] = [value[at(i + p[0], j + p[1], k + p[2])]!, value[at(i + q[0], j + q[1], k + q[2])]!];
      if (u < 0 === v < 0) continue;
      const t = u / (u - v);
      for (const a of [0, 1, 2] as const) sum[a] += p[a] + (q[a] - p[a]) * t;
      crossings++;
    }
    if (!crossings) continue;
    of[at(i, j, k)] = points.length / 3;
    [i, j, k].forEach((v, a) => points.push(min[a]! + (v + sum[a]! / crossings) * size));
  }
  const faces: number[] = [];
  for (let i = 1; i < n[0] - 1; i++) for (let j = 1; j < n[1] - 1; j++) for (let k = 1; k < n[2] - 1; k++) {
    const here = value[at(i, j, k)]! < 0;
    for (const [there, ring] of [
      [at(i + 1, j, k), [[0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1]]],
      [at(i, j + 1, k), [[0, 0, 0], [0, 0, 1], [1, 0, 1], [1, 0, 0]]],
      [at(i, j, k + 1), [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]],
    ] as [number, Vec[]][]) {
      if (here === value[there]! < 0) continue;
      const [a, b, c, d] = ring.map(([x, y, z]) => of[at(i - x, j - y, k - z)]!) as [number, number, number, number];
      faces.push(...(here ? [a, b, c, a, c, d] : [a, c, b, a, d, c]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}
