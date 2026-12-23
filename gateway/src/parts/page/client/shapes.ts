import * as THREE from "three";
import type { PackedMesh } from "../data";

const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const floats = (s: string) => new Float32Array(bytes(s).buffer);
export const shares = bytes;

export const dark = matchMedia("(prefers-color-scheme: dark)").matches;

const CREASE = Math.cos((32 * Math.PI) / 180);

/** Shaded smooth where the surface is, sharp at its edges. `of` keeps the point of the mesh each corner comes from. */
export function geometry(m: PackedMesh): { geometry: THREE.BufferGeometry; of: Uint32Array; points: Float32Array } {
  const points = floats(m.points);
  const faces = new Uint32Array(bytes(m.faces).buffer);
  const count = faces.length / 3;
  const normals = new Float32Array(count * 3);
  const units = new Float32Array(count * 3);
  const [a, b, c, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const uses = new Uint32Array(points.length / 3 + 1);
  for (let f = 0; f < count; f++) {
    a.fromArray(points, faces[f * 3]! * 3);
    b.fromArray(points, faces[f * 3 + 1]! * 3).sub(a);
    c.fromArray(points, faces[f * 3 + 2]! * 3).sub(a);
    n.crossVectors(b, c).toArray(normals, f * 3);
    n.normalize().toArray(units, f * 3);
    for (let k = 0; k < 3; k++) uses[faces[f * 3 + k]! + 1]!++;
  }
  for (let i = 1; i < uses.length; i++) uses[i]! += uses[i - 1]!;
  const next = uses.slice();
  const around = new Uint32Array(faces.length);
  faces.forEach((p, i) => (around[next[p]!++] = (i / 3) | 0));
  const position = new Float32Array(faces.length * 3);
  const normal = new Float32Array(faces.length * 3);
  faces.forEach((p, i) => {
    const f = (i / 3) | 0;
    n.set(0, 0, 0);
    for (let u = uses[p]!; u < uses[p + 1]!; u++) {
      const g = around[u]!;
      if (units[f * 3]! * units[g * 3]! + units[f * 3 + 1]! * units[g * 3 + 1]! + units[f * 3 + 2]! * units[g * 3 + 2]! > CREASE) n.x += normals[g * 3]!, n.y += normals[g * 3 + 1]!, n.z += normals[g * 3 + 2]!;
    }
    n.normalize().toArray(normal, i * 3);
    position.set(points.subarray(p * 3, p * 3 + 3), i * 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(position, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  return { geometry: g, of: faces, points };
}

/** Fine lines, like the layers of a print. */
export function plastic(color: string): THREE.MeshStandardMaterial {
  const c = new THREE.Color(color);
  // A black part would be a hole on a dark page.
  const { h, s, l } = c.getHSL({ h: 0, s: 0, l: 0 });
  if (l < 0.12) c.setHSL(h, s, 0.12);
  return new THREE.MeshStandardMaterial({ color: c, roughness: 0.52, metalness: 0 });
}

export function canvas(width: number, height: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  draw(c.getContext("2d")!);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
