/**
 * What a push does to something that stands on a table: hold, slide, or tip over an edge of its foot. Shared by the
 * report and by the page the user tries the part on. Millimetres, seconds, kilograms; a force in kgf, what a kilogram
 * weighs. The part and what it carries move as one.
 */
type Vec = [number, number, number];

export interface Standing {
  mass: number;
  center: Vec;
  /** kg·mm², about the centre of mass. */
  inertia: number;
  /** Convex, counterclockwise. */
  foot: [number, number][];
  floor: number;
}

/** Plastic on wood. */
export const FRICTION = 0.35;
const G = 9810;
const DAMPING = 0.6;

interface Edge {
  at: [number, number];
  /** Level, away from the foot. */
  out: [number, number];
}

function edges(foot: Standing["foot"]): Edge[] {
  return foot.flatMap((a, i) => {
    const b = foot[(i + 1) % foot.length]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return l > 0.01 ? [{ at: a, out: [(b[1] - a[1]) / l, (a[0] - b[0]) / l] as [number, number] }] : [];
  });
}

/** How far a point is beyond the edge, and above the floor. */
const across = (s: Standing, e: Edge, p: Vec): [number, number] => [(p[0] - e.at[0]) * e.out[0] + (p[1] - e.at[1]) * e.out[1], p[2] - s.floor];

/** Turning effect of a force of 1 kgf along `push` at `p`, outward over the edge, once leaned by `angle`. */
function lever(s: Standing, e: Edge, p: Vec, push: Vec, angle: number): number {
  const [u, z] = across(s, e, p);
  const [c, n] = [Math.cos(angle), Math.sin(angle)];
  return (push[0] * e.out[0] + push[1] * e.out[1]) * (z * c - u * n) - push[2] * (u * c + z * n);
}

export interface Verdict {
  /** The smallest push that moves it, in kgf. */
  force: number;
  how: "tips" | "slides" | "holds";
}

/** What moves it first when pushed at `p` along `push` (a unit vector). */
export function limit(s: Standing, p: Vec, push: Vec): Verdict {
  let tips = Infinity;
  for (const e of edges(s.foot)) {
    const inside = -across(s, e, s.center)[0];
    if (inside <= 0) return { force: 0, how: "tips" };
    const turn = lever(s, e, p, push, 0);
    if (turn > 1e-6) tips = Math.min(tips, (s.mass * inside) / turn);
  }
  const level = Math.hypot(push[0], push[1]);
  const grip = level + FRICTION * push[2];
  const slides = level > 1e-6 && grip > 1e-6 ? (FRICTION * s.mass) / grip : Infinity;
  if (tips === Infinity && slides === Infinity) return { force: Infinity, how: "holds" };
  return tips <= slides ? { force: tips, how: "tips" } : { force: slides, how: "slides" };
}

/** The direction that needs the least force at this point: what a clumsy hand does. */
export function weakest(s: Standing, p: Vec): { push: Vec; verdict: Verdict } {
  let best: { push: Vec; verdict: Verdict } | undefined;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * 2 * Math.PI;
    const push: Vec = [Math.cos(a), Math.sin(a), 0];
    const verdict = limit(s, p, push);
    // Tipping is what matters: a slide is only told when nothing tips.
    const rank = (v: Verdict) => v.force + (v.how === "tips" ? 0 : 1e6);
    if (!best || rank(verdict) < rank(best.verdict)) best = { push, verdict };
  }
  return best!;
}

export interface Motion {
  /** The edge it turns over, once it leans. */
  edge?: Edge;
  angle: number;
  speed: number;
  slide: [number, number];
  slideSpeed: [number, number];
  /** It lies on its side. */
  down: boolean;
}

export const still = (): Motion => ({ angle: 0, speed: 0, slide: [0, 0], slideSpeed: [0, 0], down: false });

/** The angle at which something other than the edge touches the table. */
export function restAngle(s: Standing, e: Edge, points: ArrayLike<number>): number {
  let height = 0;
  for (let i = 2; i < points.length; i += 3) height = Math.max(height, points[i]! - s.floor);
  let rest = Math.PI;
  for (let i = 0; i < points.length; i += 3) {
    const [u, z] = across(s, e, [points[i]!, points[i + 1]!, points[i + 2]!]);
    // Near the edge, a rounded foot only rolls.
    if (z < 0.01 * height || Math.hypot(u, z) < 0.15 * height) continue;
    rest = Math.min(rest, Math.atan2(z, u));
  }
  return rest;
}

/** Moves on by `dt` seconds under a push of `force` kgf. */
export function step(s: Standing, m: Motion, points: ArrayLike<number>, p: Vec, push: Vec, force: number, dt: number): Motion {
  const next: Motion = { ...m };
  if (!next.edge && force > 0) {
    let most = 0;
    for (const e of edges(s.foot)) {
      const turn = force * lever(s, e, p, push, 0) + s.mass * across(s, e, s.center)[0];
      if (turn > most) {
        most = turn;
        next.edge = e;
      }
    }
  }
  if (next.edge && !next.down) {
    const e = next.edge;
    const [u, z] = across(s, e, s.center);
    const weight = s.mass * (u * Math.cos(next.angle) + z * Math.sin(next.angle));
    const inertia = s.inertia + s.mass * (u * u + z * z);
    next.speed += ((G * (weight + force * lever(s, e, p, push, next.angle))) / inertia) * dt;
    next.speed *= 1 - DAMPING * dt;
    next.angle += next.speed * dt;
    const rest = restAngle(s, e, points);
    if (next.angle >= rest) {
      next.angle = rest;
      next.speed = next.speed > 1 ? -0.2 * next.speed : 0;
      if (!next.speed) next.down = true;
    } else if (next.angle <= 0) {
      next.angle = 0;
      next.speed = Math.abs(next.speed) > 0.15 ? -0.25 * next.speed : 0;
      if (!next.speed) delete next.edge;
    }
  }
  const pushed: [number, number] = next.angle > 0.35 ? [0, 0] : [push[0] * force, push[1] * force];
  const normal = Math.max(0, s.mass - push[2] * force);
  const speed = Math.hypot(...next.slideSpeed);
  const pull = Math.hypot(...pushed);
  if (speed > 1 || pull > FRICTION * normal) {
    const along = speed > 1 ? next.slideSpeed.map((v) => v / speed) : pushed.map((v) => v / (pull || 1));
    for (const k of [0, 1] as const) {
      const before = next.slideSpeed[k];
      const after = before + ((G * (pushed[k] - along[k]! * FRICTION * normal)) / s.mass) * dt;
      // Friction stops it, and never sends it back.
      next.slideSpeed = next.slideSpeed.map((v, i) => (i === k ? (pull <= FRICTION * normal && before * after < 0 ? 0 : after) : v)) as [number, number];
    }
  } else next.slideSpeed = [0, 0];
  next.slide = [next.slide[0] + next.slideSpeed[0] * dt, next.slide[1] + next.slideSpeed[1] * dt];
  return next;
}
