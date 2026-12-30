/** One repetition, in seconds: the effort, a pause, the slow way back, a pause at the start. */
export const EFFORT = 1.6;
export const PAUSE = 0.5;
export const SLOW = 3;
export const TOTAL = EFFORT + PAUSE + SLOW + PAUSE;

export type Phase = "go" | "end" | "back" | "start";

export const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));
export const ease = (x: number) => x * x * (3 - 2 * x);

/** The clock of a repetition. A squat goes down first, and slowly: its effort is the way back. */
export class Tempo {
  readonly phases: { phase: Phase; from: number; to: number }[];
  /** Where tapping each of the four steps takes the repetition. */
  readonly stepTimes: readonly [number, number, number, number];
  private readonly go: number;
  private readonly back: number;

  constructor(readonly downFirst = false) {
    this.go = downFirst ? SLOW : EFFORT;
    this.back = downFirst ? EFFORT : SLOW;
    const [a, b, c] = [this.go, this.go + PAUSE, this.go + PAUSE + this.back];
    this.phases = [
      { phase: "go", from: 0, to: a },
      { phase: "end", from: a, to: b },
      { phase: "back", from: b, to: c },
      { phase: "start", from: c, to: TOTAL },
    ];
    this.stepTimes = [0, this.go / 2, a + PAUSE / 2, (b + c) / 2];
  }

  /** How far the movement is (0 to 1) at a time of the repetition. */
  at(time: number): { amount: number; phase: Phase } {
    const t = ((time % TOTAL) + TOTAL) % TOTAL;
    const end = this.go + PAUSE;
    if (t < this.go) return { amount: ease(t / this.go), phase: "go" };
    if (t < end) return { amount: 1, phase: "end" };
    if (t < end + this.back) return { amount: 1 - ease((t - end) / this.back), phase: "back" };
    return { amount: 0, phase: "start" };
  }

  /** How hard the muscles work in a phase, 0 to 1. */
  strength(phase: Phase): number {
    if (phase === "end" || phase === "start") return 0.7;
    return (phase === "go") === this.downFirst ? 0.82 : 1;
  }

  /** Index of the step the explanation is about. */
  stepAt(time: number): 0 | 1 | 2 | 3 {
    const t = time % TOTAL;
    const end = this.go + PAUSE;
    if (t < 0.12 || t >= end + this.back) return 0;
    if (t < this.go - 0.05) return 1;
    return t < end + 0.05 ? 2 : 3;
  }
}
