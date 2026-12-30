import { beforeAll, describe, expect, test } from "bun:test";
import { join } from "node:path";
import { exercise, type ExerciseId } from "../src/exercises";
import { type BodyMeta, type ExerciseMeta, Pack, type PackSource } from "../src/pack";

// The data files the app ships, read the way the page reads them.
const resources = join(import.meta.dir, "..", "..", "Nuo", "Resources", "Exercise3D");
const packs: Record<string, PackSource<unknown>> = {};
const IDS: ExerciseId[] = ["leg-press", "incline-dumbbell-press"];

beforeAll(async () => {
  for (const name of ["body", ...IDS]) {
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

for (const id of IDS) {
  describe(id, () => {
    test("has a pose with its joints for each step of the movement", async () => {
      const { pack, source } = await read<ExerciseMeta>(id);
      const body = (packs.body as PackSource<BodyMeta>).meta;
      const points = body.layers.reduce((sum, [, , count]) => sum + count, 0);
      const poses = [pack.meta.joints.length, 3, points];
      expect([source.head["poses.low"]![2], source.head["poses.high"]![2]]).toEqual([poses, poses]);
      for (const joints of pack.meta.joints) expect(Object.keys(joints).sort()).toEqual(Object.keys(pack.meta.joints[0]!).sort());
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
