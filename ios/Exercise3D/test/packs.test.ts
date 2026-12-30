import { beforeAll, describe, expect, test } from "bun:test";
import { join } from "node:path";
import { exercise, EXERCISE_IDS, type Mark, type Spot } from "../src/exercises";

import { type BodyMeta, type ExerciseMeta, Pack, type PackSource } from "../src/pack";
import { pointOf, rigOf } from "../src/rigs";

// The data files the app ships, read the way the page reads them.
const resources = join(import.meta.dir, "..", "..", "Nuo", "Resources", "Exercise3D");
const packs: Record<string, PackSource<unknown>> = {};

beforeAll(async () => {
  for (const name of ["body", ...EXERCISE_IDS]) {
    const script = await Bun.file(join(resources, `exercise-3d-${name}.js`)).text();
    new Function("window", script)({ nuoPacks: packs });
  }
});

/** Opens a pack and reads every array it announces. */
async function read<Meta>(name: string) {
  const source = packs[name] as PackSource<Meta>;
  const pack = await Pack.open(source);
  for (const [array, [, , shape]] of Object.entries(source.head)) {
    expect(pack.array(array).length, array).toBe(shape.reduce((a, b) => a * b, 1));
  }
  for (const picture of Object.keys(source.pictures)) expect(pack.picture(picture)).toStartWith("data:image/");
  return { pack, source };
}

test("the body's layers follow one another and cover all its points", async () => {
  const { pack } = await read<BodyMeta>("body");
  let next = 0;
  for (const [, first, count] of pack.meta.layers) {
    expect(first).toBe(next);
    next += count;
  }
  expect(pack.meta.layers.map(([name]) => name)).toEqual(expect.arrayContaining(["body", "tee", "shorts", "shoes", "hair", "eyes"]));
});

for (const id of EXERCISE_IDS) {
  describe(id, () => {
    test("has a pose with its joints for each step of the movement", async () => {
      const { pack, source } = await read<ExerciseMeta>(id);
      const body = (packs.body as PackSource<BodyMeta>).meta;
      const points = body.layers.reduce((sum, [, , count]) => sum + count, 0);
      const { grid, joints: places } = pack.meta;
      if (grid) expect(places.length).toBe(grid.settings.length * grid.steps);
      const poses = [grid?.still ? grid.steps : places.length, 3, points];
      expect([source.head["poses.low"]![2], source.head["poses.high"]![2]]).toEqual([poses, poses]);
      for (const joints of pack.meta.joints) expect(Object.keys(joints).sort()).toEqual(Object.keys(pack.meta.joints[0]!).sort());
    });

    test("has every point its drawings show, and a place for each group of its machine", () => {
      const { meta } = packs[id] as PackSource<ExerciseMeta>;
      const { grid } = meta;
      if (!grid) return;
      const { cues = [], settings, path, options, initial } = exercise(id, "fr");
      const joints = meta.joints[0]!;
      const spots = [...cues, ...settings.flatMap(({ marks = [] }) => marks)].flatMap((mark: Mark): Spot[] => (mark.draw === "line" ? [mark.from, mark.to] : [mark.at]));
      for (const spot of spots) {
        if (!Array.isArray(spot)) expect(() => pointOf((typeof spot === "string" ? spot : spot.at).replace("-", ""), joints, meta)).not.toThrow();
      }
      if (path) expect(joints[path]).toBeDefined();
      for (const [from, to] of grid.links) for (const end of [from, to]) expect(() => pointOf(end, joints, meta)).not.toThrow();
      const moving = new Set(meta.parts.machine!.map((part) => part.split("|")[0]!));
      for (const name of Object.keys(joints).filter((key) => key.startsWith("group "))) expect(moving, name).toContain(name.slice(6));
      for (const { at } of options) {
        expect(at).toBeGreaterThanOrEqual(grid.settings[0]! - 1e-6);
        expect(at).toBeLessThanOrEqual(grid.settings.at(-1)! + 1e-6);
      }
      // The poses mixed for each option exist, and their weights add up to one.
      const rig = rigOf(id, meta);
      for (const { value, at } of options) {
        for (const amount of [0, 0.37, 1]) {
          const mix = rig.mix(at!, amount);
          for (const { poses, weights } of [mix, mix.joints ?? mix]) {
            expect(weights.reduce((sum, w) => sum + w, 0)).toBeCloseTo(1);
            for (const pose of poses) expect(meta.joints[pose], `${value}`).toBeDefined();
          }
          if (grid.still) for (const pose of mix.poses) expect(pose).toBeLessThan(grid.steps);
        }
      }
      expect(options.some(({ value }) => value === initial)).toBe(true);
    });
  });
}

test("the machine has the points the drawings show, and enough poses for each backrest angle", async () => {
  const press = packs["leg-press"] as PackSource<ExerciseMeta>;
  expect(Object.keys(press.meta.points)).toEqual(expect.arrayContaining(["lever", "pin"]));
  const bench = packs["incline-dumbbell-press"] as PackSource<ExerciseMeta>;
  expect(bench.meta.points.piv).toBeDefined();
  expect(bench.meta.joints.length % exercise("incline-dumbbell-press", "fr").options.length).toBe(0);
});

test("every exercise has its small picture for the lists", async () => {
  for (const id of EXERCISE_IDS) {
    const picture = await Bun.file(join(resources, `exercise-3d-${id}.jpg`)).bytes();
    expect([...picture.subarray(0, 3)], id).toEqual([0xff, 0xd8, 0xff]);
    expect(picture.length, id).toBeLessThan(40_000);
  }
});
