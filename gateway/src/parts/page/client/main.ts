import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { PageData, RoomAssets } from "../data";
import { limit, step, still, weakest, type Motion, type Standing } from "../tipping";
import { canPlace, openInRoom, roomModel } from "./ar";
import { dimensions } from "./dimensions";
import { making } from "./making";
import { pla, realThing } from "./matter";
import { goesOn, readRoom, table as tableTop } from "./room";
import { dark, floats, geometry, plastic, shares } from "./shapes";
import { language, number, t, weight } from "./strings";
import { lit, studio } from "./studio";
import { css } from "./style";

/** What the wood of the tables sends back. */
const TABLE = new THREE.Color(0x9a7650);

type Vec = [number, number, number];
/** What was touched, and the way its side looks. */
type Spot = { at: THREE.Vector3; normal?: THREE.Vector3 };
type Mode = "edit" | "try" | "make";

const read = <T>(id: string) => JSON.parse(document.getElementById(id)!.textContent!) as T;
const data = read<PageData>("part");
/** The apps' web view: fills the composer of the conversation, which the user then sends. */
const bridge = (window as unknown as { webkit?: { messageHandlers?: Record<string, { postMessage(m: unknown): void } | undefined> } }).webkit?.messageHandlers?.nuo;

document.documentElement.lang = language;
document.head.append(Object.assign(document.createElement("style"), { textContent: css }));

type Child = Node | string | false | undefined;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { class?: string } = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const { class: name, ...rest } = props;
  const e = Object.assign(document.createElement(tag), rest);
  if (name) e.className = name;
  e.append(...children.filter((c): c is Node | string => !!c));
  return e;
}
const pressed = (b: HTMLElement, on: boolean) => b.setAttribute("aria-pressed", String(on));

