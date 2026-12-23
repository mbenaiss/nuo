import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { PageData } from "../data";
import { geometry, plastic, type referenceNode } from "./shapes";
import { number, t } from "./strings";

type Vec = [number, number, number];
type Placed = { name: string; node: THREE.Object3D; from: Vec };

export interface MakingStep {
  title: string;
  text: string;
  /** Seconds. */
  lasts: number;
  /** What to look at. */
  box: THREE.Box3;
  /** Draws it at a moment between 0 and 1. */
  at(share: number): void;
}

/** Printing each part layer by layer, then putting them together. */
export function making(scene: THREE.Scene, data: PageData, used: THREE.Box3, references: { reference: PageData["references"][number]; node: ReturnType<typeof referenceNode>["node"] }[]): MakingStep[] {
  const [bw, bd] = data.print.bed;
  const printer = new THREE.Group();
  const table = new THREE.Group();
  scene.add(printer, table);
  const steps: MakingStep[] = [];

  // MARK: The printer

  const frame = new THREE.MeshStandardMaterial({ color: 0xd9dade, roughness: 0.5 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x5a5d66, roughness: 0.35, metalness: 0.7 });
  const block = (w: number, d: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const b = new THREE.Mesh(new RoundedBoxGeometry(w, d, h, 4, Math.min(w, d, h) * 0.22), m);
    b.position.set(x, y, z);
    b.castShadow = b.receiveShadow = true;
    return b;
  };
  const tallest = Math.max(...data.parts.map((p) => p.print.size[2]));
  const height = Math.max(Math.min(bw, bd) * 0.95, tallest + 60);
  const plate = block(bw + 6, bd + 6, 3, new THREE.MeshStandardMaterial({ color: 0x8a7a4c, roughness: 0.6, metalness: 0.45 }), 0, 0, -1.6);
  printer.add(plate, block(bw * 0.7, bd * 1.1, 26, frame, 0, 0, -24));
  printer.add(block(26, 34, height + 40, frame, -bw / 2 - 34, 0, height / 2 - 18), block(66, bd * 0.6, 26, frame, -bw / 2 - 20, 0, -24));
  const arm = block(bw + 50, 14, 16, metal, -8, 0, 0);
  const head = new THREE.Group();
  head.add(block(34, 30, 40, frame, 0, -4, 34), block(16, 16, 8, metal, 0, 0, 10));
  const nozzle = new THREE.Mesh(new THREE.ConeGeometry(5, 7, 20), new THREE.MeshStandardMaterial({ color: 0xc58b3a, roughness: 0.3, metalness: 0.8 }));
  nozzle.rotation.x = -Math.PI / 2;
  nozzle.position.z = 3.5;
  head.add(nozzle);
  printer.add(arm, head);
  const onPlate = new THREE.Box3(new THREE.Vector3(-bw / 2 - 40, -bd / 2, -20), new THREE.Vector3(bw / 2, bd / 2, Math.max(tallest + 40, bw * 0.45)));

  const printed = data.parts.map((part) => {
    const { geometry: g, points, of } = geometry(part.laid ?? part.mesh);
    const b = new THREE.Box3().setFromBufferAttribute(g.getAttribute("position") as THREE.BufferAttribute);
    const move = b.getCenter(new THREE.Vector3()).negate().setZ(-b.min.z);
    const clip = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
    const skin = plastic(part.color);
    skin.clippingPlanes = [clip];
    const outside = new THREE.Mesh(g, skin);
    outside.castShadow = outside.receiveShadow = true;
    const inside = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: skin.color.clone().multiplyScalar(0.8), side: THREE.BackSide, clippingPlanes: [clip] }));
    const line = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffb27a, toneMapped: false }));
    const node = new THREE.Group();
    node.add(outside, inside, line);
    node.position.copy(move);
    node.visible = false;
    printer.add(node);
    const tall = b.max.z - b.min.z;
    let drawn = -1;
    const layers = Math.min(90, Math.max(12, Math.round(tall / 0.2)));
    let track: number[] = [];
    const at = (share: number) => {
      const layer = Math.min(layers, share * layers);
      const whole = Math.floor(layer);
      const z = share >= 1 ? tall + 1 : ((whole + 1) / layers) * tall;
      clip.constant = z;
      if (whole !== drawn) {
        drawn = whole;
        track = share >= 1 ? [] : slice(points, of, b.min.z + Math.min(z, tall - 0.01) - 0.005);
        line.geometry.dispose();
        line.geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(track, 3));
      }
      if (track.length) {
        const i = Math.min(track.length / 6 - 1, Math.floor((layer - whole) * (track.length / 6))) * 6;
        head.position.set(track[i]! + move.x, track[i + 1]! + move.y, z);
      } else head.position.set(-bw / 2 + 20, -bd / 2 + 20, tall + 30);
      arm.position.set(-8, head.position.y + 18, head.position.z + 34);
    };
    return { node, at };
  });

  // MARK: The table

  const waiting: Placed[] = [
    ...data.parts.map((p) => {
      const m = new THREE.Mesh(geometry(p.mesh).geometry, plastic(p.color));
      m.castShadow = m.receiveShadow = true;
      return { name: p.name, node: m, from: p.from };
    }),
    ...references.map((r) => ({ name: r.reference.name, node: r.node.clone(), from: r.reference.from })),
  ];
  for (const w of waiting) table.add(w.node);
  const size = used.getSize(new THREE.Vector3()).length();
  const middle = used.getCenter(new THREE.Vector3());
  const mat = block(size * 2.2, size * 1.8, 3, new THREE.MeshStandardMaterial({ color: 0x4f9a94, roughness: 0.8 }), middle.x, middle.y, used.min.z - 1.6);
  table.add(mat);
  const names = new Set(data.steps.flatMap((s) => s.adds));
  const show = (print: number | undefined, order: string[][], step: number, share: number) => {
    printer.visible = print !== undefined;
    table.visible = !printer.visible;
    printed.forEach((p, i) => (p.node.visible = i === print));
    if (print !== undefined) return printed[print]!.at(share);
    for (const w of waiting) {
      const when = order.findIndex((s) => s.includes(w.name));
      // A reference no step speaks of stays out of the way.
      w.node.visible = when >= 0 && when <= step;
      const away = when === step && w.from[2] > -0.3 * Math.hypot(...w.from) ? (1 - share) ** 3 * size * 0.9 : 0;
      w.node.position.set(...w.from).normalize().multiplyScalar(away);
    }
  };

  data.parts.forEach((p, i) =>
    steps.push({
      title: t("printStep", { name: p.name }),
      text: t("printText", { size: `${p.print.size.map((x) => number(x)).join(" × ")} mm`, n: number(p.print.grams), supports: t(p.print.supports ? "withSupports" : "withoutSupports"), file: p.print.file }),
      lasts: 9,
      box: onPlate,
      at: (share) => show(i, [], 0, share),
    }),
  );
  const assembly = data.steps.length
    ? data.steps
    : data.parts.length > 1
      ? data.parts.map((p) => ({ title: t("addStep", { name: p.name }), text: "", adds: [p.name] }))
      : [];
  // A part no step names is there from the start.
  const order = assembly.map((s) => s.adds);
  if (order.length && data.steps.length) order[0] = [...order[0]!, ...data.parts.map((p) => p.name).filter((n) => !names.has(n))];
  assembly.forEach((s, k) => steps.push({ title: s.title, text: s.text ?? "", lasts: 3.2, box: used, at: (share) => show(undefined, order, k, Math.min(1, share * 1.4)) }));
  if (!assembly.length) steps.push({ title: t("done"), text: t("doneText"), lasts: 0.1, box: used, at: () => show(undefined, [data.parts.map((p) => p.name)], 1, 1) });
  return steps;
}

