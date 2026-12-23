import * as THREE from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import type { PageReference } from "../data";
import { canvas, geometry } from "./shapes";
import { lit, type Layers } from "./studio";

/** Real matters, and the real things a part is made for. */

export interface Wood {
  color: THREE.Texture;
  /** Red and green: the way the surface leans. Blue: how rough it is. */
  relief: THREE.Texture;
  /** Millimetres of real wood the picture shows. */
  size: number;
  /** The grain runs along the picture's width. */
  across: boolean;
}

/** PLA as it comes off the plate. */
export function pla(color: string, layers: Layers): THREE.MeshStandardMaterial {
  const c = new THREE.Color(color);
  const { h, s, l } = c.getHSL({ h: 0, s: 0, l: 0 });
  // No plastic is as black, or as bright, as a screen.
  c.setHSL(h, s * 0.94, Math.min(0.9, Math.max(0.035, l)));
  return lit(new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 }), layers);
}

export function wood({ color, relief }: Wood): THREE.MeshStandardMaterial {
  const m = lit(new THREE.MeshStandardMaterial({ map: color, roughness: 1, normalMap: relief, roughnessMap: relief, normalScale: new THREE.Vector2(0.7, 0.7) }));
  const studio = m.onBeforeCompile;
  m.onBeforeCompile = (shader, r) => {
    studio.call(m, shader, r);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(texture2D(roughnessMap, vRoughnessMapUv).b * 1.05, .3, 1.);")
      .replace("#include <normal_fragment_maps>", `vec3 lean = texture2D(normalMap, vNormalMapUv).xyz * 2. - 1.;
        lean.xy *= normalScale;
        lean.z = sqrt(max(.05, 1. - dot(lean.xy, lean.xy)));
        normal = normalize(tbn * lean);`);
  };
  m.customProgramCacheKey = () => "nuo-wood";
  return m;
}

/** The grain runs along the longest side; the edges carry it on. */
export function grain(g: THREE.BufferGeometry, { size, across }: Wood) {
  g.computeBoundingBox();
  const s = g.boundingBox!.getSize(new THREE.Vector3());
  const long = s.x >= s.y && s.x >= s.z ? 0 : s.y >= s.z ? 1 : 2;
  const [p, n] = [g.getAttribute("position"), g.getAttribute("normal")];
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const side = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
    const [a, b] = [0, 1, 2].filter((k) => k !== long) as [number, number];
    // At the ends, the grain stands up.
    const along = p.getComponent(i, long) + (side[long]! > 0.7 ? p.getComponent(i, a) : 0);
    const over = p.getComponent(i, side[a]! > side[b]! ? b : a) + (side[a]! > side[b]! ? 97 : 0);
    uv.set(across ? [along / size, over / size] : [over / size, along / size], i * 2);
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

/** A skin over rings of points, each closed on itself. */
function loft(rings: THREE.Vector3[][], caps = true): THREE.BufferGeometry {
  const n = rings[0]!.length;
  const at = rings.flat().flatMap((p) => p.toArray());
  const faces: number[] = [];
  for (let r = 0; r + 1 < rings.length; r++) {
    for (let k = 0; k < n; k++) {
      const [a, b] = [r * n + k, r * n + ((k + 1) % n)];
      faces.push(a, b, a + n, b, b + n, a + n);
    }
  }
  if (caps) {
    for (const [r, flip] of [[0, true], [rings.length - 1, false]] as const) {
      const c = rings[r]!.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(n);
      const middle = at.push(...c.toArray()) / 3 - 1;
      for (let k = 0; k < n; k++) {
        const [a, b] = [r * n + k, r * n + ((k + 1) % n)];
        faces.push(...(flip ? [middle, b, a] : [middle, a, b]));
      }
    }
  }
  const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}

/** An oval between a circle and a rounded box. */
const oval = (turn: number, a: number, b: number, power: number): [number, number] => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return [Math.sign(c) * Math.abs(c) ** (2 / power) * a, Math.sign(s) * Math.abs(s) ** (2 / power) * b];
};

