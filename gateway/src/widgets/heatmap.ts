/** Weeks kept for the phone, which shows as many of the last ones as fit. */
export const HEATMAP_WEEKS = 27;

export interface HeatmapDay {
  date: string;
  value: number;
}

const DAY_MS = 86_400_000;
const ISO_DAY = /^(\d{4}-\d{2}-\d{2})/;

export function heatmapDay(date: unknown, value: unknown): HeatmapDay | undefined {
  const day = typeof date === "string" ? ISO_DAY.exec(date.trim())?.[1] : undefined;
  const v = Number(value);
  if (!day || !Number.isFinite(Date.parse(day)) || !Number.isFinite(v)) return undefined;
  return { date: day, value: v };
}

/**
 * The days as a calendar of weeks, Monday first, ending with the week of `today` (YYYY-MM-DD): 0 to 1 by the largest
 * value, several rows of one day added up, null for the days to come.
 */
export function heatmapCells(days: HeatmapDay[], today: string, max?: number): (number | null)[] {
  const byDay = new Map<string, number>();
  for (const d of days) byDay.set(d.date, (byDay.get(d.date) ?? 0) + d.value);
  const now = Date.parse(today);
  const weekday = (new Date(now).getUTCDay() + 6) % 7;
  const first = now - (weekday + 7 * (HEATMAP_WEEKS - 1)) * DAY_MS;
  const shown = Array.from({ length: 7 * HEATMAP_WEEKS }, (_, i) => first + i * DAY_MS).map((t) => (t > now ? null : (byDay.get(new Date(t).toISOString().slice(0, 10)) ?? 0)));
  const top = max && max > 0 ? max : Math.max(0, ...shown.map((v) => v ?? 0));
  return shown.map((v) => (v === null ? null : top > 0 ? Math.round(Math.max(0, Math.min(1, v / top)) * 100) / 100 : 0));
}
