import * as THREE from "three";
import { dark } from "./shapes";
import { number } from "./strings";

/** The size of what is shown, drawn around it on the sides the camera sees. */
export function dimensions(tag: (node: HTMLElement) => void) {
  const group = new THREE.Group();
  const lines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: dark ? 0xff8a55 : 0xd9541a }));
  lines.frustumCulled = false;
  group.add(lines);
  const labels = [0, 1, 2].map(() => {
    const node = Object.assign(document.createElement("div"), { className: "tag panel size" });
    tag(node);
    return { node, from: new THREE.Vector3(), to: new THREE.Vector3(), at: new THREE.Vector3() };
  });
  let box = new THREE.Box3();
  let drawn = "";

  /** How far the lines stand from the part. */
  const gap = () => Math.max(5, box.getSize(new THREE.Vector3()).length() * 0.07);

  function draw(right: boolean, front: boolean) {
    const [low, high] = [box.min, box.max];
    const off = gap();
    const tick = off * 0.22;
    const near = front ? low.y : high.y;
    const [side, other] = right ? [high.x, low.x] : [low.x, high.x];
    const [y, x, away] = [near + (front ? -off : off), side + (right ? off : -off), other + (right ? -off : off)];
    const v = (a: number, b: number, c: number) => new THREE.Vector3(a, b, c);
    const ends = [
      [v(low.x, y, low.z), v(high.x, y, low.z), v(0, near - y, 0), v(0, 1, 0)],
      [v(x, low.y, low.z), v(x, high.y, low.z), v(side - x, 0, 0), v(1, 0, 0)],
      [v(away, near, low.z), v(away, near, high.z), v(other - away, 0, 0), v(1, 0, 0)],
    ] as const;
    const at: number[] = [];
    const line = (a: THREE.Vector3, b: THREE.Vector3) => at.push(...a.toArray(), ...b.toArray());
    ends.forEach(([a, b, back, across], k) => {
      line(a, b);
      const along = b.clone().sub(a).normalize();
      for (const [p, way] of [[a, 1], [b, -1]] as const) {
        // From the part to the line, then an arrow.
        line(p.clone().addScaledVector(back, 0.85), p.clone().addScaledVector(back, -0.25));
        for (const s of [-1, 1]) line(p, p.clone().addScaledVector(along, way * tick).addScaledVector(across, s * tick * 0.4));
      }
      Object.assign(labels[k]!, { from: a, to: b, at: a.clone().add(b).multiplyScalar(0.5) });
      labels[k]!.node.textContent = `${number(a.distanceTo(b), 1)} mm`;
    });
    lines.geometry.dispose();
    lines.geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  }

  return {
    group,
    gap,
    /** What is measured. */
    around(next: THREE.Box3) {
      box = next.clone();
      drawn = "";
    },
    place(camera: THREE.Camera, on: boolean) {
      group.visible = on && !box.isEmpty();
      for (const l of labels) l.node.hidden = !group.visible;
      if (!group.visible) return;
      const middle = box.getCenter(new THREE.Vector3());
      const [right, front] = [camera.position.x >= middle.x, camera.position.y <= middle.y];
      if (drawn !== `${right}${front}`) draw(right, front);
      drawn = `${right}${front}`;
      const onScreen = (p: THREE.Vector3) => {
        const q = p.clone().project(camera);
        return [((q.x + 1) / 2) * innerWidth, ((1 - q.y) / 2) * innerHeight] as const;
      };
      for (const l of labels) {
        const [a, b, c] = [onScreen(l.from), onScreen(l.to), onScreen(l.at)];
        // Seen end on, a line says nothing.
        l.node.hidden = Math.hypot(a[0] - b[0], a[1] - b[1]) < 18;
        l.node.style.left = `${c[0]}px`;
        l.node.style.top = `${c[1]}px`;
      }
    },
  };
}