const shaded = <T extends THREE.Object3D>(o: T): T => {
  o.traverse((x) => {
    if (x instanceof THREE.Mesh) x.castShadow = x.receiveShadow = true;
  });
  return o;
};

/** What the part is made for, drawn as the real thing. */
export function realThing(r: PageReference, woods: Wood, wallpaper: CanvasImageSource, solid: { geometry: THREE.BufferGeometry; points: Float32Array }): THREE.Group {
  const node = new THREE.Group();
  const size = new THREE.Box3().setFromArray(solid.points).getSize(new THREE.Vector3());
  // Thin from front to back: a wall, painted.
  const wall = r.fixed && !r.look && size.y < size.x && size.y < size.z;
  const look = r.look ?? (r.fixed && !wall ? "wood" : undefined);
  if (look === "phone") {
    const slab = device(solid.geometry, wallpaper);
    if (slab) return shaded(node.add(slab));
  }
  if (look === "headphones") return shaded(node.add(headphones(solid.points)));
  let material: THREE.Material;
  if (look === "wood") {
    grain(solid.geometry, woods);
    material = wood(woods);
  } else if (look === "metal") material = lit(new THREE.MeshStandardMaterial({ color: 0xc9cacc, metalness: 1, roughness: 0.34 }));
  else if (look === "fabric") material = lit(new THREE.MeshStandardMaterial({ color: 0x3a3b3f, roughness: 0.92 }));
  else if (look === "glass") material = lit(new THREE.MeshPhysicalMaterial({ color: 0xe8f0f0, roughness: 0.03, clearcoat: 1, transparent: true, opacity: 0.28 }));
  else if (look === "phone") material = lit(new THREE.MeshStandardMaterial({ color: 0x8d8a86, metalness: 1, roughness: 0.32 }));
  else if (wall) material = lit(new THREE.MeshStandardMaterial({ color: 0xd9d5cd, roughness: 0.95 }));
  else material = lit(new THREE.MeshStandardMaterial({ color: 0xb9b7b2, roughness: 0.5 }));
  return shaded(node.add(new THREE.Mesh(solid.geometry, material)));
}

// MARK: Phones and tablets

const plate = (w: number, h: number, r: number) => {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  for (const [x, y, from] of [[1, -1, -0.5], [1, 1, 0], [-1, 1, 0.5], [-1, -1, 1]] as const) s.absarc(x * (w / 2 - r), y * (h / 2 - r), r, from * Math.PI, (from + 0.5) * Math.PI, false);
  return s;
};

const slab = (w: number, h: number, d: number, r: number, bevel: number) => {
  const g = new THREE.ExtrudeGeometry(plate(w - 2 * bevel, h - 2 * bevel, Math.max(0.2, r - bevel)), { depth: d - 2 * bevel, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 6, curveSegments: 20 });
  g.translate(0, 0, bevel - d / 2);
  return toCreasedNormals(g, 0.6);
};

