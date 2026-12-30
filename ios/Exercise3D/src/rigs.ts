import type { Object3D } from "three";
import type { ExerciseId } from "./exercises";
import type { ExerciseMeta, Vec3 } from "./pack";
import { Quaternion, Vector3 } from "three";

/** Computed poses to mix, and how much of each. */
export interface Mix {
  poses: number[];
  weights: number[];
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
  mix(angle, amount) {
    const x = Math.min(3.9999, angle / ANGLE_STEP);
    const i = Math.floor(x);
    const f = x - i;
    const y = Math.min(ALONG - 1.0001, Math.max(0, amount * (ALONG - 1)));
    const j = Math.floor(y);
    const h = y - j;
    const first = i * ALONG + j;
    if (f < 1e-3) return { poses: [first, first + 1], weights: [1 - h, h] };
    return { poses: [first, first + 1, first + ALONG, first + ALONG + 1], weights: [(1 - f) * (1 - h), (1 - f) * h, f * (1 - h), f * h] };
  },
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

export const RIGS: Record<ExerciseId, Rig> = { "leg-press": legPress, "incline-dumbbell-press": inclinePress };
