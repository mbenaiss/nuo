import type { Exercise, Labels, Mark, SettingKind, Spot } from "./exercises";
import { KNEE_ANGLES } from "./exercises/leg-press";
import type { Phase } from "./motion";
import type { ExerciseMeta, Vec3 } from "./pack";
import { type Joints, RAIL_UP, rowOf, sledAt } from "./rigs";
import type { Stage } from "./stage";

/** What the overlay draws depends on. */
export interface Moment {
  tab: "move" | "settings" | "muscles";
  setting: SettingKind;
  option: number;
  /** Seat position or backrest angle being shown, on its way to the chosen option. */
  value: number;
  amount: number;
  phase: Phase;
}

const ORANGE = "#ff7a3d";
const TONES = { good: "#34c17a", bad: "#ff7a70", plain: ORANGE } as const;

const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: Vec3): Vec3 => {
  const length = Math.hypot(...a);
  return [a[0] / length, a[1] / length, a[2] / length];
};

/** The angle at a joint, in degrees. */
export function angleBetween(a: Vec3, joint: Vec3, b: Vec3): number {
  return (Math.acos(Math.min(1, Math.max(-1, dot(unit(sub(a, joint)), unit(sub(b, joint)))))) * 180) / Math.PI;
}

/** Angles, arrows and names written over the 3D view, following it. */
export class Overlay {
  private readonly names = new Map<string, HTMLElement>();
  private shown = new Set<string>();
  private shapes = "";
  private width = 1;
  private height = 1;
  private bottom = 1;
  private top = 0;
  /** Path of the left hand (or what moves) for the chosen setting. */
  private path: { option: number; points: Vec3[] } | null = null;

  constructor(
    private readonly stage: Stage,
    private readonly exercise: Exercise,
    private readonly meta: ExerciseMeta,
    private readonly labels: Labels,
    private readonly svg: SVGElement,
    private readonly layer: HTMLElement,
  ) {}

  /** `top`: under the view buttons, where names stop. */
  resize(width: number, height: number, top: number, bottom: number) {
    this.width = width;
    this.height = height;
    this.bottom = bottom;
    this.top = top;
    this.svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  }

  draw(moment: Moment) {
    this.shown = new Set();
    this.shapes = "";
    if (moment.tab !== "muscles") {
      if (this.meta.grid) this.marks(moment);
      else if (this.exercise.id === "leg-press") this.legPress(moment);
      else this.inclinePress(moment);
    }
    this.svg.innerHTML = this.shapes;
    for (const [name, element] of this.names) if (!this.shown.has(name)) element.style.display = "none";
  }

  private joint(name: string): Vec3 {
    return this.stage.joints[name]!.slice(0, 3) as Vec3;
  }

  private point(name: string): Vec3 {
    return this.meta.points[name]!;
  }

  private legPress({ tab, setting, option, value, amount, phase }: Moment) {
    const [hip, knee, ankle] = [this.joint("hipL"), this.joint("kneeL"), this.joint("ankL")];
    const settings = tab === "settings";
    if (!settings || setting === "seat") {
      const tone = settings ? this.exercise.verdict(option).tone : "plain";
      const at = add(knee, [0.075, 0, 0]);
      // The number the verdict under the view gives, which rounding could contradict by one degree.
      const degrees = settings ? KNEE_ANGLES[option - 1]! : Math.round(angleBetween(hip, knee, ankle));
      this.arc(at, sub(hip, knee), sub(ankle, knee), 0.15, TONES[tone], 0.3);
      this.name("knee", at, `${degrees}°`, `big ${tone}`, 0, -34);
    }
    if (!settings) {
      if (phase === "end" || phase === "start") return;
      const start = add([0.4, 0.3, -0.02], RAIL_UP, sledAt(value, amount));
      const end = add(start, RAIL_UP, 0.3);
      if (phase === "go") this.arrow(start, end, ORANGE);
      else this.arrow(end, start, "#fff");
    } else if (setting === "seat") {
      this.pointer("lever", add(add(this.point("lever"), [0, 0.03, 0.16]), RAIL_UP, sledAt(value, amount)), this.labels.seatLever, -50, 62);
    } else if (setting === "load") {
      this.pointer("pin", this.point("pin"), this.labels.pin, 0, -58);
    } else if (setting === "feet") {
      this.pointer("heel", add(ankle, [0, -0.075, 0.06]), this.labels.heelDown, -46, 62);
      for (const side of ["L", "R"]) this.line(add(this.joint(`knee${side}`), [0, 0.03, 0.02]), add(this.joint(`ank${side}`), [0, 0.15, 0]), "#fff", 2.5, "1 7");
    }
  }

