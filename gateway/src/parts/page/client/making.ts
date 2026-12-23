import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import type { PageData } from "../data";
import { pla } from "./matter";
import { table as tableTop, type Room } from "./room";
import { canvas, geometry } from "./shapes";
import { number, t } from "./strings";
import { lit } from "./studio";

type Vec = [number, number, number];

export interface MakingStep {
  title: string;
  text: string;
  /** Seconds. */
  lasts: number;
  /** What to look at. */
  box: THREE.Box3;
  /** Draws it at a moment between 0 and 1. */
  at(share: number): void;
  /** What to read at that moment. */
  says?(share: number): string;
}

/** Millimetres: the height of a layer, the width of a line, as slicers set them for a 0.4 mm nozzle. */
const [LAYER, LINE] = [0.2, 0.42];
/** The plate, over the table. */
const PLATE = 5;

/** Printing each part layer by layer, then putting them together. */
export function making(scene: THREE.Scene, data: PageData, used: THREE.Box3, room: Room, references: { reference: PageData["references"][number]; node: THREE.Object3D }[]): MakingStep[] {
  const [bw, bd] = data.print.bed;
  const printer = new THREE.Group();
  const together = new THREE.Group();
  const bench = tableTop(room, -PLATE, new THREE.Box3(new THREE.Vector3(-150, -80, 0), new THREE.Vector3(150, 160, 10)), false);
  scene.add(printer, together, bench);
  const steps: MakingStep[] = [];

  // MARK: The plate and the nozzle

  const grain = plateGrain();
  const plate = new THREE.Mesh(
    new RoundedBoxGeometry(bw + 8, bd + 8, PLATE, 3, 0.9),
    lit(new THREE.MeshStandardMaterial({ color: 0x9a8a66, metalness: 0.7, roughness: 0.62, normalMap: grain, normalScale: new THREE.Vector2(0.55, 0.55) })),
  );
  // A hair lower: the part lies on it.
  plate.position.z = -PLATE / 2 - 0.06;
  plate.castShadow = plate.receiveShadow = true;
  const head = hotend();
  printer.add(plate, head);

  const printed = data.parts.map((part) => {
    const { geometry: g, points, of } = geometry(part.laid ?? part.mesh);
    const b = new THREE.Box3().setFromBufferAttribute(g.getAttribute("position") as THREE.BufferAttribute);
    const move = b.getCenter(new THREE.Vector3()).negate().setZ(-b.min.z);
    const clip = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
    const skin = pla(part.color, { axis: [0, 0, 1] });
    skin.clippingPlanes = [clip];
    skin.clipShadows = true;
    const outside = new THREE.Mesh(g, skin);
    outside.castShadow = outside.receiveShadow = true;
    const inside = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: skin.color.clone().multiplyScalar(0.22), side: THREE.BackSide, clippingPlanes: [clip] }));
    const lines = new THREE.Mesh(new THREE.BufferGeometry(), lit(new THREE.MeshStandardMaterial({ color: skin.color, roughness: 0.38, side: THREE.DoubleSide })));
    lines.receiveShadow = true;
    const node = new THREE.Group();
    node.add(outside, inside, lines);
    node.position.copy(move);
    node.visible = false;
    printer.add(node);
    const tall = b.max.z - b.min.z;
    const layers = Math.max(1, Math.round(tall / LAYER));
    // More pictures than the eye can follow would only cost time.
    const shown = Math.min(110, layers);
    let drawn = -1;
    let track: Track = { path: [], count: 0 };
    const at = (share: number) => {
      const now = Math.min(shown, share * shown);
      const whole = Math.min(shown - 1, Math.floor(now));
      const n = Math.round(((whole + 1) / shown) * layers);
      const z = Math.min(tall, n * LAYER);
      const over = share >= 1;
      clip.constant = over ? tall + 1 : z;
      if (whole !== drawn || over !== !track.count) {
        drawn = whole;
        lines.geometry.dispose();
        const solid = n <= 4 || n > layers - 4;
        track = over ? { path: [], count: 0 } : beads(slice(points, of, b.min.z + Math.min(z, tall - 0.01) - 0.004), b.min.z + z, solid ? LINE : (LINE * 200) / Math.max(4, data.print.infill), (lines.geometry = new THREE.BufferGeometry()), b);
      }
      lines.visible = !!track.count;
      const p = track.path[Math.floor((now - whole) * track.path.length)];
      if (p) head.position.set(p[0] + move.x, p[1] + move.y, z);
      else head.position.set(b.max.x + move.x + 45, b.max.y + move.y + 45, tall + 45);
    };
    const says = (share: number) => {
      const n = Math.max(1, Math.round((Math.min(shown, Math.floor(share * shown) + 1) / shown) * layers));
      return t("layer", { n: number(n), of: number(layers), z: number(n * LAYER, 1) });
    };
    const size = b.getSize(new THREE.Vector3());
    const box = new THREE.Box3(new THREE.Vector3(-size.x / 2 - 14, -size.y / 2 - 14, 0), new THREE.Vector3(size.x / 2 + 14, size.y / 2 + 14, Math.max(24, tall + 14)));
    return { node, at, says, box };
  });

  // MARK: Put together

  const size = used.getSize(new THREE.Vector3()).length();
  const middle = used.getCenter(new THREE.Vector3());
  together.position.set(-middle.x, -middle.y, -PLATE - used.min.z);
  const onTable = used.clone().translate(together.position);
  const waiting: { name: string; node: THREE.Object3D; from: Vec; fixed?: boolean }[] = [
    ...data.parts.map((p) => {
      const m = new THREE.Mesh(geometry(p.mesh).geometry, pla(p.color, { axis: p.up }));
      m.castShadow = m.receiveShadow = true;
      return { name: p.name, node: m, from: p.from };
    }),
    ...references.map((r) => ({ name: r.reference.name, node: r.node.clone(), from: r.reference.from, fixed: r.reference.fixed })),
  ];
  for (const w of waiting) together.add(w.node);
  const names = new Set(data.steps.flatMap((s) => s.adds));
  const show = (print: number | undefined, order: string[][], step: number, share: number) => {
    printer.visible = print !== undefined;
    together.visible = !printer.visible;
    bench.visible = true;
    printed.forEach((p, i) => (p.node.visible = i === print));
    if (print !== undefined) return printed[print]!.at(share);
    for (const w of waiting) {
      const when = order.findIndex((s) => s.includes(w.name));
      // A reference no step speaks of stays out of the way.
      w.node.visible = when >= 0 && when <= step;
      // Once it hangs from a desk or a wall, it is no longer on the table.
      if (w.fixed && w.node.visible) bench.visible = false;
      const away = when === step && w.from[2] > -0.3 * Math.hypot(...w.from) ? (1 - share) ** 3 * size * 0.9 : 0;
      w.node.position.set(...w.from).normalize().multiplyScalar(away);
    }
  };

  data.parts.forEach((p, i) =>
    steps.push({
      title: t("printStep", { name: p.name }),
      text: t("printText", { size: `${p.print.size.map((x) => number(x)).join(" × ")} mm`, n: number(p.print.grams), supports: t(p.print.supports ? "withSupports" : "withoutSupports"), file: p.print.file }),
      lasts: 12,
      box: printed[i]!.box,
      at: (share) => show(i, [], 0, share),
      says: printed[i]!.says,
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
  assembly.forEach((s, k) => steps.push({ title: s.title, text: s.text ?? "", lasts: 3.2, box: onTable, at: (share) => show(undefined, order, k, Math.min(1, share * 1.4)) }));
  if (!assembly.length) steps.push({ title: t("done"), text: t("doneText"), lasts: 0.1, box: printed[0]!.box, at: () => show(0, [], 0, 1) });
  return steps;
}

// MARK: One layer

/** Where a layer cuts the part: closed lines, matter on their left. */
function slice(points: Float32Array, faces: Uint32Array, z: number): [number, number][][] {
  // Each edge that crosses the layer is shared by two triangles: it links their pieces of line.
  const next = new Map<number, { to: number; at: [number, number] }>();
  const count = points.length / 3;
  for (let f = 0; f < faces.length; f += 3) {
    const key: number[] = [];
    const cut: [number, number][] = [];
    let rising = 0;
    for (let k = 0; k < 3; k++) {
      const [a, b] = [faces[f + k]!, faces[f + ((k + 1) % 3)]!];
      const [za, zb] = [points[a * 3 + 2]!, points[b * 3 + 2]!];
      if (za < z === zb < z) continue;
      const s = (z - za) / (zb - za);
      if (za < z) rising = cut.length;
      cut.push([points[a * 3]! + s * (points[b * 3]! - points[a * 3]!), points[a * 3 + 1]! + s * (points[b * 3 + 1]! - points[a * 3 + 1]!)]);
      key.push(Math.min(a, b) * count + Math.max(a, b));
    }
    if (cut.length === 2) next.set(key[1 - rising]!, { to: key[rising]!, at: cut[1 - rising]! });
  }
  const loops: [number, number][][] = [];
  while (next.size) {
    const loop: [number, number][] = [];
    let key = next.keys().next().value as number;
    for (let link = next.get(key); link; link = next.get(key)) {
      next.delete(key);
      const last = loop[loop.length - 1];
      if (!last || Math.hypot(last[0] - link.at[0], last[1] - link.at[1]) > 0.05) loop.push(link.at);
      key = link.to;
    }
    if (loop.length > 2) loops.push(loop);
  }
  return loops;
}

type Track = { path: [number, number][]; count: number };

/** The lines a nozzle leaves on a layer: two walls along the outline, then the filling, every `gap`. */
function beads(loops: [number, number][][], z: number, gap: number, into: THREE.BufferGeometry, box: THREE.Box3): Track {
  const position: number[] = [];
  const normal: number[] = [];
  const faces: number[] = [];
  const path: [number, number][] = [];
  /** Rounded across, like a string pressed down. */
  const bead = (line: [number, number][], closed: boolean) => {
    const first = position.length / 3;
    const n = line.length;
    for (let i = 0; i < n; i++) {
      const before = line[closed ? (i + n - 1) % n : Math.max(0, i - 1)]!;
      const after = line[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]!;
      const l = Math.hypot(after[0] - before[0], after[1] - before[1]) || 1;
      const [ox, oy] = [-(after[1] - before[1]) / l, (after[0] - before[0]) / l];
      for (const [side, low] of [[-1, 0.09], [0, 0], [1, 0.09]] as const) {
        position.push(line[i]![0] + ox * side * LINE * 0.48, line[i]![1] + oy * side * LINE * 0.48, z - low + 0.02);
        normal.push(ox * side * 0.75, oy * side * 0.75, side ? 0.66 : 1);
      }
      if (i + 1 < n || closed) {
        const [a, b] = [first + i * 3, first + ((i + 1) % n) * 3];
        faces.push(a, b, a + 1, b, b + 1, a + 1, a + 1, b + 1, a + 2, b + 1, b + 2, a + 2);
      }
    }
  };
  /** Moved into the matter. */
  const inside = (loop: [number, number][], by: number) => loop.map((p, i): [number, number] => {
    const [a, b] = [loop[(i + loop.length - 1) % loop.length]!, loop[(i + 1) % loop.length]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [p[0] - ((b[1] - a[1]) / l) * by, p[1] + ((b[0] - a[0]) / l) * by];
  });
  for (const loop of loops) {
    const outer = inside(loop, LINE / 2);
    bead(inside(loop, LINE * 1.5), true);
    bead(outer, true);
    path.push(...outer);
  }
  // Even and odd crossings with the outline tell where there is matter.
  for (const turn of [Math.PI / 4, -Math.PI / 4]) {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const reach = Math.hypot(box.max.x - box.min.x, box.max.y - box.min.y) / 2;
    const [mx, my] = [(box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2];
    const row = new Map<number, number[]>();
    for (const loop of loops) {
      loop.forEach((p, i) => {
        const q = loop[(i + 1) % loop.length]!;
        const [pu, pv, qu, qv] = [(p[0] - mx) * c + (p[1] - my) * s, (p[1] - my) * c - (p[0] - mx) * s, (q[0] - mx) * c + (q[1] - my) * s, (q[1] - my) * c - (q[0] - mx) * s];
        const [low, high] = [Math.min(pv, qv), Math.max(pv, qv)];
        for (let k = Math.ceil((low + reach) / gap); k * gap - reach < high; k++) {
          const v = k * gap - reach;
          if (v < low) continue;
          const list = row.get(k) ?? [];
          list.push(pu + ((v - pv) / (qv - pv)) * (qu - pu));
          row.set(k, list);
        }
      });
    }
    for (const [k, list] of row) {
      const v = k * gap - reach;
      list.sort((a, b) => a - b);
      for (let i = 0; i + 1 < list.length; i += 2) {
        const [a, b] = [list[i]! + LINE * 1.6, list[i + 1]! - LINE * 1.6];
        if (b - a < 0.3) continue;
        const ends = [a, b].map((u): [number, number] => [mx + u * c - v * s, my + u * s + v * c]);
        bead(ends, false);
        path.push(...(k % 2 ? ends : ends.reverse()));
      }
    }
    // A solid layer goes one way only.
    if (gap <= LINE) break;
  }
  into.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  into.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  into.setIndex(faces);
  return { path, count: faces.length };
}

// MARK: Real things

/** The rough golden sheet parts are printed on. */
function plateGrain(): THREE.Texture {
  const texture = canvas(512, 512, (g) => {
    const image = g.createImageData(512, 512);
    let seed = 5;
    const r = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const high = Float32Array.from({ length: 512 * 512 }, r);
    const at = (x: number, y: number) => high[((y + 512) % 512) * 512 + ((x + 512) % 512)]!;
    for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) image.data.set([128 + (at(x + 1, y) - at(x - 1, y)) * 95, 128 + (at(x, y + 1) - at(x, y - 1)) * 95, 225, 255], (y * 512 + x) * 4);
    g.putImageData(image, 0, 0);
  });
  texture.colorSpace = THREE.NoColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  return texture;
}

/** A nozzle, its heated block and the cooled tube over it. The tip is the origin. */
function hotend(): THREE.Group {
  const g = new THREE.Group();
  const brass = lit(new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 1, roughness: 0.3 }));
  const aluminium = lit(new THREE.MeshStandardMaterial({ color: 0xc4c6ca, metalness: 1, roughness: 0.36 }));
  const black = lit(new THREE.MeshStandardMaterial({ color: 0x1b1b1d, roughness: 0.7 }));
  const turned = (profile: [number, number][], m: THREE.Material, sides = 64) => {
    const mesh = new THREE.Mesh(toCreasedNormals(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), sides).rotateX(Math.PI / 2), 0.5), m);
    g.add(mesh);
    return mesh;
  };
  turned([[0, 0], [0.5, 0], [0.55, 0.25], [2.4, 2.3], [2.6, 2.6], [2.6, 3]], brass);
  turned([[0, 3], [3.3, 3], [3.5, 3.2], [3.5, 5.8], [3.3, 6], [0, 6]], brass, 6);
  const block = new THREE.Mesh(new RoundedBoxGeometry(20, 16, 11, 4, 1.4), black);
  block.position.set(3, 0, 12);
  g.add(block);
  turned([[0, 17], [1.6, 17], [1.6, 21], [0, 21]], aluminium);
  const fins: [number, number][] = [[0, 21]];
  for (let z = 21; z < 46; z += 2.5) fins.push([10.8, z], [11, z + 0.2], [11, z + 0.9], [10.8, z + 1.1], [4.5, z + 1.1], [4.5, z + 2.5]);
  fins.push([7.5, 46], [7.5, 54], [0, 54]);
  turned(fins, aluminium);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
  });
  return g;
}