/** A phone, or a tablet when it is wide, as large as the volume that stands for it. */
function device(g: THREE.BufferGeometry, wallpaper: CanvasImageSource): THREE.Group | undefined {
  const frame = screenSide(g);
  if (!frame) return undefined;
  const { w, h, d } = frame;
  const short = Math.min(w, h);
  const tablet = short > 100;
  const radius = tablet ? 9 : short * 0.15;
  const node = new THREE.Group();
  node.matrixAutoUpdate = false;
  node.matrix.copy(frame.matrix);
  const body = lit(new THREE.MeshStandardMaterial({ color: tablet ? 0xa9abb0 : 0x7d7a75, metalness: 1, roughness: 0.34 }));
  const add = (geometry: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, m);
    mesh.position.set(x, y, z);
    node.add(mesh);
    return mesh;
  };
  add(slab(w, h, d, radius, Math.min(1.5, d * 0.24)), body);
  const black = () => lit(new THREE.MeshPhysicalMaterial({ color: 0x050506, roughness: 0.6, clearcoat: 1, clearcoatRoughness: 0.02 }));
  const rim = 0.9;
  add(slab(w - 2 * rim, h - 2 * rim, 0.7, radius - rim, 0.32), black(), 0, 0, d / 2);
  const edge = rim + (tablet ? 8 : 1.9);
  const [sw, sh] = [w - 2 * edge, h - 2 * edge];
  const shape = new THREE.ShapeGeometry(plate(sw, sh, tablet ? 4 : Math.max(2, radius - edge * 0.8)), 16);
  const uv = shape.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / sw + 0.5, uv.getY(i) / sh + 0.5);
  const picture = home(sw / sh, wallpaper, tablet);
  const screen = lit(new THREE.MeshPhysicalMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: picture, emissiveIntensity: 1.15, roughness: 0.6, clearcoat: 1, clearcoatRoughness: 0.02 }));
  add(shape, screen, 0, 0, d / 2 + 0.5).castShadow = false;
  // Its buttons, and the cameras at the back.
  const button = (x: number, y: number, long: number) => add(slab(0.9, long, 2.6, 0.4, 0.15).rotateY(Math.PI / 2).rotateY(-Math.PI / 2), body, x, y, 0);
  if (w < h) {
    button(w / 2 + 0.2, h * 0.16, tablet ? 10 : 17);
    if (!tablet) for (const [y, l] of [[0.27, 6], [0.19, 10], [0.1, 10]] as const) button(-w / 2 - 0.2, h * y, l);
  }
  const lens = (x: number, y: number, size: number, from: number) => {
    const ring = add(new THREE.CylinderGeometry(size, size, 1.6, 48).rotateX(Math.PI / 2), body, x, y, from - 0.6);
    ring.castShadow = false;
    add(new THREE.CylinderGeometry(size * 0.84, size * 0.84, 1.7, 48).rotateX(Math.PI / 2), black(), x, y, from - 0.65);
  };
  if (tablet) lens(w / 2 - 14, h / 2 - 14, 6, -d / 2);
  else {
    const bump = w * 0.52;
    add(slab(bump, bump, 1.6, w * 0.13, 0.7), body, w / 2 - bump / 2 - 3.4, h / 2 - bump / 2 - 3.4, -d / 2);
    for (const [x, y] of [[0.27, 0.27], [0.27, 0.73], [0.73, 0.5]] as const) lens(w / 2 - 3.4 - bump * x, h / 2 - 3.4 - bump * y, bump * 0.18, -d / 2 - 0.8);
  }
  return node;
}

/** The widest flat side that looks up, or to the front, and the box behind it. */
function screenSide(g: THREE.BufferGeometry): { matrix: THREE.Matrix4; w: number; h: number; d: number } | undefined {
  const p = g.getAttribute("position");
  const sides = new Map<string, { normal: THREE.Vector3; area: number }>();
  for (let i = 0; i < p.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, i + k)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
    const n = b.sub(a).cross(c.sub(a));
    const area = n.length() / 2;
    n.normalize();
    const key = n.toArray().map((v) => Math.round(v * 20)).join();
    const side = sides.get(key) ?? { normal: n, area: 0 };
    side.area += area;
    sides.set(key, side);
  }
  const facing = (n: THREE.Vector3) => n.z * 1.5 - n.y;
  const n = [...sides.values()].sort((a, b) => b.area - a.area).slice(0, 2).sort((a, b) => facing(b.normal) - facing(a.normal))[0]?.normal;
  if (!n) return undefined;
  let up = new THREE.Vector3(0, 0, 1).addScaledVector(n, -n.z);
  if (up.length() < 0.2) up = new THREE.Vector3(0, 1, 0).addScaledVector(n, -n.y);
  up.normalize();
  const right = up.clone().cross(n);
  const v = new THREE.Vector3();
  const ends = [right, up, n].map((axis) => {
    let [low, high] = [Infinity, -Infinity];
    for (let i = 0; i < p.count; i++) {
      const s = v.fromBufferAttribute(p, i).dot(axis);
      low = Math.min(low, s), high = Math.max(high, s);
    }
    return [low, high] as const;
  });
  const [w, h, d] = ends.map(([a, b]) => b - a) as [number, number, number];
  if (w < 25 || h < 25) return undefined;
  const middle = new THREE.Vector3();
  [right, up, n].forEach((axis, k) => middle.addScaledVector(axis, (ends[k]![0] + ends[k]![1]) / 2));
  return { matrix: new THREE.Matrix4().makeBasis(right, up, n).setPosition(middle), w, h, d };
}

