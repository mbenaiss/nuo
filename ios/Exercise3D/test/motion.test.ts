import { expect, test } from "bun:test";
import { BOTTOM, DOWN, lift, PHASES, STEP_TIMES, stepAt, TOP, TOTAL, UP } from "../src/motion";

test("a repetition goes up, holds, comes down slower and rests, without a jump", () => {
  expect(lift(0)).toEqual({ amount: 0, phase: "up" });
  expect(lift(UP + TOP / 2)).toEqual({ amount: 1, phase: "top" });
  expect(lift(TOTAL - BOTTOM / 2)).toEqual({ amount: 0, phase: "bottom" });
  expect(DOWN).toBeGreaterThan(UP);
  for (let t = 0; t < TOTAL; t += 0.01) expect(Math.abs(lift(t + 0.01).amount - lift(t).amount)).toBeLessThan(0.02);
});

test("time runs on from one repetition to the next, and backwards", () => {
  expect(lift(TOTAL + 0.8).amount).toBeCloseTo(lift(0.8).amount);
  expect(lift(-0.25).phase).toBe("bottom");
});

test("the phases cover the repetition", () => {
  expect(PHASES[0]!.from).toBe(0);
  expect(PHASES.at(-1)!.to).toBe(TOTAL);
  for (let i = 1; i < PHASES.length; i++) expect(PHASES[i]!.from).toBe(PHASES[i - 1]!.to);
});

test("tapping a step shows that step", () => {
  STEP_TIMES.forEach((time, step) => expect(stepAt(time)).toBe(step as 0 | 1 | 2 | 3));
});
