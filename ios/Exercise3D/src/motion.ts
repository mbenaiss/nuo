/** One repetition, in seconds: up, a pause at the top, down slowly, a pause at the bottom. */
export const UP = 1.6;
export const TOP = 0.5;
export const DOWN = 3;
export const BOTTOM = 0.5;
export const TOTAL = UP + TOP + DOWN + BOTTOM;

export type Phase = "up" | "top" | "down" | "bottom";
export const PHASES: { phase: Phase; from: number; to: number }[] = [
  { phase: "up", from: 0, to: UP },
  { phase: "top", from: UP, to: UP + TOP },
  { phase: "down", from: UP + TOP, to: UP + TOP + DOWN },
  { phase: "bottom", from: UP + TOP + DOWN, to: TOTAL },
];

/** Where tapping each of the four steps (start, push, top, return) takes the repetition. */
export const STEP_TIMES = [0, 0.8, 1.85, 3.6] as const;

export const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));
export const ease = (x: number) => x * x * (3 - 2 * x);

/** How far up the movement is (0 to 1) at a time of the repetition. */
export function lift(time: number): { amount: number; phase: Phase } {
  const t = ((time % TOTAL) + TOTAL) % TOTAL;
  if (t < UP) return { amount: ease(t / UP), phase: "up" };
  if (t < UP + TOP) return { amount: 1, phase: "top" };
  if (t < UP + TOP + DOWN) return { amount: 1 - ease((t - UP - TOP) / DOWN), phase: "down" };
  return { amount: 0, phase: "bottom" };
}

/** Index of the step the explanation is about. */
export function stepAt(time: number): 0 | 1 | 2 | 3 {
  const t = time % TOTAL;
  if (t < 0.12 || t >= UP + TOP + DOWN) return 0;
  if (t < UP - 0.05) return 1;
  return t < UP + TOP + 0.05 ? 2 : 3;
}