function home(ratio: number, wallpaper: CanvasImageSource, tablet: boolean): THREE.CanvasTexture {
  const [W, H] = ratio < 1 ? [Math.round(1400 * ratio), 1400] : [1400, Math.round(1400 / ratio)];
  const unit = Math.min(W, H);
  return canvas(W, H, (g) => {
    const [w, h] = [(wallpaper as HTMLImageElement).naturalWidth, (wallpaper as HTMLImageElement).naturalHeight];
    const s = Math.max(W / w, H / h);
    // The mountains at the bottom stay in sight.
    g.drawImage(wallpaper, (W - w * s) / 2, (H - h * s) * 0.92, w * s, h * s);
    g.fillStyle = "rgba(255,255,255,.96)";
    g.textAlign = "center";
    const [clock, day] = tablet ? [0.15, 0.036] : [0.25, 0.056];
    const top = tablet ? H * 0.2 : H * 0.205;
    g.font = `600 ${unit * day}px -apple-system, system-ui, sans-serif`;
    g.fillText(new Date(2026, 8, 9).toLocaleDateString(document.documentElement.lang, { weekday: "long", day: "numeric", month: "long" }), W / 2, top - unit * clock * 0.86);
    g.font = `500 ${unit * clock}px -apple-system, system-ui, sans-serif`;
    g.fillText("9:41", W / 2, top);
    if (tablet) return;
    g.fillStyle = "#000";
    g.beginPath();
    g.roundRect(W / 2 - unit * 0.15, H * 0.014, unit * 0.3, unit * 0.088, unit * 0.044);
    g.fill();
  });
}

// MARK: Headphones

