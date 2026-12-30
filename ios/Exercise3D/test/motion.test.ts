import { expect, test } from "bun:test";
import { EFFORT, SLOW, Tempo, TOTAL } from "../src/motion";

type Span = { to: number };

for (const [name, tempo] of [["a push", new Tempo()], ["a squat", new Tempo(true)]] as const) {
  test(`${name}: a repetition goes, holds, comes back and rests, without a jump`, () => {
    const [go, end, back, start] = tempo.phases as unknown as [Span, Span, Span, Span];
    expect(tempo.at(0)).toEqual({ amount: 0, phase: "go" });
    expect(tempo.at((go.to + end.to) / 2)).toEqual({ amount: 1, phase: "end" });
    expect(tempo.at((back.to + start.to) / 2)).toEqual({ amount: 0, phase: "start" });
    for (let t = 0; t < TOTAL; t += 0.01) expect(Math.abs(tempo.at(t + 0.01).amount - tempo.at(t).amount)).toBeLessThan(0.02);
  });

  test(`${name}: time runs on from one repetition to the next, and backwards`, () => {
    expect(tempo.at(TOTAL + 0.8).amount).toBeCloseTo(tempo.at(0.8).amount);
    expect(tempo.at(-0.25).phase).toBe("start");
  });

  test(`${name}: the phases cover the repetition`, () => {
    expect(tempo.phases[0]!.from).toBe(0);
    expect(tempo.phases.at(-1)!.to).toBeCloseTo(TOTAL);
    for (let i = 1; i < 4; i++) expect(tempo.phases[i]!.from).toBe(tempo.phases[i - 1]!.to);
  });

  test(`${name}: tapping a step shows that step`, () => {
    tempo.stepTimes.forEach((time, step) => expect(tempo.stepAt(time)).toBe(step as 0 | 1 | 2 | 3));
  });
}

test("the weight always goes down slower than it goes up, whichever comes first", () => {
  const length = (tempo: Tempo, i: number) => tempo.phases[i]!.to - tempo.phases[i]!.from;
  expect(length(new Tempo(), 0)).toBeCloseTo(EFFORT);
  expect(length(new Tempo(), 2)).toBeCloseTo(SLOW);
  expect(length(new Tempo(true), 0)).toBeCloseTo(SLOW);
  expect(length(new Tempo(true), 2)).toBeCloseTo(EFFORT);
  expect(new Tempo(true).strength("back")).toBe(1);
  expect(new Tempo().strength("back")).toBeLessThan(1);
});
