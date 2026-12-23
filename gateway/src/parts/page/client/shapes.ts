import * as THREE from "three";
import type { Look, PackedMesh, PageReference } from "../data";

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

/** The same grain each time. */
export function random(seed: number) {
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}

let grain: THREE.CanvasTexture | undefined;
export function woodTexture(): THREE.CanvasTexture {
  if (grain) return grain;
  const r = random(7);
  grain = canvas(1024, 1024, (g) => {
    for (let plank = 0; plank < 4; plank++) {
      g.save();
      g.beginPath();
      g.rect(0, plank * 256, 1024, 256);
      g.clip();
      g.fillStyle = `hsl(${29 + r() * 3} ${44 + r() * 6}% ${60 + r() * 5}%)`;
      g.fillRect(0, plank * 256, 1024, 256);
      for (let i = 0; i < 90; i++) {
        const y = plank * 256 + r() * 256;
        g.strokeStyle = `hsla(26, 45%, ${32 + r() * 16}%, ${0.05 + r() * 0.13})`;
        g.lineWidth = 0.6 + r() * 2.4;
        g.beginPath();
        g.moveTo(-10, y);
        g.bezierCurveTo(300, y + (r() - 0.5) * 26, 700, y + (r() - 0.5) * 26, 1034, y + (r() - 0.5) * 10);
        g.stroke();
      }
      g.fillStyle = "rgba(70,40,15,.35)";
      g.fillRect(0, plank * 256, 1024, 2);
      g.restore();
    }
  });
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  return grain;
}

/** Lays the grain along X whatever the shape, from above and on the edges. */
function woodUV(g: THREE.BufferGeometry) {
  const p = g.getAttribute("position");
  const n = g.getAttribute("normal");
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) uv.set([p.getX(i) / 420, (Math.abs(n.getZ(i)) > 0.5 ? p.getY(i) : p.getZ(i)) / 420], i * 2);
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

const LOOKS: Record<Exclude<Look, "phone">, () => THREE.Material> = {
  wood: () => new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.6 }),
  metal: () => new THREE.MeshStandardMaterial({ color: 0xb9bec6, roughness: 0.3, metalness: 0.9 }),
  fabric: () => new THREE.MeshStandardMaterial({ color: 0x3b3f4a, roughness: 0.95 }),
  glass: () => new THREE.MeshPhysicalMaterial({ color: 0xdfeaf0, roughness: 0.05, transparent: true, opacity: 0.45 }),
};

/** What the part is made for, drawn as itself. */
export function referenceNode(r: PageReference): { node: THREE.Group; points: Float32Array } {
  const { geometry: g, points } = geometry(r.mesh);
  const node = new THREE.Group();
  const look = r.look ?? (r.fixed ? "wood" : undefined);
  let material: THREE.Material;
  if (look === "phone") material = new THREE.MeshStandardMaterial({ color: 0x30343c, roughness: 0.35, metalness: 0.55 });
  else if (look) material = LOOKS[look]();
  else material = new THREE.MeshStandardMaterial({ color: 0x4d6fa8, roughness: 0.6 });
  if (look === "wood") woodUV(g);
  const body = new THREE.Mesh(g, material);
  body.castShadow = body.receiveShadow = true;
  node.add(body);
  if (look === "phone") {
    const screen = phoneScreen(g);
    if (screen) node.add(screen);
  }
  return { node, points };
}

/** A lit screen over the widest flat side that looks up, or to the front. */
function phoneScreen(g: THREE.BufferGeometry): THREE.Mesh | undefined {
  const p = g.getAttribute("position");
  const sides = new Map<string, { normal: THREE.Vector3; area: number; corners: THREE.Vector3[] }>();
  for (let i = 0; i < p.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, i + k)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    const area = n.length() / 2;
    n.normalize();
    const key = n.toArray().map((v) => Math.round(v * 20)).join();
    const side = sides.get(key) ?? { normal: n, area: 0, corners: [] };
    side.area += area;
    side.corners.push(a, b, c);
    sides.set(key, side);
  }
  const flat = [...sides.values()].sort((a, b) => b.area - a.area).slice(0, 2);
  const facing = (n: THREE.Vector3) => n.z * 1.5 - n.y;
  const side = flat.sort((a, b) => facing(b.normal) - facing(a.normal))[0];
  if (!side) return undefined;
  const n = side.normal;
  // The long way up the screen, found from its corners.
  let up = new THREE.Vector3(0, 0, 1).addScaledVector(n, -n.z);
  if (up.length() < 0.2) up = new THREE.Vector3(0, 1, 0).addScaledVector(n, -n.y);
  up.normalize();
  const right = up.clone().cross(n);
  const along = (v: THREE.Vector3) => side.corners.map((c) => c.dot(v));
  const ends = (list: number[]) => [Math.min(...list), Math.max(...list)] as const;
  const [r0, r1] = ends(along(right));
  const [u0, u1] = ends(along(up));
  const [w, h] = [r1 - r0 - 4, u1 - u0 - 4];
  if (w < 20 || h < 20) return undefined;
  const radius = Math.min(w, h) * 0.13;
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + radius, -h / 2);
  for (const [x, y, from] of [[1, -1, -0.5], [1, 1, 0], [-1, 1, 0.5], [-1, -1, 1]] as const) s.absarc(x * (w / 2 - radius), y * (h / 2 - radius), radius, from * Math.PI, (from + 0.5) * Math.PI, false);
  const shape = new THREE.ShapeGeometry(s, 12);
  const uv = shape.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / w + 0.5, uv.getY(i) / h + 0.5);
  const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ map: wallpaper(w / h), toneMapped: false }));
  mesh.matrixAutoUpdate = false;
  const depth = ends(along(n))[1] + 0.25;
  const middle = right.clone().multiplyScalar((r0 + r1) / 2).addScaledVector(up, (u0 + u1) / 2).addScaledVector(n, depth);
  mesh.matrix.makeBasis(right, up, n).setPosition(middle);
  return mesh;
}

function wallpaper(ratio: number): THREE.CanvasTexture {
  const [H, W] = ratio < 1 ? [1024, Math.round(1024 * ratio)] : [Math.round(1024 / ratio), 1024];
  const unit = Math.min(W, H);
  return canvas(W, H, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#3b6fd4");
    sky.addColorStop(0.45, "#a9b8ea");
    sky.addColorStop(0.62, "#f6c9b0");
    sky.addColorStop(1, "#5a5f9e");
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    for (const [y, color] of [[0.56, "#8d8fc7"], [0.63, "#666cab"], [0.71, "#3f4580"]] as const) {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(0, H);
      for (let x = 0; x <= W; x += W / 24) g.lineTo(x, H * y + Math.sin(x / (W / 7) + y * 40) * H * 0.02 + Math.sin(x / (W / 17) + y * 90) * H * 0.008);
      g.lineTo(W, H);
      g.fill();
    }
    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.font = `600 ${unit * 0.23}px -apple-system, system-ui, sans-serif`;
    g.fillText("9:41", W / 2, H * 0.22);
    // A tablet has no island.
    if (ratio > 0.6) return;
    g.fillStyle = "#000";
    g.beginPath();
    g.roundRect(W / 2 - unit * 0.14, H * 0.02, unit * 0.28, unit * 0.075, unit * 0.04);
    g.fill();
  });
}
