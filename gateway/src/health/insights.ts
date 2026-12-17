import { wallTime } from "../scheduler/cron";

/**
 * The reading of the user's own baseline (docs/health.md, « Trends explained »): resting heart rate, HRV and sleep
 * compared with the user's usual figures, the day before laid next to them (sessions, calendar, bedtime), and what
 * tends to go with a worse morning in the user's own history. Pure: the figures come from the iPhone's `health_*`
 * answers and the calendar mirror, and nothing here is kept.
 */

/** One day of `health_heart`. */
export interface HeartDayIn {
  day: string;
  restingBpm?: number | null;
  hrvMs?: number | null;
}

/** One night of `health_sleep`, dated by the morning one woke up. */
export interface NightIn {
  day: string;
  asleepMinutes?: number | null;
  fellAsleep?: string | null;
}

/** One session of `health_workouts`, its start in the iPhone's local time with its offset. */
export interface WorkoutIn {
  start: string;
  activity?: string;
  durationMinutes?: number | null;
  activeEnergyKcal?: number | null;
}

/** An event of the calendar mirror: only its times count, never its title. */
export interface EventIn {
  start: string;
  end: string;
  allDay?: boolean;
  availability?: string;
  status?: string;
}

export interface InsightInput {
  heart: HeartDayIn[];
  nights: NightIn[];
  workouts: WorkoutIn[];
  /** Undefined: no calendar to read. An empty list over the whole period counts the same. */
  events?: EventIn[];
  /** The user's local day, YYYY-MM-DD. */
  today: string;
  timeZone: string;
  /** First day of an experiment: its days are compared with the four weeks before it. */
  since?: string;
}

export type MetricId = "restingHeartRate" | "hrv" | "sleep" | "bedtime";
export type FactorId = "lateBedtime" | "shortSleep" | "hardWorkout" | "lateWorkout" | "busyDay" | "lateEvent";

interface MetricSpec {
  unit: string;
  /** Which way is the worse one. */
  worse: "high" | "low";
  /** Under this spread a change is noise: a resting heart rate moves by a beat from one morning to the next. */
  minSpread: number;
  /** The same, relative to the usual figure (HRV varies more for a high one). */
  relativeSpread?: number;
  /** The smallest difference worth naming in a pattern. */
  minDifference: number;
}

const METRICS: Record<MetricId, MetricSpec> = {
  restingHeartRate: { unit: "bpm", worse: "high", minSpread: 1.5, minDifference: 1 },
  hrv: { unit: "ms", worse: "low", minSpread: 3, relativeSpread: 0.07, minDifference: 3 },
  sleep: { unit: "min", worse: "low", minSpread: 25, minDifference: 15 },
  bedtime: { unit: "clock", worse: "high", minSpread: 25, minDifference: 20 },
};

/** The outcomes read on the morning after: bedtime is context only. */
const OUTCOMES: MetricId[] = ["restingHeartRate", "hrv", "sleep"];

const FACTORS: Record<FactorId, { label: string; /** The night's own figures cannot explain the night. */ outcomes: MetricId[] }> = {
  lateBedtime: { label: "fell asleep 45 min or more later than usual", outcomes: ["restingHeartRate", "hrv"] },
  shortSleep: { label: "slept an hour or more less than usual", outcomes: ["restingHeartRate", "hrv"] },
  hardWorkout: { label: "a long or hard session the day before", outcomes: OUTCOMES },
  lateWorkout: { label: "a session that ended after 20:00", outcomes: OUTCOMES },
  busyDay: { label: "a busy calendar day", outcomes: OUTCOMES },
  lateEvent: { label: "an event that ended after 21:00", outcomes: OUTCOMES },
};

export const BASELINE_DAYS = 28;
/** Fewer figures than this in the four weeks before, and there is no usual to compare with. */
const MIN_BASELINE = 10;
const LATE_BEDTIME_MIN = 45;
const SHORT_SLEEP_MIN = 60;
const LATE_WORKOUT_END = 20 * 60;
const LATE_EVENT_END = 21 * 60;
const HARD_WORKOUT_MINUTES = 75;
const MIN_WITH = 3;
const MIN_WITHOUT = 5;