/** Over-ear headphones hanging by their band, as large as the volume that stands for them. */
function headphones(points: Float32Array): THREE.Group {
  const box = new THREE.Box3().setFromArray(points);
  const size = box.getSize(new THREE.Vector3());
  const node = new THREE.Group();
  const middle = box.getCenter(new THREE.Vector3());
  node.position.set(middle.x, middle.y, box.max.z);
  // Drawn with the ears left and right along X.
  const turned = size.y > size.x;
  if (turned) node.rotation.z = Math.PI / 2;
  const [W, D, H] = [Math.max(size.x, size.y), Math.min(size.x, size.y), size.z];
  // How thick the band is where it rests, and how deep.
  let [inner, near, far] = [-Infinity, Infinity, -Infinity];
  for (let i = 0; i < points.length; i += 3) {
    const [x, y, z] = [points[i]!, points[i + 1]!, points[i + 2]!];
    const [u, v] = turned ? [y - middle.y, x - middle.x] : [x - middle.x, y - middle.y];
    if (z > box.max.z - 1.5) near = Math.min(near, v), far = Math.max(far, v);
    if (Math.abs(u) < W * 0.12 && z < box.max.z - 3) inner = Math.max(inner, z);
  }
  const thick = Math.min(24, Math.max(6, inner > -Infinity ? box.max.z - inner : 16));
  const deep = Math.max(14, far - near);
  const over = (near + far) / 2;

  const leather = lit(new THREE.MeshStandardMaterial({ color: 0x2a2523, roughness: 0.55 }));
  const shell = lit(new THREE.MeshStandardMaterial({ color: 0xc9c4bb, metalness: 1, roughness: 0.38 }));
  const steel = lit(new THREE.MeshStandardMaterial({ color: 0xd8d8d8, metalness: 1, roughness: 0.2 }));
  const cloth = lit(new THREE.MeshStandardMaterial({ color: 0x1c1c1e, roughness: 0.95 }));
  const N = 40;
  const R = W / 2 - 13;
  /** The band goes round, `at` 0 at the top, ±1 where it meets the ears. */
  const path = (at: number, r = R) => {
    const a = at * Math.PI * 0.5;
    return { p: new THREE.Vector3(Math.sin(a) * r, over, -thick / 2 - R + Math.cos(a) * (R + 0) * (r / R)), out: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)) };
  };
  const strip = (from: number, to: number, half: (s: number) => [number, number], power: number, count = 60) =>
    loft(Array.from({ length: count + 1 }, (_, i) => {
      const s = i / count;
      const { p, out } = path(from + (to - from) * s);
      const [a, b] = half(s);
      return Array.from({ length: N }, (_, k) => {
        const [y, o] = oval((k / N) * 2 * Math.PI, a, b, power);
        return p.clone().addScaledVector(out, o).add(new THREE.Vector3(0, y, 0));
      });
    }));
  // Padded over the head, rounded where it ends.
  const end = (s: number) => Math.sqrt(1 - Math.min(1, Math.abs(2 * s - 1) ** 14));
  node.add(new THREE.Mesh(strip(-0.62, 0.62, (s) => [(deep / 2) * (0.35 + 0.65 * end(s)) * (1 - 0.18 * (2 * s - 1) ** 2), (thick / 2) * Math.max(0.12, end(s))], 2.8, 120), leather));
  for (const side of [-1, 1]) node.add(new THREE.Mesh(strip(side * 0.58, side * 0.99, () => [5.5, 1.9], 3.2), steel));

  const cupH = Math.min(100, H * 0.5);
  const cupD = Math.min(D, cupH * 0.84);
  const centre = -H + cupH / 2;
  const low = path(1).p.z;
  for (const side of [-1, 1]) {
    const cup = new THREE.Group();
    const ring = (x: number, k: number, power = 2.5) => Array.from({ length: 72 }, (_, i) => {
      const [y, z] = oval((side * i * 2 * Math.PI) / 72, (cupD / 2) * k, (cupH / 2) * k, power);
      return new THREE.Vector3(side * x, y, z);
    });
    const round = (x: number, wide: number, k: number, tight: number, steps = 14) => Array.from({ length: steps + 1 }, (_, i) => {
      const a = (i / steps) * Math.PI * 0.5;
      return ring(x + Math.sin(a) * wide, k - (1 - Math.cos(a)) * tight);
    });
    // The shell, domed, its edge softly turned.
    cup.add(new THREE.Mesh(loft([ring(-9, 0.93), ring(-9, 0.965), ...round(-6, 15, 0.97, 0.3), ring(9.6, 0.45), ring(10, 0.2)]), shell));
    // The cushion, hollow where the ear goes.
    const pad = Array.from({ length: 29 }, (_, i) => {
      const a = (i / 28) * 2 * Math.PI;
      return ring(-19.5 + Math.cos(a) * 10.5, 0.8 + Math.sin(a) * 0.2);
    });
    cup.add(new THREE.Mesh(loft(pad.reverse(), false), leather));
    cup.add(new THREE.Mesh(loft([ring(-14, 0.05), ring(-14, 0.7)]), cloth));
    cup.position.set(side * (W / 2 - 11), 0, centre);
    // Hinged on the arm, leaning in a little.
    cup.rotation.y = side * 0.06;
    node.add(cup);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(4.2, Math.max(1, low - centre - cupH * 0.28), 8, 24).rotateX(Math.PI / 2), steel);
    arm.position.set(side * (R + 0), over, (low + centre + cupH * 0.28) / 2);
    node.add(arm);
  }
  return node;
}
