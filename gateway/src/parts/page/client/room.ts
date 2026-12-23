import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { PackedProp, RoomAssets } from "../data";
import { floats, shares } from "./shapes";
import { grain, wood, type Wood } from "./matter";
import { lit, readLight, type RoomLight } from "./studio";

/** Where the user tries a part: photographs of a real room, its light, its wood, and a few scanned objects. */
export interface Room {
  background: THREE.Texture;
  light: RoomLight;
  wood: Wood;
  wallpaper: HTMLImageElement;
  props: Record<string, THREE.Object3D>;
  exposure: number;
}

const picture = async (src: string) => {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
};

async function texture(src: string, color: boolean): Promise<THREE.Texture> {
  const t = new THREE.Texture(await picture(src));
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

export async function readRoom(a: RoomAssets): Promise<Room> {
  const [background, light, color, relief, wallpaper, ...props] = await Promise.all([
    texture(a.background, true), picture(a.light), texture(a.wood, true), texture(a.relief, false), picture(a.wallpaper), ...Object.values(a.props).map(prop),
  ]);
  background.mapping = THREE.EquirectangularReflectionMapping;
  return { background, light: readLight(light), wood: { color, relief, size: a.woodSize, across: a.woodAcross }, wallpaper, exposure: a.exposure, props: Object.fromEntries(Object.keys(a.props).map((k, i) => [k, props[i]!])) };
}

async function prop(p: PackedProp): Promise<THREE.Object3D> {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(floats(p.points), 3));
  g.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(shares(p.normals).buffer), 3, true));
  g.setAttribute("uv", new THREE.BufferAttribute(floats(p.uvs), 2));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(shares(p.faces).buffer), 1));
  for (const [start, count, material] of p.groups) g.addGroup(start, count, material);
  const read = async (src: string | undefined, color: boolean) => {
    if (!src) return null;
    const t = await texture(src, color);
    t.flipY = false;
    return t;
  };
  const materials = await Promise.all(p.materials.map(async (m) => {
    const rough = await read(m.rough, false);
    return lit(new THREE.MeshStandardMaterial({
      map: await read(m.color, true), normalMap: await read(m.normal, false), roughnessMap: rough, metalnessMap: rough, metalness: rough ? 1 : 0, roughness: 1,
      side: m.two || m.cut ? THREE.DoubleSide : THREE.FrontSide, alphaTest: m.cut ? 0.5 : 0,
    }));
  }));
  const mesh = new THREE.Mesh(g, materials);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** A table top at `z`, and what stands on it, clear of `around`. */
export function table(room: Room, z: number, around: THREE.Box3, dressed = true): THREE.Group {
  const g = new THREE.Group();
  const [x, back] = [(around.min.x + around.max.x) / 2, around.max.y];
  const top = new RoundedBoxGeometry(1600, 800, 28, 3, 2.5);
  grain(top, room.wood);
  const mesh = new THREE.Mesh(top, wood(room.wood));
  mesh.position.set(x + 60, back - 60, z - 14);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  if (!dressed) return g;
  const put = (name: string, px: number, py: number, turn: number, lying?: number) => {
    const from = room.props[name];
    if (!from) return;
    const o = from.clone();
    o.rotation.set(lying ? Math.PI / 2 : 0, 0, turn, "ZYX");
    o.position.set(px, py, z + (lying ?? 0));
    g.add(o);
  };
  const { min, max } = around;
  put("plant", min.x - 130, back + 130, 0.6);
  put("notebook", max.x + 190, back + 40, 1.32);
  put("board", max.x + 210, back + 90, 0.25);
  put("lemon", max.x + 150, back + 125, 0.5, 70);
  put("lemon", max.x + 235, back + 60, 2.2, 70);
  return g;
}

/** A slab the part is fixed to is only drawn near the part: it goes on, away from it, as a real desk or wall would. */
export function goesOn(points: Float32Array, part: THREE.Box3): THREE.BufferGeometry | undefined {
  const box = new THREE.Box3().setFromArray(points);
  for (let i = 0; i < points.length; i += 3) {
    // Only a plain box can be made longer.
    for (let k = 0; k < 3; k++) {
      const v = points[i + k]!;
      if (Math.min(v - box.min.getComponent(k), box.max.getComponent(k) - v) > 0.5) return undefined;
    }
  }
  const s = box.getSize(new THREE.Vector3());
  const thin = [0, 1, 2].reduce((a, b) => (s.getComponent(b) < s.getComponent(a) ? b : a));
  for (let k = 0; k < 3; k++) {
    if (k === thin) continue;
    if (part.min.getComponent(k) > box.min.getComponent(k)) box.min.setComponent(k, Math.min(box.min.getComponent(k), part.min.getComponent(k) - 750));
    if (part.max.getComponent(k) < box.max.getComponent(k)) box.max.setComponent(k, Math.max(box.max.getComponent(k), part.max.getComponent(k) + 600));
  }
  box.getSize(s);
  const g = new RoundedBoxGeometry(s.x, s.y, s.z, 3, Math.min(2, s.getComponent(thin) * 0.1));
  return g.translate(...(box.getCenter(new THREE.Vector3()).toArray() as [number, number, number]));
}
