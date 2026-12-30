import type { Object3D } from "three";
import type { ExerciseId } from "./exercises";
import type { ExerciseMeta, Grid, Vec3 } from "./pack";
import { Quaternion, Vector3 } from "three";

/** Computed poses to mix, and how much of each. */
export interface Mix {
  poses: number[];
  weights: number[];
  /** The same for the joints, when the person has fewer poses than the machine has places. */
  joints?: Mix;
}

export type Joints = Record<string, number[]>;
export type Groups = Record<string, Object3D>;

/**
 * How an exercise moves: `setting` is what the person adjusts (seat position in metres, backrest angle in degrees),
 * `amount` how far up the repetition is.
 */
export interface Rig {
  /** The setting for the option chosen on the screen. */
  setting(option: number): number;
  mix(setting: number, amount: number): Mix;
  move(groups: Groups, setting: number, amount: number, joints: Joints, meta: ExerciseMeta): void;
  dumbbells: boolean;
}

/** Four neighbours of a grid of poses, `along` of them for each value of the setting. */
export function between(row: number, rows: number, amount: number, along: number): Mix {
  const x = Math.min(rows - 1, Math.max(0, row));
  const i = Math.floor(x + 1e-3);
  const f = x - i;
  const y = Math.min(along - 1.0001, Math.max(0, amount * (along - 1)));
  const j = Math.floor(y);
  const h = y - j;
  const first = i * along + j;
  if (f < 1e-3) return { poses: [first, first + 1], weights: [1 - h, h] };
  return { poses: [first, first + 1, first + along, first + along + 1], weights: [(1 - f) * (1 - h), (1 - f) * h, f * (1 - h), f * h] };
}

const RAIL = (27 * Math.PI) / 180;
/** Direction of the leg press rails, from the plate to the back. */
export const RAIL_UP: Vec3 = [0, Math.sin(RAIL), -Math.cos(RAIL)];
/** Where the sled stops with the legs almost straight, in metres along the rails. */
const SLED_TOP = 0.33;
const FIRST_POSE = -0.12;
const POSE_STEP = 0.03;

export const sledAt = (seat: number, amount: number) => seat + (SLED_TOP - seat) * amount;

const legPress: Rig = {
  dumbbells: false,
  setting: (notch) => -0.09 + 0.03 * (notch - 1),
  mix(seat, amount) {
    const x = Math.min(14.9999, Math.max(0, (sledAt(seat, amount) - FIRST_POSE) / POSE_STEP));
    const i = Math.floor(x);
    return { poses: [i, i + 1], weights: [1 - (x - i), x - i] };
  },
  move(groups, seat, amount) {
    const sled = sledAt(seat, amount);
    for (const name of ["sled", "lever"]) groups[name]!.position.set(RAIL_UP[0] * sled, RAIL_UP[1] * sled, RAIL_UP[2] * sled);
    groups.stack!.position.y = Math.max(0, sled - seat);
  },
};

/** Poses are computed every 15° of the backrest, 8 along the movement for each. */
const ANGLE_STEP = 15;
const ALONG = 8;
const BAR = new Vector3(1, 0, 0);

const inclinePress: Rig = {
  dumbbells: true,
  setting: (angle) => angle,
  mix: (angle, amount) => between(angle / ANGLE_STEP, 5, amount, ALONG),
  move(groups, angle, _amount, joints, meta) {
    const [, y, z] = meta.points.piv!;
    const r = (angle * Math.PI) / 180;
    const back = groups.back!;
    back.rotation.x = r;
    back.position.set(0, y - (y * Math.cos(r) - z * Math.sin(r)), z - (y * Math.sin(r) + z * Math.cos(r)));
    for (const side of ["dbL", "dbR"]) {
      const [px, py, pz, dx, dy, dz] = joints[side] as [number, number, number, number, number, number];
      groups[side]!.position.set(px, py, pz);
      groups[side]!.quaternion.copy(new Quaternion().setFromUnitVectors(BAR, new Vector3(dx, dy, dz).normalize()));
    }
  },
};

/** Which row of the grid a setting is on, between two of them. */
export function rowOf(settings: number[], value: number): number {
  const last = settings.length - 1;
  for (let i = 0; i < last; i++) {
    const [low, high] = [settings[i]!, settings[i + 1]!];
    if (value <= high || i === last - 1) return i + Math.min(1, Math.max(0, (value - low) / (high - low)));
  }
  return 0;
}

/** Turns a group about its pivot, then moves it. */
function place(group: Object3D, [tx, ty, tz, x, y, z, w]: number[], [px, py, pz]: Vec3) {
  group.quaternion.set(x!, y!, z!, w!).normalize();
  const p = new Vector3(px, py, pz);
  group.position.copy(p).add(new Vector3(tx, ty, tz)).sub(p.clone().applyQuaternion(group.quaternion));
}

/** Everything else: poses, groups of the machine and points all come from the model, on one grid. */
function onGrid(grid: Grid): Rig {
  const { settings, steps } = grid;
  return {
    dumbbells: false,
    setting: (option) => option,
    mix(setting, amount) {
      const whole = between(rowOf(settings, setting), settings.length, amount, steps);
      return grid.still ? { ...between(0, 1, amount, steps), joints: whole } : whole;
    },
    move(groups, _setting, _amount, joints) {
      for (const name in groups) {
        const placed = joints[`group ${name}`];
        if (placed) place(groups[name]!, placed, grid.pivots[name] ?? [0, 0, 0]);
      }
    },
  };
}

export function rigOf(id: ExerciseId, meta: ExerciseMeta): Rig {
  if (meta.grid) return onGrid(meta.grid);
  return id === "leg-press" ? legPress : inclinePress;
}

/** Where a named point is: it moves with the pose, follows a group, or stays. */
export function pointOf(name: string, joints: Joints, meta: ExerciseMeta): Vec3 {
  const moving = joints[name];
  if (moving) return moving.slice(0, 3) as Vec3;
  const point = meta.points[name];
  if (!point) throw new Error(`point ${name} is unknown`);
  const group = meta.grid?.on[name];
  const placed = group && joints[`group ${group}`];
  return placed ? [point[0] + placed[0]!, point[1] + placed[1]!, point[2] + placed[2]!] : point;
}