  private inclinePress({ tab, setting, option, value, amount, phase }: Moment) {
    if (tab === "move") {
      this.dumbbellPath(option);
      if (phase === "end" || amount >= 0.55) return;
      const [elbow, wrist] = [this.joint("elL"), this.joint("wrL")];
      this.line(elbow, wrist, "#fff", 3);
      if (amount < 0.12) this.name("forearm", add(elbow, sub(wrist, elbow), 0.5), this.labels.forearm, "", 40, 84);
    } else if (setting === "angle") {
      const tone = this.exercise.verdict(option).tone;
      const [, y, z] = this.point("piv");
      const hinge: Vec3 = [0.17, y + 0.035, z];
      const angle = (value * Math.PI) / 180;
      const towards = (a: number): Vec3 => [0, Math.sin(a), -Math.cos(a)];
      if (value > 1) this.arc(hinge, towards(0), towards(angle), 0.62, TONES[tone], 0.22);
      else this.line(hinge, add(hinge, towards(0), 0.7), TONES[tone], 3);
      this.name("angle", add(hinge, towards(angle / 2), 0.74), `${Math.round(value)}°`, `big ${tone}`, 0, value < 8 ? 26 : 0);
    } else if (setting === "pin") {
      this.pointer("pin", this.point("pin"), this.labels.pin, 0, 62);
    } else if (setting === "feet") {
      this.pointer("foot", add(this.joint("ankL"), [0, -0.06, 0.1]), this.labels.footFlat, -30, -70);
    }
  }

  /** The exercises of the shared kind: what to draw is written with their texts. */
  private marks({ tab, setting, option, value, amount, phase }: Moment) {
    const grid = this.meta.grid!;
    if (tab === "move") {
      if (this.exercise.path) {
        // The nearest computed row: the setting rarely falls between two of them.
        this.drawPath(this.exercise.path, option, Math.round(rowOf(grid.settings, value)) * grid.steps, grid.steps);
        const points = this.path!.points;
        if (phase === "go") this.head(points.at(-2)!, points.at(-1)!, ORANGE);
        else if (phase === "back") this.head(points[1]!, points[0]!, "#fff");
      }
      if (amount < 0.12 && phase !== "end") for (const mark of this.exercise.cues ?? []) this.mark(mark, "#fff", value);
      return;
    }
    const chosen = this.exercise.settings.find(({ kind }) => kind === setting);
    const colour = chosen?.text ? "#fff" : TONES[this.exercise.verdict(option).tone];
    for (const mark of chosen?.marks ?? []) this.mark(mark, colour, value);
  }

  private mark(mark: Mark, colour: string, value: number) {
    if (mark.draw === "pointer") {
      this.pointer(mark.text, this.spot(mark.at), mark.text, mark.dx, mark.dy);
    } else if (mark.draw === "line") {
      this.line(this.spot(mark.from), this.spot(mark.to), colour, mark.dashed ? 2.5 : 4, mark.dashed ? "1 7" : "");
    } else if (mark.draw === "dot") {
      const [x, y] = this.project(this.spot(mark.at));
      this.shapes += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" fill="${colour}" stroke="#fff" stroke-width="2"/>`;
    } else {
      const hinge = this.spot(mark.at);
      const angle = ((90 - value) * Math.PI) / 180;
      const towards = (a: number): Vec3 => [0, Math.sin(a), -Math.cos(a)];
      this.arc(hinge, towards(0), towards(angle), 0.5, colour, 0.22);
      const tone = Object.keys(TONES).find((key) => TONES[key as keyof typeof TONES] === colour);
      this.name("lean", add(hinge, towards(angle / 2), 0.62), `${Math.round(90 - value)}°`, `big ${tone}`, 0, 0);
    }
  }

  private spot(spot: Spot): Vec3 {
    if (Array.isArray(spot)) return spot;
    const { at, by } = typeof spot === "string" ? { at: spot, by: [0, 0, 0] as Vec3 } : spot;
    const mirrored = at.startsWith("-");
    const [x, y, z] = add(this.stage.pointAt(mirrored ? at.slice(1) : at), by);
    return [mirrored ? -x : x, y, z];
  }

  private dumbbellPath(angle: number) {
    this.drawPath("dbL", angle, (angle / 15) * 8, 8);
  }