/** Where a layer cuts the part: pairs of points, in the order the nozzle could follow. */
function slice(points: Float32Array, faces: Uint32Array, z: number): number[] {
  const out: number[] = [];
  for (let f = 0; f < faces.length; f += 3) {
    const cut: number[] = [];
    for (let k = 0; k < 3; k++) {
      const [a, b] = [faces[f + k]! * 3, faces[f + ((k + 1) % 3)]! * 3];
      const [za, zb] = [points[a + 2]!, points[b + 2]!];
      if (za < z === zb < z) continue;
      const s = (z - za) / (zb - za);
      cut.push(points[a]! + s * (points[b]! - points[a]!), points[a + 1]! + s * (points[b + 1]! - points[a + 1]!), z);
    }
    if (cut.length === 6) out.push(...cut);
  }
  // Around the middle, so that the head goes round instead of jumping.
  const count = out.length / 6;
  if (!count) return out;
  let [mx, my] = [0, 0];
  for (let i = 0; i < out.length; i += 6) (mx += out[i]! / count), (my += out[i + 1]! / count);
  const turn = (i: number) => Math.atan2(out[i * 6 + 1]! - my, out[i * 6]! - mx);
  return Array.from({ length: count }, (_, i) => i)
    .sort((a, b) => turn(a) - turn(b))
    .flatMap((i) => out.slice(i * 6, i * 6 + 6));
}