// MARK: Days and clocks

const DAY_MS = 86_400_000;

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!) + n * DAY_MS).toISOString().slice(0, 10);
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

export function localDay(t: number, tz: string): string {
  const w = wallTime(t, tz);
  return `${w.year}-${String(w.month).padStart(2, "0")}-${String(w.day).padStart(2, "0")}`;
}

/** The wall clock the iPhone wrote, read from the text itself (`2026-12-16T23:40:00+01:00`): no time zone to guess. */
function writtenClock(iso: string): { day: string; minutes: number } | undefined {
  const m = iso.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/);
  return m ? { day: m[1]!, minutes: Number(m[2]) * 60 + Number(m[3]) } : undefined;
}

/** A bedtime as minutes from the noon before, so 23:40 and 00:45 compare the right way round. */
function bedtimeMinutes(iso: string): number | undefined {
  const c = writtenClock(iso);
  if (!c) return undefined;
  return c.minutes < 12 * 60 ? c.minutes + 24 * 60 : c.minutes;
}

export function clock(minutes: number): string {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

export function duration(minutes: number): string {
  const m = Math.round(Math.abs(minutes));
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${m} min`;
}

// MARK: Statistics

const round = (x: number, places = 0) => {
  const f = 10 ** places;
  return Math.round(x * f) / f;
};

export function median(values: number[]): number | undefined {
  if (!values.length) return undefined;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

function quantile(values: number[], q: number): number | undefined {
  if (!values.length) return undefined;
  const s = [...values].sort((a, b) => a - b);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  return s[lo]! + (s[Math.min(lo + 1, s.length - 1)]! - s[lo]!) * (pos - lo);
}

const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : undefined);

export interface Baseline {
  usual: number;
  /** One typical day-to-day spread: the median absolute deviation, as a standard deviation, never under the noise. */
  spread: number;
  days: number;
}

/** The usual figure is the median, not the mean: one night out or one fever does not move it. */
export function baseline(values: number[], spec: MetricSpec): Baseline | undefined {
  if (values.length < MIN_BASELINE) return undefined;
  const usual = median(values)!;
  const mad = median(values.map((v) => Math.abs(v - usual)))!;
  const spread = Math.max(1.4826 * mad, spec.minSpread, (spec.relativeSpread ?? 0) * usual);
  return { usual, spread, days: values.length };
}

type Series = Map<string, number>;

function window(series: Series, from: string, to: string): number[] {
  const out: number[] = [];
  for (const [day, v] of series) if (day >= from && day <= to) out.push(v);
  return out;
}

/** How far a figure sits from the usual, in the worse direction: positive is worse. */
const worseness = (spec: MetricSpec, value: number, base: Baseline) => ((spec.worse === "high" ? 1 : -1) * (value - base.usual)) / base.spread;

// MARK: Shaping

function show(metric: MetricId, value: number): number | string {
  if (metric === "sleep") return duration(value);
  if (metric === "bedtime") return clock(value);
  return round(value);
}

function change(metric: MetricId, value: number, usual: number): string {
  const d = value - usual;
  const sign = d >= 0 ? "+" : "-";
  if (metric === "sleep" || metric === "bedtime") return `${sign}${duration(d)}`;
  const pct = usual ? ` (${sign}${Math.abs(round((d / usual) * 100))} %)` : "";
  return `${sign}${Math.abs(round(d))} ${METRICS[metric].unit}${metric === "hrv" ? pct : ""}`;
}

function status(z: number): "normal" | "slightly worse" | "worse" | "better" {
  if (z >= 2) return "worse";
  if (z >= 1) return "slightly worse";
  if (z <= -1) return "better";
  return "normal";
}

// MARK: The day before

interface DayContext {
  workouts: { activity: string; start: string; end: string; minutes: number; energyKcal?: number; hard: boolean; late: boolean }[];
  busyMinutes?: number;
  events?: number;
  lastEventEnd?: number;
}

function workoutDays(workouts: WorkoutIn[], hardEnergy: number): Map<string, DayContext["workouts"]> {
  const out = new Map<string, DayContext["workouts"]>();
  for (const w of workouts) {
    const c = writtenClock(w.start);
    if (!c || !w.durationMinutes) continue;
    const end = c.minutes + w.durationMinutes;
    const entry = {
      activity: w.activity ?? "other",
      start: clock(c.minutes),
      end: clock(end),
      minutes: Math.round(w.durationMinutes),
      ...(w.activeEnergyKcal ? { energyKcal: Math.round(w.activeEnergyKcal) } : {}),
      hard: w.durationMinutes >= HARD_WORKOUT_MINUTES || (w.activeEnergyKcal ?? 0) >= hardEnergy,
      // A session past midnight still belongs to the evening it started.
      late: end >= LATE_WORKOUT_END,
    };
    out.set(c.day, [...(out.get(c.day) ?? []), entry]);
  }
  return out;
}

/** Busy time per local day, overlaps counted once; titles never read. */
function calendarDays(events: EventIn[], tz: string): Map<string, { busy: number; count: number; lastEnd: number }> {
  const byDay = new Map<string, { start: number; end: number }[]>();
  for (const e of events) {
    if (e.allDay || e.availability === "free" || e.status === "cancelled") continue;
    const start = Date.parse(e.start);
    const end = Date.parse(e.end);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || end - start > DAY_MS) continue;
    const day = localDay(start, tz);
    byDay.set(day, [...(byDay.get(day) ?? []), { start, end }]);
  }
  const out = new Map<string, { busy: number; count: number; lastEnd: number }>();
  for (const [day, list] of byDay) {
    list.sort((a, b) => a.start - b.start);
    let busy = 0;
    let reach = -Infinity;
    let lastEnd = 0;
    for (const { start, end } of list) {
      const from = Math.max(start, reach);
      if (end > from) busy += end - from;
      reach = Math.max(reach, end);
      const w = wallTime(end, tz);
      const endMinutes = localDay(end, tz) === day ? w.hour * 60 + w.minute : 24 * 60 + w.hour * 60 + w.minute;
      lastEnd = Math.max(lastEnd, endMinutes);
    }
    out.set(day, { busy: busy / 60_000, count: list.length, lastEnd });
  }
  return out;
}

// MARK: The analysis

export interface Insights {
  today: string;
  period: { from: string; to: string; days: number };
  metrics: Partial<Record<MetricId, unknown>>;
  notable: unknown[];
  dayBefore?: unknown;
  patterns: Omit<Pattern, "effect">[];
  experiments: Experiment[];
  since?: unknown;
  calendar: "read" | "empty" | "not available";
  note: string;
}

interface Pattern {
  factor: FactorId;
  label: string;
  metric: MetricId;
  with: { average: number | string; mornings: number };
  without: { average: number | string; mornings: number };
  difference: string;
  strength: "clear" | "possible";
  /** For sorting only. */
  effect: number;
}

interface Experiment {
  factor: FactorId | "regularBedtime";
  idea: string;
  days: number;
  watch: MetricId[];
  basis: string;
}

export function analyze(input: InsightInput): Insights {
  const series: Record<MetricId, Series> = { restingHeartRate: new Map(), hrv: new Map(), sleep: new Map(), bedtime: new Map() };
  for (const d of input.heart) {
    if (d.day > input.today) continue;
    if (typeof d.restingBpm === "number" && d.restingBpm > 0) series.restingHeartRate.set(d.day, d.restingBpm);
    if (typeof d.hrvMs === "number" && d.hrvMs > 0) series.hrv.set(d.day, d.hrvMs);
  }
  for (const n of input.nights) {
    if (n.day > input.today) continue;
    // A nap or a watch taken off at 2 am is no night: under two hours, neither its length nor its bedtime counts.
    if (typeof n.asleepMinutes !== "number" || n.asleepMinutes < 120) continue;
    series.sleep.set(n.day, n.asleepMinutes);
    const bed = n.fellAsleep ? bedtimeMinutes(n.fellAsleep) : undefined;
    if (bed !== undefined) series.bedtime.set(n.day, bed);
  }
  const allDays = [...new Set(Object.values(series).flatMap((s) => [...s.keys()]))].sort();
  const from = allDays[0] ?? input.today;
  const period = { from, to: input.today, days: daysBetween(from, input.today) + 1 };

  // Thresholds of the whole period: what « usual », « hard » and « busy » mean for this user.
  const usualBedtime = median([...series.bedtime.values()]);
  const usualSleep = median([...series.sleep.values()]);
  const energies = input.workouts.map((w) => w.activeEnergyKcal ?? 0).filter((e) => e > 0);
  const hardEnergy = energies.length >= 6 ? Math.max(400, quantile(energies, 0.75)!) : 500;
  const sessions = workoutDays(input.workouts, hardEnergy);
  const calendar = input.events ? calendarDays(input.events, input.timeZone) : undefined;
  const calendarState: Insights["calendar"] = !calendar ? "not available" : calendar.size ? "read" : "empty";
  const busyValues = calendar ? [...calendar.values()].map((c) => c.busy).filter((b) => b > 0) : [];
  const busyThreshold = Math.max(240, quantile(busyValues, 0.75) ?? 0);

  /** What happened on `day` (the evening before the morning `day + 1`), and the night that followed. */
  const factorsOf = (day: string): Map<FactorId, boolean> => {
    const out = new Map<FactorId, boolean>();
    const night = addDays(day, 1);
    const bed = series.bedtime.get(night);
    if (bed !== undefined && usualBedtime !== undefined) out.set("lateBedtime", bed >= usualBedtime + LATE_BEDTIME_MIN);
    const slept = series.sleep.get(night);
    if (slept !== undefined && usualSleep !== undefined) out.set("shortSleep", slept <= usualSleep - SHORT_SLEEP_MIN);
    if (day >= from) {
      const done = sessions.get(day) ?? [];
      out.set("hardWorkout", done.some((w) => w.hard));
      out.set("lateWorkout", done.some((w) => w.late));
      if (calendarState === "read") {
        const c = calendar!.get(day);
        out.set("busyDay", (c?.busy ?? 0) >= busyThreshold);
        out.set("lateEvent", (c?.lastEnd ?? 0) >= LATE_EVENT_END);
      }
    }
    return out;
  };

  // Patterns: each morning of the period, sorted by what the day before held.
  const patterns: Pattern[] = [];
  for (const metric of OUTCOMES) {
    const spec = METRICS[metric];
    const all = [...series[metric].values()];
    const whole = baseline(all, spec);
    if (!whole) continue;
    for (const factor of Object.keys(FACTORS) as FactorId[]) {
      if (!FACTORS[factor].outcomes.includes(metric)) continue;
      const withF: number[] = [];
      const without: number[] = [];
      for (const [morning, value] of series[metric]) {
        const present = factorsOf(addDays(morning, -1)).get(factor);
        if (present === undefined) continue;
        (present ? withF : without).push(value);
      }
      if (withF.length < MIN_WITH || without.length < MIN_WITHOUT) continue;
      const difference = mean(withF)! - mean(without)!;
      const worse = spec.worse === "high" ? difference : -difference;
      const effect = worse / whole.spread;
      if (worse < spec.minDifference || effect < 0.4) continue;
      patterns.push({
        factor,
        label: FACTORS[factor].label,
        metric,
        with: { average: show(metric, mean(withF)!), mornings: withF.length },
        without: { average: show(metric, mean(without)!), mornings: without.length },
        difference: change(metric, mean(withF)!, mean(without)!),
        strength: effect >= 0.8 && withF.length >= 5 ? "clear" : "possible",
        effect,
      });
    }
  }
  patterns.sort((a, b) => b.effect - a.effect);

  // Each figure against the four weeks before its latest day.
  const metrics: Insights["metrics"] = {};
  const notable: Record<string, unknown>[] = [];
  const factorsOfMorning = (morning: string) => {
    const present = [...factorsOf(addDays(morning, -1))].filter(([, on]) => on).map(([f]) => f);
    return present;
  };
  for (const metric of Object.keys(METRICS) as MetricId[]) {
    const spec = METRICS[metric];
    const s = series[metric];
    const days = [...s.keys()].sort();
    const last = days[days.length - 1];
    if (!last) {
      metrics[metric] = { unit: spec.unit, latest: null, note: "nothing recorded in the period" };
      continue;
    }
    const base = baseline(window(s, addDays(last, -BASELINE_DAYS), addDays(last, -1)), spec);
    const value = s.get(last)!;
    if (!base) {
      metrics[metric] = { unit: spec.unit, latest: { day: last, value: show(metric, value) }, note: "not enough days yet for a usual figure (10 in the four weeks before)" };
      continue;
    }
    const z = worseness(spec, value, base);
    let streak = 0;
    for (let d = last; s.has(d) && worseness(spec, s.get(d)!, base) >= 1; d = addDays(d, -1)) streak++;
    const week = window(s, addDays(input.today, -6), input.today);
    const weekMean = mean(week);
    const weekZ = weekMean === undefined ? 0 : worseness(spec, weekMean, base);
    const fresh = daysBetween(last, input.today) <= 1;
    metrics[metric] = {
      unit: spec.unit,
      usual: show(metric, base.usual),
      usualRange: [show(metric, base.usual - base.spread), show(metric, base.usual + base.spread)],
      baselineDays: base.days,
      latest: { day: last, value: show(metric, value), change: change(metric, value, base.usual), status: status(z), ...(fresh ? {} : { stale: true }) },
      ...(weekMean !== undefined ? { last7Days: { average: show(metric, weekMean), days: week.length, change: change(metric, weekMean, base.usual), status: status(weekZ) } } : {}),
      ...(streak >= 2 ? { daysInARowWorse: streak } : {}),
    };
    if (metric === "bedtime" || !fresh) continue;
    const kind = z >= 1.5 ? "today" : streak >= 3 ? "streak" : week.length >= 5 && weekZ >= 1 ? "trend" : undefined;
    if (!kind) continue;
    // The night is dated by its morning: what came before a night is the day before it, as for the heart.
    const before = factorsOfMorning(last).filter((f) => FACTORS[f].outcomes.includes(metric));
    notable.push({
      metric,
      kind,
      day: last,
      value: show(metric, value),
      usual: show(metric, base.usual),
      change: change(metric, value, base.usual),
      ...(streak >= 2 ? { daysInARow: streak } : {}),
      ...(kind === "trend" ? { last7Days: show(metric, weekMean!) } : {}),
      dayBefore: before.map((f) => {
        const seen = patterns.find((p) => p.factor === f && p.metric === metric);
        return { factor: f, label: FACTORS[f].label, ...(seen ? { seenBefore: `${seen.difference} on ${seen.with.mornings} such mornings` } : {}) };
      }),
    });
  }

  // The day before the latest morning, in plain figures: what the bot tells the user it saw.
  const yesterday = addDays(input.today, -1);
  const lastNight = series.sleep.has(input.today) ? input.today : undefined;
  const cal = calendar?.get(yesterday);
  const dayBefore = {
    day: yesterday,
    workouts: (sessions.get(yesterday) ?? []).map((w) => ({ activity: w.activity, start: w.start, end: w.end, minutes: w.minutes, ...(w.energyKcal ? { energyKcal: w.energyKcal } : {}), ...(w.hard ? { hard: true } : {}) })),
    ...(calendarState === "read" ? { calendar: cal ? { busy: duration(cal.busy), events: cal.count, lastEventEnded: clock(cal.lastEnd) } : { busy: "0 min", events: 0 } } : {}),
    ...(lastNight
      ? {
          night: {
            fellAsleep: series.bedtime.has(lastNight) ? clock(series.bedtime.get(lastNight)!) : null,
            usualBedtime: usualBedtime !== undefined ? clock(usualBedtime) : null,
            asleep: duration(series.sleep.get(lastNight)!),
            usualSleep: usualSleep !== undefined ? duration(usualSleep) : null,
          },
        }
      : { night: null }),
  };

  const experiments = experimentsFor(notable as { metric: MetricId; dayBefore: { factor: FactorId }[] }[], patterns, { usualBedtime, usualSleep, busyThreshold });

  const out: Insights = {
    today: input.today,
    period,
    metrics,
    notable,
    dayBefore,
    patterns: patterns.slice(0, 6).map(({ effect: _, ...p }) => p),
    experiments,
    calendar: calendarState,
    note:
      "usual = the median of the 28 days before the latest figure, usualRange = one typical day-to-day spread around it. Patterns compare the mornings after such a day with the other mornings of the period, in the user's own data: an association, not a cause. Illness, alcohol, stress or travel are not in these figures.",
  };
  if (input.since) out.since = experimentCheck(series, input.since, input.today);
  return out;
}

function experimentsFor(
  notable: { metric: MetricId; dayBefore: { factor: FactorId }[] }[],
  patterns: Pattern[],
  o: { usualBedtime?: number; usualSleep?: number; busyThreshold: number },
): Experiment[] {
  const out: Experiment[] = [];
  const add = (factor: Experiment["factor"], basis: string) => {
    if (out.some((e) => e.factor === factor) || out.length >= 3) return;
    const watch = (factor === "regularBedtime" ? ["hrv", "restingHeartRate"] : patterns.filter((p) => p.factor === factor).map((p) => p.metric)) as MetricId[];
    const bed = o.usualBedtime !== undefined ? clock(Math.floor(o.usualBedtime / 15) * 15) : "your usual time";
    const ideas: Record<Experiment["factor"], { idea: string; days: number }> = {
      lateBedtime: { idea: `Be asleep by ${bed} every evening for a week, weekend included.`, days: 7 },
      shortSleep: { idea: `Go to bed 30 minutes earlier for a week, aiming at ${o.usualSleep !== undefined ? duration(o.usualSleep + 30) : "half an hour more"} of sleep.`, days: 7 },
      hardWorkout: { idea: "Keep 48 hours between two hard sessions for two weeks, with an easy day (walk, mobility) in between.", days: 14 },
      lateWorkout: { idea: "Finish every session before 19:00 for two weeks.", days: 14 },
      busyDay: { idea: `After a day with more than ${duration(o.busyThreshold)} of meetings, take 20 minutes of walking or slow breathing before dinner, for two working weeks.`, days: 14 },
      lateEvent: { idea: "For two weeks, at most one evening out ending after 21:00 per week, and be home by 22:30 on the others.", days: 14 },
      regularBedtime: { idea: `Go to bed at the same time (${bed}, give or take 30 minutes) every evening for a week.`, days: 7 },
    };
    out.push({ factor, ...ideas[factor], watch: watch.length ? [...new Set(watch)] : ["hrv", "restingHeartRate"], basis });
  };
  // What came before this morning first, the strongest pattern first.
  const before = notable
    .flatMap((n) => n.dayBefore.map((f) => patterns.find((p) => p.factor === f.factor && p.metric === n.metric)))
    .filter((p): p is Pattern => !!p)
    .sort((a, b) => b.effect - a.effect);
  for (const seen of before) add(seen.factor, `${seen.label}: ${seen.difference} on ${seen.with.mornings} mornings in your data, and it happened before this morning`);
  for (const p of patterns) add(p.factor, `${p.label}: ${p.difference} the next morning, ${p.with.mornings} times in your data`);
  if (!out.length && notable.length) add("regularBedtime", "nothing in your data points to one cause yet: a regular bedtime is the cheapest lever on HRV and resting heart rate");
  return out;
}

/** An experiment's days against the four weeks before it. */
function experimentCheck(series: Record<MetricId, Series>, since: string, today: string) {
  const out: Record<string, unknown> = { from: since, days: daysBetween(since, today) + 1 };
  for (const metric of Object.keys(METRICS) as MetricId[]) {
    const spec = METRICS[metric];
    const during = window(series[metric], since, today);
    const before = baseline(window(series[metric], addDays(since, -BASELINE_DAYS), addDays(since, -1)), spec);
    const avg = mean(during);
    if (avg === undefined || !before) {
      out[metric] = { days: during.length, note: !before ? "not enough days before the experiment to compare" : "nothing recorded since" };
      continue;
    }
    const z = worseness(spec, avg, before);
    out[metric] = {
      during: show(metric, avg),
      days: during.length,
      before: show(metric, before.usual),
      change: change(metric, avg, before.usual),
      verdict: during.length < 4 ? "too early" : z <= -0.5 ? "better" : z >= 0.5 ? "worse" : "no clear change",
    };
  }
  return out;
}