  private drawPath(name: string, option: number, first: number, steps: number) {
    if (this.path?.option !== option) this.path = { option, points: this.meta.joints.slice(first, first + steps).map((joints: Joints) => joints[name]!.slice(0, 3) as Vec3) };
    const points = this.path.points.map((p) => this.pair(p)).join(" ");
    this.shapes += `<polyline points="${points}" fill="none" stroke="${ORANGE}" stroke-opacity=".75" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 9"/>`;
  }

  private project(point: Vec3) {
    return this.stage.project(point, this.width, this.height);
  }

  private pair(point: Vec3): string {
    const [x, y] = this.project(point);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }

  /** A slice between two directions around a joint. */
  private arc(joint: Vec3, a: Vec3, b: Vec3, radius: number, colour: string, opacity: number) {
    const [from, to] = [unit(a), unit(b)];
    const angle = Math.acos(Math.min(1, Math.max(-1, dot(from, to))));
    const edge = Array.from({ length: 25 }, (_, i) => {
      const k = i / 24;
      const direction = add([0, 0, 0], from, Math.sin((1 - k) * angle) / Math.sin(angle));
      return this.pair(add(joint, add(direction, to, Math.sin(k * angle) / Math.sin(angle)), radius));
    });
    const centre = this.pair(joint);
    this.shapes +=
      `<polygon points="${centre} ${edge.join(" ")}" fill="${colour}" fill-opacity="${opacity}"/>` +
      `<polygon points="${centre} ${edge.join(" ")}" fill="none" stroke="${colour}" stroke-width="2.75" stroke-linejoin="round"/>`;
  }

  private line(from: Vec3, to: Vec3, colour: string, width: number, dash = "") {
    this.shapes += `<polyline points="${this.pair(from)} ${this.pair(to)}" stroke="${colour}" stroke-width="${width}" stroke-linecap="round"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`;
  }

  private arrow(from: Vec3, to: Vec3, colour: string) {
    const [x0, y0] = this.project(from);
    const [x, y] = this.project(to);
    const direction = Math.atan2(y - y0, x - x0);
    const barb = (turn: number) => `${(x - 13 * Math.cos(direction + turn)).toFixed(1)},${(y - 13 * Math.sin(direction + turn)).toFixed(1)}`;
    this.shapes +=
      `<g fill="none" stroke="${colour}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">` +
      `<polyline points="${x0},${y0} ${x},${y}"/><polyline points="${barb(0.55)} ${x},${y} ${barb(-0.55)}"/></g>`;
  }

  /** The tip of an arrow at the end of a path. */
  private head(before: Vec3, tip: Vec3, colour: string) {
    const [x0, y0] = this.project(before);
    const [x, y] = this.project(tip);
    const direction = Math.atan2(y - y0, x - x0);
    const barb = (turn: number) => `${(x - 14 * Math.cos(direction + turn)).toFixed(1)},${(y - 14 * Math.sin(direction + turn)).toFixed(1)}`;
    this.shapes += `<polyline points="${barb(0.6)} ${x.toFixed(1)},${y.toFixed(1)} ${barb(-0.6)}" fill="none" stroke="${colour}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  }

  /** A name linked by a line to what it is about. */
  private pointer(key: string, point: Vec3, text: string, dx: number, dy: number) {
    const [x, y] = this.project(point);
    const [nameX, nameY] = this.name(key, point, text, "", dx, dy);
    this.shapes +=
      `<line x1="${x}" y1="${y}" x2="${nameX}" y2="${nameY}" stroke="#fff" stroke-width="2"/>` +
      `<circle cx="${x}" cy="${y}" r="5" fill="#ff6a2b" stroke="#fff" stroke-width="2"/>`;
  }

  /** Writes a name near a point, kept between the views and the panel; returns where its middle ended up. */
  private name(key: string, point: Vec3, text: string, style: string, dx: number, dy: number): [number, number] {
    let element = this.names.get(key);
    if (!element) {
      element = document.createElement("div");
      this.layer.append(element);
      this.names.set(key, element);
    }
    this.shown.add(key);
    if (element.textContent !== text) element.textContent = text;
    element.className = `name ${style}`;
    element.style.display = "";
    const [x, y] = this.project(point);
    const width = element.offsetWidth;
    const left = Math.min(this.width - width - 8, Math.max(8, x + dx - width / 2));
    const top = Math.max(this.top, Math.min(this.bottom - 40, y + dy - 16));
    element.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
    return [left + width / 2, top + 16];
  }
}