async function start() {
  const room = await readRoom(read<RoomAssets>("room"));
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.localClippingEnabled = true;
  renderer.domElement.className = "view";
  document.body.append(renderer.domElement);
  const canvas = renderer.domElement;
  const environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(32, 1, 1, 8000);
  camera.up.set(0, 0, 1);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.12;
  let dirty = true;
  controls.addEventListener("change", () => (dirty = true));

  // MARK: The part, three times

  const clip = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
  const solids = data.parts.map((part) => ({ part, ...geometry(part.mesh) }));
  const used = new THREE.Box3();
  for (const s of solids) used.union(new THREE.Box3().setFromBufferAttribute(s.geometry.getAttribute("position") as THREE.BufferAttribute));
  const references = data.references.map((r) => {
    const solid = geometry(r.mesh);
    const longer = r.fixed ? goesOn(solid.points, used) : undefined;
    return { reference: r, points: solid.points, node: realThing(r, room.wood, room.wallpaper, longer ? { ...solid, geometry: longer } : solid) };
  });

  const light = (scene: THREE.Scene, reach: number, center: THREE.Vector3, from: Vec, power: number) => {
    const sun = new THREE.DirectionalLight(0xffffff, power);
    sun.position.set(...from).normalize().multiplyScalar(reach * 3).add(center);
    sun.target.position.copy(center);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 5;
    sun.shadow.normalBias = 0.6;
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: reach * 6 });
    scene.add(sun, sun.target);
  };
  const paper = new THREE.Color(dark ? 0x0f0f13 : 0xf1eee9);

  function grid(z: number, half: number, step: number): THREE.Object3D {
    const at: number[] = [];
    for (let v = -half; v <= half + 0.01; v += step) at.push(v, -half, z, v, half, z, -half, v, z, half, v, z);
    const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: dark ? 0x3a3a44 : 0xcdc8be, transparent: true, opacity: 0.7 }));
  }

  // MARK: Editor

  const edit = new THREE.Scene();
  edit.background = paper;
  edit.environment = environment;
  edit.environmentIntensity = 0.55;
  const middle = used.getCenter(new THREE.Vector3());
  const length = used.getSize(new THREE.Vector3()).length();
  light(edit, length, middle, [0.5, -0.8, 1.3], 2.2);
  const floor = grid(used.min.z - 0.05, Math.ceil((length * 1.3) / 20) * 20, 10);
  floor.position.set(Math.round(middle.x / 10) * 10, Math.round(middle.y / 10) * 10, 0);
  edit.add(floor);
  const editable = solids.map((s) => {
    const node = new THREE.Group();
    const skin = plastic(s.part.color);
    skin.clippingPlanes = [clip];
    const outside = new THREE.Mesh(s.geometry, skin);
    outside.castShadow = outside.receiveShadow = true;
    // Seen through the cut, the back of the far wall is what is cut.
    const inside = new THREE.Mesh(s.geometry, new THREE.MeshBasicMaterial({ color: 0xff6a2b, side: THREE.BackSide, clippingPlanes: [clip], toneMapped: false }));
    inside.visible = false;
    node.add(outside, inside);
    edit.add(node);
    return { node, outside, inside, name: s.part.name, color: s.part.color };
  });
  const ghosts = data.references.map((r) => {
    const mesh = new THREE.Mesh(geometry(r.mesh).geometry, new THREE.MeshStandardMaterial({ color: 0x5b8def, transparent: true, opacity: 0.28, depthWrite: false }));
    mesh.visible = false;
    edit.add(mesh);
    return { mesh, name: r.name };
  });
  const sizes = dimensions((node) => document.body.append(node));
  let sized = true;
  edit.add(sizes.group);
  /** Around what is shown. */
  const resizeAll = () => sizes.around(editable.reduce((b, e, i) => (e.node.visible ? b.union(new THREE.Box3().setFromBufferAttribute(solids[i]!.geometry.getAttribute("position") as THREE.BufferAttribute)) : b), new THREE.Box3()));
  resizeAll();
  const marks = new THREE.Group();
  edit.add(marks);
  const dot = (p: THREE.Vector3) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(length * 0.009, 20, 14), new THREE.MeshBasicMaterial({ color: 0xff6a2b, depthTest: false, toneMapped: false }));
    m.renderOrder = 5;
    m.position.copy(p);
    marks.add(m);
  };
  const tags: { node: HTMLElement; at: THREE.Vector3 }[] = [];
  const tag = (text: string, at: THREE.Vector3) => {
    const node = el("div", { class: "tag panel" }, text);
    document.body.append(node);
    tags.push({ node, at });
  };
  const clearMarks = () => {
    marks.clear();
    for (const { node } of tags.splice(0)) node.remove();
    picked = undefined;
    first = undefined;
    dirty = true;
  };

  // MARK: Trying it

  const mirror = new THREE.PMREMGenerator(renderer).fromEquirectangular(room.light.texture).texture;
  const inRoom = (scene: THREE.Scene) => {
    scene.background = room.background;
    scene.environment = mirror;
    // Measured with Y up, drawn with Z up.
    scene.backgroundRotation.x = scene.environmentRotation.x = Math.PI / 2;
    return scene;
  };
  const world = inRoom(new THREE.Scene());
  const shooting = studio(renderer, room.light, room.exposure);
  const reach = used.clone();
  for (const r of references) {
    if (!r.reference.fixed) reach.union(new THREE.Box3().setFromBufferAttribute(new THREE.BufferAttribute(r.points, 3)));
  }
  // Something as wide as a table would push the camera away.
  const seen = reach.clone().expandByVector(new THREE.Vector3(25, 25, 0));
  const table = data.standing ? data.standing.floor : undefined;
  if (table !== undefined) world.add(tableTop(room, table, reach));
  const trying = shooting.stage(world, { center: reach.getCenter(new THREE.Vector3()), reach: Math.max(260, reach.getSize(new THREE.Vector3()).length() * 1.1) }, table === undefined ? undefined : TABLE);
  /** Turns over an edge of the foot, then slides. */
  const standing = new THREE.Group();
  standing.matrixAutoUpdate = false;
  world.add(standing);
  const tried = solids.map((s) => {
    const own = s.part.bent ? s.geometry.clone() : s.geometry;
    const skin = pla(s.part.color, { axis: s.part.up });
    const mesh = new THREE.Mesh(own, skin);
    mesh.castShadow = mesh.receiveShadow = true;
    standing.add(mesh);
    if (s.part.bent) {
      own.setAttribute("color", new THREE.BufferAttribute(new Float32Array(s.of.length * 3).fill(1), 3));
      skin.vertexColors = true;
      skin.color.set(0xffffff);
    }
    return { ...s, mesh, own, moves: s.part.bent && floats(s.part.bent.moves), strain: s.part.bent && shares(s.part.bent.strain), base: pla(s.part.color, { axis: s.part.up }).color };
  });
  for (const r of references) (r.reference.fixed ? world : standing).add(r.node);
  const loose = references.filter((r) => !r.reference.fixed);

  const cloud = (() => {
    const parts = [...solids.map((s) => s.points), ...loose.map((r) => r.points)];
    const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of parts) {
      out.set(p, at);
      at += p.length;
    }
    return out;
  })();
  const highest = (() => {
    const top = Math.max(...[solids, loose].flat().map((s) => s.points.reduce((m, v, i) => (i % 3 === 2 && v > m ? v : m), -Infinity)));
    const near: Vec[] = [];
    for (let i = 0; i < cloud.length; i += 3) if (cloud[i + 2]! > top - 1) near.push([cloud[i]!, cloud[i + 1]!, cloud[i + 2]!]);
    return [0, 1, 2].map((k) => near.reduce((s, p) => s + p[k]!, 0) / near.length) as Vec;
  })();
  const stand = data.standing as Standing | undefined;
  let motion: Motion = still();
  let push: { at: Vec; along: Vec; /** With a finger, and not with the button. */ touched?: boolean } | undefined;
  let held = false;
  let force = 0;
  let landing = 1;
  const arrow = forceArrow(Math.max(28, Math.min(70, length * 0.32)));
  const arrowTag = el("div", { class: "tag force", hidden: true });
  document.body.append(arrowTag);
  world.add(arrow);
  /** 0 together, 1 taken apart. */
  let apart = 0;
  let wantApart = false;

  // MARK: Making it

  const make = inRoom(new THREE.Scene());
  const steps = making(make, data, used, room, references);
  const printing = shooting.stage(make, { center: new THREE.Vector3(0, 0, length * 0.3), reach: Math.max(230, length * 1.2) }, TABLE);
  let current = 0;
  let share = 0;
  let playing = true;

  // MARK: Camera

  const views: Partial<Record<Mode, { position: THREE.Vector3; target: THREE.Vector3 }>> = {};
  const frames: Record<Mode, () => [THREE.Box3, Vec]> = {
    edit: () => [sized ? used.clone().expandByScalar(sizes.gap() * 0.8) : used, [0.62, -0.85, 0.5]],
    try: () => [seen, table === undefined ? [0.75, -1, 0.12] : [0.42, -1, 0.3]],
    make: () => [steps[current]!.box, [0.5, -0.95, 0.5]],
  };
  let mode: Mode = "edit";

  function frame() {
    const [b, toward] = frames[mode]();
    const target = b.getCenter(new THREE.Vector3());
    const radius = b.getSize(new THREE.Vector3()).length() / 2;
    const upright = Math.tan((camera.fov * Math.PI) / 360);
    const { top, bottom } = clear();
    const across = Math.min((upright * (innerHeight - top - bottom)) / innerHeight, upright * camera.aspect) * 0.96;
    const distance = radius / Math.sin(Math.atan(across));
    controls.target.copy(target);
    camera.position.copy(target).addScaledVector(new THREE.Vector3(...toward).normalize(), distance);
    controls.minDistance = radius * 0.4;
    controls.maxDistance = Math.min(distance * 3, 3000);
    // Never under the table.
    controls.maxPolarAngle = mode === "edit" || (mode === "try" && table === undefined) ? Math.PI : Math.PI / 2 - 0.04;
    controls.update();
    dirty = true;
  }

  /** What the bars hide of the page. */
  const clear = () => ({ top: modes.getBoundingClientRect().bottom, bottom: innerHeight - foot.getBoundingClientRect().top });

  function resize() {
    renderer.setSize(innerWidth, innerHeight);
    shooting.resize();
    camera.aspect = innerWidth / innerHeight;
    centreView();
  }

  /** The middle of the view is the middle of what the bars leave. */
  function centreView() {
    const { top, bottom } = clear();
    camera.setViewOffset(innerWidth, innerHeight, 0, (bottom - top) / 2, innerWidth, innerHeight);
    dirty = true;
  }

  // MARK: Controls

  const foot = el("div", { class: "foot" });
  const modes = el("div", { class: "modes panel" });
  const modeButtons = (["edit", "try", "make"] as const).map((m) => {
    const b = el("button", { onclick: () => show(m) }, t(m));
    modes.append(b);
    return [m, b] as const;
  });
  const back = el("button", { class: "panel home", onclick: () => frame() }, "⟲");
  back.setAttribute("aria-label", t("recenter"));
  document.body.append(modes, back, foot);

  let toastTimer = 0;
  const toast = el("div", { class: "box panel", hidden: true, style: "text-align:center;width:auto" as never });
  const say = (text: string) => {
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => (toast.hidden = true), 2600);
  };

  async function hand(text: string) {
    if (bridge) {
      bridge.postMessage({ ask: text });
      return say(t("sent"));
    }
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = el("textarea", { value: text });
      document.body.append(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    say(t("copied"));
  }

  type Tool = "cut" | "measure" | "pieces" | "change";
  let tool: Tool | undefined;
  let axis: 0 | 1 | 2 = 0;
  let first: Spot | undefined;
  let picked: { at: THREE.Vector3; normal: THREE.Vector3; part: string } | undefined;

  function applyCut(share: number) {
    const [low, high] = [used.min.getComponent(axis), used.max.getComponent(axis)];
    clip.normal.set(0, 0, 0).setComponent(axis, axis === 1 ? 1 : -1);
    const at = low + (high - low) * share;
    clip.constant = axis === 1 ? -at : at;
    dirty = true;
    return at;
  }

  function editFoot(): Child[] {
    const bar = el("div", { class: "bar panel" });
    for (const name of ["cut", "measure", "change", ...(data.parts.length + ghosts.length > 1 ? ["pieces" as const] : [])] as const) {
      const b = el("button", { onclick: () => pick(tool === name ? undefined : name) }, t(name));
      pressed(b, tool === name);
      bar.append(b);
    }
    if (tool === "cut") {
      const value = el("b", { style: "font-size:15px;min-width:72px;text-align:right" as never });
      const slide = (share: number) => (value.textContent = `${number(applyCut(share), 1)} mm`);
      const range = el("input", { type: "range", min: "0", max: "1000", value: "500", oninput: () => slide(+range.value / 1000) });
      const axes = el("div", { class: "axes" });
      (["X", "Y", "Z"] as const).forEach((name, i) => {
        const b = el("button", {
          onclick: () => {
            axis = i as 0 | 1 | 2;
            [...axes.children].forEach((c, k) => pressed(c as HTMLElement, k === i));
            slide(+range.value / 1000);
          },
        }, name);
        pressed(b, i === axis);
        axes.append(b);
      });
      slide(0.5);
      return [el("div", { class: "box panel" }, el("div", { class: "row" }, axes, range, value)), bar];
    }
    if (tool === "measure") {
      const mark = el("span", {}, sized ? "✓" : "");
      const all = el("button", { class: "check", onclick: () => ((sized = !sized), (mark.textContent = sized ? "✓" : ""), (dirty = true)) }, el("span", {}, t("allSizes")), mark);
      return [el("div", { class: "box panel" }, el("div", { class: "soft hint" }, t(first ? "measureNext" : "measureHint")), all), bar];
    }
    if (tool === "pieces") {
      const list = el("div", { class: "box panel" });
      const line = (name: string, color: string, node: THREE.Object3D) => {
        const mark = el("span", {}, node.visible ? "✓" : "");
        list.append(
          el("button", { class: "check", style: "margin:0" as never, onclick: () => ((node.visible = !node.visible), (mark.textContent = node.visible ? "✓" : ""), resizeAll(), (dirty = true)) }, el("span", {}, el("i", { class: "swatch", style: `background:${color}` as never }), name), mark),
        );
      };
      for (const e of editable) line(e.name, e.color, e.node);
      for (const g of ghosts) line(g.name, "#5b8def", g.mesh);
      return [list, bar];
    }
    if (tool === "change") {
      if (!picked) return [el("div", { class: "box panel soft", style: "text-align:center" as never }, t("changeHint")), bar];
      const spot = picked;
      const area = el("textarea", { placeholder: t("changeAsk"), oninput: () => (send.disabled = !area.value.trim()) });
      const send = el("button", { class: "main", disabled: true, onclick: () => void hand(describe(spot, area.value.trim())) }, t(bridge ? "send" : "copy"));
      return [el("div", { class: "box panel" }, area, send), bar];
    }
    return [bar];
  }

  function describe({ at, normal, part }: NonNullable<typeof picked>, text: string): string {
    const n = normal.toArray();
    const k = n.map(Math.abs).indexOf(Math.max(...n.map(Math.abs)));
    const side = ([["left", "right"], ["front", "back"], ["bottom", "top"]] as const)[k as 0 | 1 | 2][n[k]! > 0 ? 1 : 0];
    const where = data.parts.length > 1 ? (language === "fr" ? `pièce « ${part} »,` : `“${part}”`) : "";
    return t("spot", { title: data.title, part: where, side: t(side), x: at.x.toFixed(1), y: at.y.toFixed(1), z: at.z.toFixed(1), text }).replace(/\s+/g, " ");
  }

  function pick(next: Tool | undefined) {
    tool = next;
    clearMarks();
    const cut = tool === "cut";
    clip.constant = 1e6;
    clip.normal.set(-1, 0, 0);
    for (const e of editable) e.inside.visible = cut;
    refresh();
  }

  // What the user reads while pushing or loading changes on every frame: written in place.
  const verdict = el("b");
  const detail = el("span", { class: "soft" });
  const range = el("input", { type: "range", min: "0", max: "1000", value: "0" });
  const amount = el("b", { style: "font-size:15px;min-width:64px;text-align:right" as never });
  const strongest = stand ? weakest(stand, highest) : undefined;
  const top = stand
    ? Math.max(0.2, 2.5 * (strongest?.verdict.force ?? 0.2))
    : Math.max(1, Math.min(60, 1.35 * (data.held?.breaks ?? 0)), 2 * (data.held?.load ?? 0));
  // Small forces matter as much as large ones.
  const wanted = () => top * (+range.value / 1000) ** 1.6;
  range.oninput = () => (tell(), (dirty = true));

  function tell() {
    amount.textContent = weight(wanted());
    if (stand) {
      const angle = (motion.angle * 180) / Math.PI;
      const sliding = Math.hypot(...motion.slide) > 2;
      verdict.textContent = motion.down ? t("fell") : angle >= 1 ? t("lean", { angle: number(angle) }) : sliding ? t("slid") : t("stands");
      verdict.className = motion.down ? "bad" : angle >= 1 || sliding ? "" : "good";
      const v = push ? limit(stand, push.at, push.along) : strongest!.verdict;
      detail.textContent = v.how === "holds" ? t("holdsAll") : t(v.how === "tips" ? "tipsAt" : "slidesAt", { force: weight(v.force) });
    } else if (data.held) {
      const kg = wanted();
      const broken = kg > data.held.breaks;
      const bend = kg * data.held.bend;
      verdict.textContent = broken ? t("breaks") : t("bends", { mm: number(bend, bend < 1 ? 2 : 1) });
      verdict.className = broken ? "bad" : kg > data.held.breaks / 2 ? "" : "good";
      // Half of what breaks it: a load that stays there creeps.
      detail.textContent = t("safe", { load: weight(data.held.breaks / 2) }) + (exaggeration > 1 ? ` · ${t("amplified", { n: exaggeration })}` : "");
      load(kg);
    }
  }

  /** Where the load is drawn: under what hangs there, else at what bends most. */
  const loaded = (() => {
    if (stand || !data.held) return undefined;
    if (loose.length) return new THREE.Vector3((reach.min.x + reach.max.x) / 2, (reach.min.y + reach.max.y) / 2, reach.min.z);
    let [most, at] = [-1, new THREE.Vector3()];
    for (const s of tried) for (let i = 0; s.moves && i < s.moves.length; i += 3) if (-s.moves[i + 2]! > most) [most, at] = [-s.moves[i + 2]!, new THREE.Vector3().fromArray(s.points, i)];
    return at;
  })();
  const exaggeration = data.held && data.held.bend * data.held.breaks < 6 ? 5 : 1;
  function load(kg: number) {
    const share = Math.min(1, kg / (data.held?.breaks ?? 1));
    const hot = new THREE.Color(0xe5484d);
    const c = new THREE.Color();
    for (const s of tried) {
      if (!s.moves || !s.strain) continue;
      const position = s.own.getAttribute("position") as THREE.BufferAttribute;
      const color = s.own.getAttribute("color") as THREE.BufferAttribute;
      const by = Math.min(kg, data.held!.breaks) * exaggeration;
      s.of.forEach((p, i) => {
        position.setXYZ(i, s.points[p * 3]! + s.moves![p * 3]! * by, s.points[p * 3 + 1]! + s.moves![p * 3 + 1]! * by, s.points[p * 3 + 2]! + s.moves![p * 3 + 2]! * by);
        c.copy(s.base).lerp(hot, Math.min(1, ((s.strain![p]! / 255) * share) ** 1.4 * 1.2));
        color.setXYZ(i, c.r, c.g, c.b);
      });
      position.needsUpdate = color.needsUpdate = true;
    }
    // What hangs there follows the most bent point.
    const drop = Math.min(kg, data.held!.breaks) * data.held!.bend * exaggeration * 0.8;
    for (const r of loose) r.node.userData.drop = drop;
    if (!loaded) return;
    // It pulls: the arrow starts from what is loaded.
    pull(kg > 0, loaded.clone().setZ(loaded.z - drop - (arrow.userData.long as number)), new THREE.Vector3(0, 0, -1), kg);
  }

  function restart() {
    motion = still();
    push = undefined;
    held = false;
    force = 0;
    landing = loose.length ? 0 : 1;
    if (!stand) range.value = data.held?.load ? String(Math.round(1000 * Math.min(1, data.held.load / top) ** (1 / 1.6))) : "0";
    else range.value = String(Math.round(1000 * Math.min(1, ((strongest?.verdict.force ?? 0) * 1.25) / top) ** (1 / 1.6)));
    tell();
    dirty = true;
  }

  let roomFile: Promise<Uint8Array> | undefined;
  const inRoomFile = () => {
    const fixed = references.filter((r) => r.reference.fixed);
    const box = fixed.length ? fixed.reduce((b, r) => b.union(new THREE.Box3().setFromArray(r.points)), new THREE.Box3()) : undefined;
    return (roomFile ??= roomModel(data, solids, used, box));
  };

  function tryFoot(): Child[] {
    const bar = el("div", { class: "bar panel" });
    if (canPlace) {
      const b = el("button", { class: "lead" }, t("atHome"));
      b.onclick = async () => {
        b.disabled = true;
        b.textContent = t("preparing");
        // The words show before the work, which holds the page.
        await new Promise((r) => setTimeout(r, 50));
        try {
          openInRoom(await inRoomFile(), data.title);
        } catch (e) {
          console.error(e);
          say(t("noCamera"));
        }
        b.disabled = false;
        b.textContent = t("atHome");
      };
      bar.append(b);
    }
    if (stand) {
      const b = el("button", {}, t("pushTop"));
      b.onclick = () => {
        if (motion.down) restart();
        held = !(held && !push?.touched);
        push = held ? { at: highest, along: strongest!.push } : push;
        pressed(b, held);
        dirty = true;
      };
      pressed(b, held && !push?.touched);
      bar.append(b);
    }
    if (tried.length + loose.length > 1) {
      const b = el("button", { onclick: () => {
        restart();
        landing = 1;
        wantApart = !wantApart;
        refresh();
      } }, t(wantApart ? "join" : "explode"));
      pressed(b, wantApart);
      bar.append(b);
    }
    bar.append(el("button", { onclick: () => ((wantApart = false), restart(), refresh()) }, t(stand || !loose.length ? "restart" : "put")));
    if ((!stand && !data.held) || wantApart) return [bar];
    return [
      el("div", { class: "box panel" }, el("div", { class: "row" }, verdict, detail), el("div", { class: "row" }, el("span", { class: "soft" }, t(stand ? "push" : "load")), range, amount), el("small", {}, stand ? `${t("tryStand")}. ${t("estimateStand")}` : `${t("tryHeld")}. ${t("estimate")}`)),
      bar,
    ];
  }

  const scrub = el("input", { type: "range", min: "0", max: "1000", value: "0" });
  scrub.oninput = () => {
    playing = false;
    playLabel();
    seek(+scrub.value / 1000);
  };
  const layer = el("small", { class: "text" });
  const playButton = el("button", { class: "round", onclick: () => {
    playing = !playing;
    if (playing && share >= 1) current === steps.length - 1 ? go(0, true) : seek(0);
    playLabel();
  } });
  const playLabel = () => {
    playButton.textContent = playing ? "❚❚" : "▶";
    playButton.setAttribute("aria-label", t(playing ? "pause" : "play"));
  };
  function seek(at: number) {
    share = at;
    scrub.value = String(Math.round(at * 1000));
    layer.textContent = steps[current]!.says?.(at) ?? "";
    steps[current]!.at(at);
    dirty = true;
  }
  function go(to: number, play = playing) {
    const before = steps[current]!.box;
    current = Math.min(steps.length - 1, Math.max(0, to));
    playing = play;
    seek(0);
    if (steps[current]!.box !== before) frame();
    refresh();
  }
  type Sheet = "steps" | "settings" | "shopping";
  let sheet: Sheet = "steps";

  function makeFoot(): Child[] {
    const p = data.print;
    const bar = el("div", { class: "bar panel" });
    for (const name of ["steps", "settings", ...(data.buy.length ? ["shopping" as const] : [])] as const) {
      const b = el("button", { onclick: () => ((sheet = name), refresh()) }, t(name));
      pressed(b, sheet === name);
      bar.append(b);
    }
    const box = el("div", { class: "box panel" });
    if (sheet === "steps") {
      const s = steps[current]!;
      const move = (by: number, sign: string, label: "previous" | "next") => {
        const b = el("button", { class: "round", disabled: !steps[current + by], onclick: () => go(current + by, true) }, sign);
        b.setAttribute("aria-label", t(label));
        return b;
      };
      playLabel();
      layer.hidden = !s.says;
      box.append(
        el("div", { class: "row" }, move(-1, "‹", "previous"), el("div", { class: "title" }, el("small", {}, t("step", { n: current + 1, of: steps.length })), s.title), move(1, "›", "next")),
        el("div", { class: "row" }, playButton, scrub),
        layer,
        ...(s.text ? [el("small", { class: "text" }, s.text)] : []),
      );
    } else if (sheet === "settings") {
      const facts = el("div", { class: "facts" });
      for (const [k, v] of [
        [t("material"), p.material],
        [t("walls"), String(p.walls)],
        [t("infill"), `${p.infill} %`],
        [t("supports"), t(data.parts.some((x) => x.print.supports) ? "needed" : "none")],
        [t("weight"), t("about", { n: number(data.parts.reduce((n, x) => n + x.print.grams, 0)) })],
        [t("printer"), p.bed.slice(0, 2).join(" × ") + " mm"],
      ] as const) facts.append(el("span", { class: "soft" }, k), el("span", {}, v));
      box.append(facts);
    } else {
      const list = el("ul");
      for (const b of data.buy) list.append(el("li", {}, b));
      box.append(list);
    }
    if (p.forma) box.append(el("button", { class: "main", onclick: () => void hand(t("askText", { title: data.title })) }, t("ask")));
    else if (sheet === "settings") box.append(el("small", {}, t("fileHint")));
    return [box, bar];
  }

  function refresh() {
    foot.replaceChildren(toast, ...({ edit: editFoot, try: tryFoot, make: makeFoot }[mode]().filter((c): c is Node => !!c)));
    for (const [m, b] of modeButtons) pressed(b, m === mode);
    centreView();
  }

  function show(next: Mode) {
    if (next !== mode) {
      views[mode] = { position: camera.position.clone(), target: controls.target.clone() };
      mode = next;
      if (tool) pick(undefined);
      refresh();
      const before = views[mode];
      frame();
      if (before) {
        camera.position.copy(before.position);
        controls.target.copy(before.target);
        controls.update();
      }
      if (mode === "try") restart();
      if (mode === "make") seek(share);
    }
    refresh();
  }

  // MARK: Fingers

  const ray = new THREE.Raycaster();
  const aim = (e: PointerEvent, objects: THREE.Object3D[]) => {
    ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera);
    return ray.intersectObjects(objects, true).find((h) => !(tool === "cut" && clip.distanceToPoint(h.point) < 0));
  };
  let down: { x: number; y: number } | undefined;
  // Before the camera's own controls: a push on the part must not turn it.
  canvas.addEventListener("pointerdown", (e) => {
    down = { x: e.clientX, y: e.clientY };
    if (mode !== "try" || !stand || motion.down || wantApart || !e.isPrimary) return;
    const hit = aim(e, [standing]);
    if (!hit) return;
    const along = new THREE.Vector3().subVectors(hit.point, camera.position).setZ(0).normalize();
    const at = hit.point.clone().applyMatrix4(standing.matrix.clone().invert());
    push = { at: at.toArray() as Vec, along: along.toArray() as Vec, touched: true };
    held = true;
    controls.enabled = false;
    refresh();
  }, { capture: true });
  addEventListener("pointerup", (e) => {
    if (!controls.enabled) {
      controls.enabled = true;
      held = false;
      refresh();
      return;
    }
    if (mode !== "edit" || !down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6 || e.target !== canvas) return;
    if (tool !== "measure" && tool !== "change") return;
    const shown = editable.filter((x) => x.node.visible);
    const hit = aim(e, [...shown.map((x) => x.outside), ...(tool === "measure" ? ghosts.filter((g) => g.mesh.visible).map((g) => g.mesh) : [])]);
    if (tool === "change") {
      if (!hit) return;
      clearMarks();
      picked = { at: hit.point, normal: hit.face!.normal, part: editable.find((x) => x.outside === hit.object)!.name };
      dot(hit.point);
      return refresh();
    }
    const spot = hit ? { at: snap(hit), normal: hit.face!.normal.clone() } : beside(e, shown.map((x) => x.outside));
    if (!spot) return;
    if (!first) {
      clearMarks();
      first = spot;
      dot(spot.at);
      return refresh();
    }
    const { from, to, free } = between(first, spot);
    marks.clear();
    dot(from);
    dot(to);
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([from, to]), new THREE.LineBasicMaterial({ color: 0xff6a2b, depthTest: false }));
    line.renderOrder = 5;
    marks.add(line);
    const mm = `${number(from.distanceTo(to), 1)} mm`;
    tag(free ? t("freeSpace", { mm }) : mm, from.clone().add(to).multiplyScalar(0.5));
    first = undefined;
    refresh();
  });
  addEventListener("pointercancel", () => {
    held = false;
    controls.enabled = true;
  });

  /**
   * Two sides that face each other are measured straight across, wherever they were touched: the opening of a hook,
   * the slot of a stand, a thickness. The two edges of an opening seen from the side stand for its sides. Anything
   * else, from one point to the other.
   */
  function between(a: Spot, b: Spot): { from: THREE.Vector3; to: THREE.Vector3; free: boolean } {
    const meshes = editable.filter((x) => x.node.visible).map((x) => x.outside);
    const meet = (from: THREE.Vector3, along: THREE.Vector3) => {
      ray.set(from, along);
      return ray.intersectObjects(meshes, true)[0];
    };
    const faced = (n: THREE.Vector3, m: THREE.Vector3) => n.dot(m) < -0.998;
    const across = a.normal ? b.at.clone().sub(a.at).dot(a.normal) : 0;
    if (a.normal && b.normal && faced(a.normal, b.normal) && Math.abs(across) > 0.05) {
      const met = across > 0 ? meet(a.at.clone().addScaledVector(a.normal, 0.02), a.normal) : undefined;
      return { from: a.at, to: a.at.clone().addScaledVector(a.normal, across), free: across > 0 && (!met || met.distance > across - 0.1) };
    }
    const backs = editable.filter((x) => x.node.visible).map((x) => x.inside);
    const thickness = (at: THREE.Vector3, way: THREE.Vector3) => {
      ray.set(at.clone().addScaledVector(way, 0.05), way);
      return ray.intersectObjects(backs, true)[0]?.distance ?? 0;
    };
    // One side was touched, and the wall that faces it anywhere on its edge.
    for (const [s, o] of [[a, b], [b, a]] as const) {
      const met = s.normal && meet(s.at.clone().addScaledVector(s.normal, 0.02), s.normal);
      if (!s.normal || !met || !faced(s.normal, met.face!.normal)) continue;
      const past = o.at.clone().sub(met.point).dot(s.normal);
      if (past > -3.5 && past < thickness(met.point, s.normal) + 1) return { from: s.at, to: met.point, free: true };
    }
    const along = b.at.clone().sub(a.at);
    const long = along.length();
    along.normalize();
    /** The side of the opening next to a point, unless the point is on the far side of that wall. */
    const side = (middle: THREE.Vector3, way: THREE.Vector3) => {
      const met = meet(middle, way);
      if (!met) return undefined;
      const past = long / 2 - met.distance;
      return past > -3.5 && past < Math.min(6, thickness(met.point, way) * 0.6) ? met : undefined;
    };
    // Edges are rounded or cut: what counts is a little further in, where the two sides are flat.
    const inward = [a.normal, b.normal, camera.position.clone().sub(a.at).normalize()].filter((n) => n && Math.abs(n.dot(along)) < 0.5) as THREE.Vector3[];
    const middle = a.at.clone().add(b.at).multiplyScalar(0.5);
    for (const at of [...inward.flatMap((n) => [4, 8, 1.5].map((deep) => middle.clone().addScaledVector(n, -deep))), middle]) {
      const [p, q] = [side(at, along.clone().negate()), side(at, along)];
      if (!p || !q || !faced(p.face!.normal, q.face!.normal)) continue;
      const n = p.face!.normal;
      return { from: p.point, to: p.point.clone().addScaledVector(n, q.point.clone().sub(p.point).dot(n)), free: true };
    }
    return { from: a.at, to: b.at, free: false };
  }

  /** A finger just next to the part, in the empty space, means the closest point of its outline. */
  function beside(e: PointerEvent, meshes: THREE.Mesh[]): Spot | undefined {
    let best: THREE.Vector3 | undefined;
    let least = 28;
    const a = new THREE.Vector4();
    const all = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    for (const m of meshes) {
      const points = m.geometry.getAttribute("position") as THREE.BufferAttribute;
      const screen = new Float32Array(points.count * 3);
      for (let i = 0; i < points.count; i++) {
        a.set(points.getX(i), points.getY(i), points.getZ(i), 1).applyMatrix4(all);
        screen.set([((a.x / a.w + 1) / 2) * innerWidth - e.clientX, ((1 - a.y / a.w) / 2) * innerHeight - e.clientY, a.w], i * 3);
      }
      for (let i = 0; i < points.count; i++) {
        const j = i % 3 === 2 ? i - 2 : i + 1;
        const [x, y, u, v] = [screen[i * 3]!, screen[i * 3 + 1]!, screen[j * 3]! - screen[i * 3]!, screen[j * 3 + 1]! - screen[i * 3 + 1]!];
        const s = Math.min(1, Math.max(0, -(x * u + y * v) / (u * u + v * v || 1)));
        const d = Math.hypot(x + s * u, y + s * v);
        if (d >= least) continue;
        least = d;
        // What is halfway on the screen is not halfway along the edge.
        const [near, far] = [(1 - s) / screen[i * 3 + 2]!, s / screen[j * 3 + 2]!];
        best = new THREE.Vector3().fromBufferAttribute(points, i).lerp(new THREE.Vector3().fromBufferAttribute(points, j), far / (near + far));
      }
    }
    return best && { at: best };
  }

  /** A finger is wide: near a corner of the part, the corner is what was meant. */
  function snap(hit: THREE.Intersection): THREE.Vector3 {
    const p = (hit.object as THREE.Mesh).geometry.getAttribute("position");
    const near = (camera.position.distanceTo(hit.point) * Math.tan((camera.fov * Math.PI) / 360) * 2 * 9) / innerHeight;
    let best = hit.point.clone();
    let least = near;
    for (const i of [hit.face!.a, hit.face!.b, hit.face!.c]) {
      const c = new THREE.Vector3().fromBufferAttribute(p, i);
      const d = c.distanceTo(hit.point);
      if (d < least) [best, least] = [c, d];
    }
    return best;
  }

  // MARK: Time

  const ease = (x: number) => (x < 0.72 ? (x / 0.72) ** 2 : 1 - 0.035 * Math.sin(((x - 0.72) / 0.28) * Math.PI));
  let last = performance.now();
  function tick(now: number) {
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    controls.update();
    if (mode === "try") animate(dt);
    if (mode === "make" && playing && !document.hidden) {
      const next = share + dt / steps[current]!.lasts;
      if (next < 1) seek(next);
      else if (current < steps.length - 1) go(current + 1);
      else {
        seek(1);
        playing = false;
        playLabel();
      }
    }
    if (mode !== "edit") {
      const [stage, scene] = mode === "try" ? [trying, world] : [printing, make];
      const focus = camera.position.distanceTo(controls.target);
      if (!dirty) return stage.settle(scene, camera, focus);
      stage.move(scene, camera, focus);
    }
    if (!dirty) return;
    dirty = false;
    sizes.place(camera, mode === "edit" && sized);
    if (mode === "edit") {
      renderer.setRenderTarget(null);
      renderer.render(edit, camera);
    }
    label();
    for (const { node, at } of tags) {
      const p = at.clone().project(camera);
      node.style.left = `${((p.x + 1) / 2) * innerWidth}px`;
      node.style.top = `${((1 - p.y) / 2) * innerHeight}px`;
    }
  }

  function animate(dt: number) {
    const goalApart = wantApart ? 1 : 0;
    if (apart !== goalApart) {
      apart += (goalApart - apart) * Math.min(1, dt * 6);
      if (Math.abs(apart - goalApart) < 0.002) apart = goalApart;
      dirty = true;
    }
    if (landing < 1) {
      landing = Math.min(1, landing + dt / 0.9);
      dirty = true;
    }
    for (const r of loose) {
      const away = (1 - ease(landing)) * Math.max(120, length * 0.8) + apart * length * 0.75;
      r.node.position.set(...r.reference.from).normalize().multiplyScalar(away);
      r.node.position.z -= (r.node.userData.drop as number | undefined) ?? 0;
    }
    if (tried.length > 1) {
      for (const s of tried) s.mesh.position.set(...s.part.from).normalize().multiplyScalar(apart * length * 0.4);
      // What would go under the table stays on it, and the others go higher.
      const under = stand ? Math.min(0, ...tried.map((s) => s.mesh.position.z)) : 0;
      for (const s of tried) s.mesh.position.z -= under;
      for (const r of loose) r.node.position.z -= under;
    }
    if (!stand) return;
    const goal = held && !motion.down ? wanted() : 0;
    force += (goal - force) * Math.min(1, dt * 7);
    if (force < 1e-4) force = 0;
    const moving = force > 0 || motion.edge !== undefined || Math.hypot(...motion.slideSpeed) > 0;
    if (moving && !motion.down) {
      const at = push ?? { at: highest, along: [1, 0, 0] as Vec };
      // It has left the hand once it falls by itself.
      const pushing = motion.angle > 0.5 ? 0 : force;
      for (let i = 0; i < 8; i++) motion = step(stand, motion, few, at.at, at.along, pushing, dt / 8);
      if (motion.down) {
        held = false;
        refresh();
      }
      place();
      tell();
      dirty = true;
    } else if (!moving) place();
    const tip = push && new THREE.Vector3(...push.at).applyMatrix4(standing.matrix);
    pull(!!push && force > 0 && motion.angle < 0.5, tip, push && new THREE.Vector3(...push.along), force);
  }

  /** The force, drawn where it acts and written next to it. */
  function pull(on: boolean, tip?: THREE.Vector3, along?: THREE.Vector3, kg = 0) {
    if (arrow.visible !== on) dirty = true;
    arrow.visible = on;
    if (!on || !tip || !along) return;
    arrow.position.copy(tip);
    arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), along.clone().normalize());
    arrowTag.textContent = weight(kg);
  }
  function label() {
    const on = mode === "try" && arrow.visible;
    arrowTag.hidden = !on;
    if (!on) return;
    const p = arrow.localToWorld(new THREE.Vector3(0, 0, arrow.userData.long as number)).project(camera);
    arrowTag.style.left = `${((p.x + 1) / 2) * innerWidth}px`;
    arrowTag.style.top = `${((1 - p.y) / 2) * innerHeight}px`;
  }

  /** Enough points to know what touches the table first. */
  const few = (() => {
    const every = Math.max(1, Math.floor(cloud.length / 3 / 3000));
    const out: number[] = [];
    for (let i = 0; i < cloud.length; i += 3 * every) out.push(cloud[i]!, cloud[i + 1]!, cloud[i + 2]!);
    return Float32Array.from(out);
  })();

  function place() {
    const slide = new THREE.Matrix4().makeTranslation(motion.slide[0], motion.slide[1], 0);
    if (motion.edge && stand) {
      const { at, out } = motion.edge;
      const pivot = new THREE.Vector3(at[0], at[1], stand.floor);
      const turn = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(-out[1], out[0], 0), motion.angle);
      slide.multiply(new THREE.Matrix4().makeTranslation(pivot)).multiply(turn).multiply(new THREE.Matrix4().makeTranslation(pivot.clone().negate()));
    }
    standing.matrix.copy(slide);
    standing.matrixWorldNeedsUpdate = true;
  }

  addEventListener("resize", () => {
    resize();
    frame();
  });
  clip.constant = 1e6;
  refresh();
  resize();
  frame();
  const asked = location.hash.slice(1);
  if (asked === "try" || asked === "make") show(asked);
  requestAnimationFrame(tick);
}

/** As calculation software draws it: pointing at -Z, its tip at the origin, a ring where it acts. */
function forceArrow(long: number): THREE.Group {
  const g = new THREE.Group();
  const m = lit(new THREE.MeshStandardMaterial({ color: 0x7a1a00, emissive: 0xff3300, emissiveIntensity: 0.62, roughness: 0.6 }));
  const [thin, head] = [long * 0.028, long * 0.27];
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(thin, thin, long - head, 32).rotateX(Math.PI / 2).translate(0, 0, head + (long - head) / 2), m);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(thin * 3, head, 48).rotateX(-Math.PI / 2).translate(0, 0, head / 2), m);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(long * 0.13, thin * 0.5, 12, 64), m);
  g.add(shaft, tip, ring);
  g.userData.long = long;
  g.visible = false;
  return g;
}

start().catch((e) => {
  console.error(e);
  document.body.append(el("p", { style: "padding:40px;text-align:center" as never }, t("unknown")));
});
