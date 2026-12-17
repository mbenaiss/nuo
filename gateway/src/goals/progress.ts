import { BOOKING_TZ, computeSlots, dayKey, type Interval, type WorkingHours, type Weekday } from "../calendar/availability";
import { wallTime, zonedToUtc } from "../scheduler/cron";

/**
 * What a goal counts, with no I/O: the service (./service.ts) reads Health, Muscu and the calendar, this file turns
 * them into a period's progress, a status and the free slots to propose. Days are local `YYYY-MM-DD` strings.
 */

export type Measure = "workouts" | "steps" | "exercise" | "sleep" | "manual";
export type Period = "week" | "month";
export type Source = "health" | "muscu";
export type GoalStatus = "done" | "on_track" | "behind" | "missed" | "unknown";

/** How the `objectifs` collection writes each value: the user reads and edits them in the app. */
export const MEASURE_LABELS: Record<Measure, string> = { workouts: "Séances", steps: "Pas", exercise: "Exercice", sleep: "Sommeil", manual: "À cocher" };
export const PERIOD_LABELS: Record<Period, string> = { week: "Semaine", month: "Mois" };
export const SOURCE_LABELS: Record<Source, string> = { health: "Santé", muscu: "Muscu" };
export const STATUS_LABELS: Record<GoalStatus, string> = { done: "Atteint", on_track: "En bonne voie", behind: "En retard", missed: "Manqué", unknown: "À vérifier" };

const reverse = <T extends string>(labels: Record<T, string>) => new Map(Object.entries(labels).map(([k, v]) => [String(v).toLowerCase(), k as T]));
const MEASURE_BY_LABEL = reverse(MEASURE_LABELS);
const PERIOD_BY_LABEL = reverse(PERIOD_LABELS);
const SOURCE_BY_LABEL = reverse(SOURCE_LABELS);

export const measureOf = (v: unknown): Measure | undefined => {
  const s = typeof v === "string" ? v.trim().toLowerCase() : "";
  return MEASURE_BY_LABEL.get(s) ?? (s in MEASURE_LABELS ? (s as Measure) : undefined);
};
export const periodOfLabel = (v: unknown): Period | undefined => {
  const s = typeof v === "string" ? v.trim().toLowerCase() : "";
  return PERIOD_BY_LABEL.get(s) ?? (s in PERIOD_LABELS ? (s as Period) : undefined);
};
export const sourceOf = (v: unknown): Source | undefined => {
  const s = typeof v === "string" ? v.trim().toLowerCase() : "";
  return SOURCE_BY_LABEL.get(s) ?? (s === "sante" ? "health" : s in SOURCE_LABELS ? (s as Source) : undefined);
};

/** Workouts: shortest session that counts (min). Steps: per day. Exercise: Apple's exercise minutes per day. Sleep: hours per night. */
export const DEFAULT_THRESHOLDS: Record<Measure, number | undefined> = { workouts: 15, steps: 10_000, exercise: 30, sleep: 7, manual: undefined };
export const DEFAULT_SLOT_MINUTES = 60;

/** Health's workout names (src: AppleHealthTools.name), and the words the user is likely to use for them. */
const TYPE_ALIASES: Record<string, string> = {
  course: "running",
  "course à pied": "running",
  run: "running",
  footing: "running",
  jogging: "running",
  velo: "cycling",
  vélo: "cycling",
  bike: "cycling",
  marche: "walking",
  walk: "walking",
  natation: "swimming",
  nage: "swimming",
  swim: "swimming",
  rando: "hiking",
  randonnée: "hiking",
  randonnee: "hiking",
  muscu: "strength",
  musculation: "strength",
  renfo: "strength",
  renforcement: "strength",
  crossfit: "hiit",
  fractionné: "hiit",
  rameur: "rowing",
  aviron: "rowing",
  elliptique: "elliptical",
  escalade: "climbing",
  boxe: "boxing",
  danse: "dance",
};

export function normalizeType(raw: string): string {
  const s = raw.trim().toLowerCase();
  return TYPE_ALIASES[s] ?? s;
}

/** Types Muscu sessions stand for: a goal on other sports does not count them unless asked. */
const GYM_TYPES = new Set(["strength", "hiit"]);

export interface Goal {
  id: string;
  title: string;
  measure: Measure;
  /** Times per period: sessions, or days (nights) that reach the threshold. */
  target: number;
  period: Period;
  threshold?: number;
  /** Workouts: Health types that count; none means every type. */
  types: string[];
  /** Workouts: where they are read; none means the default (Health, plus Muscu for gym goals). */
  sources: Source[];
  slotMinutes?: number;
  /** When slots may be proposed, e.g. "lun-ven 07:00-09:00 18:00-21:00; sam-dim 09:00-12:00". */
  hours?: string;
  calendar?: string;
  botId?: string;
  note?: string;
  createdAt?: string;
  archivedAt?: string;
}

export const thresholdOf = (g: Pick<Goal, "measure" | "threshold">) => g.threshold ?? DEFAULT_THRESHOLDS[g.measure];

export function sourcesOf(g: Pick<Goal, "measure" | "types" | "sources">): Source[] {
  if (g.measure !== "workouts") return g.measure === "manual" ? [] : ["health"];
  if (g.sources.length) return g.sources;
  return !g.types.length || g.types.some((t) => GYM_TYPES.has(t)) ? ["health", "muscu"] : ["health"];
}

/** Workouts and exercise minutes are what a slot in the calendar can make happen. */
export const schedulable = (g: Pick<Goal, "measure">) => g.measure === "workouts" || g.measure === "exercise";

// ---- Days ----

const DAY_MS = 86_400_000;
const toUtc = (day: string) => Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)));
const fromUtc = (t: number) => new Date(t).toISOString().slice(0, 10);
export const addDays = (day: string, n: number) => fromUtc(toUtc(day) + n * DAY_MS);
export const daysBetween = (a: string, b: string) => Math.round((toUtc(b) - toUtc(a)) / DAY_MS);
export const isDay = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && fromUtc(toUtc(s)) === s;

export interface PeriodRange {
  start: string;
  /** Last day included. */
  end: string;
  days: number;
}

/** The week runs Monday to Sunday, the month from its first day to its last. */
export function periodRange(period: Period, today: string): PeriodRange {
  if (period === "month") {
    const start = today.slice(0, 8) + "01";
    const end = addDays(fromUtc(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 1)), -1);
    return { start, end, days: daysBetween(start, end) + 1 };
  }
  const weekday = new Date(toUtc(today)).getUTCDay();
  const start = addDays(today, -((weekday + 6) % 7));
  return { start, end: addDays(start, 6), days: 7 };
}

// ---- Counting ----

export interface HealthWorkout {
  day: string;
  activity: string;
  minutes: number;
  start?: string;
}
export interface ActivityDay {
  day: string;
  steps?: number;
  exerciseMinutes?: number;
}
export interface SleepNight {
  day: string;
  asleepMinutes?: number;
}
export interface MuscuEntry {
  day: string;
  title: string;
}

/** What the gateway could read; a missing list is a source it could not reach. */
export interface GoalData {
  workouts?: HealthWorkout[];
  activity?: ActivityDay[];
  sleep?: SleepNight[];
  muscu?: MuscuEntry[];
  checks?: string[];
}

export interface DoneDay {
  day: string;
  count: number;
  /** What was done that day, e.g. "running 42 min", "Muscu : Haut du corps", "11 240 pas". */
  what: string[];
}

export interface Count {
  done: number;
  days: DoneDay[];
  /** Sources the goal needs that the gateway could not read. */
  missing: Source[];
}

const fmtInt = (n: number) => Math.round(n).toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ");

export function countGoal(g: Goal, data: GoalData, range: PeriodRange): Count {
  const inRange = (d: string) => d >= range.start && d <= range.end;
  const byDay = new Map<string, DoneDay>();
  const add = (day: string, count: number, what: string[]) => byDay.set(day, { day, count, what });
  const missing: Source[] = [];
  const threshold = thresholdOf(g) ?? 0;

  switch (g.measure) {
    case "workouts": {
      const sources = sourcesOf(g);
      const health = new Map<string, string[]>();
      const gym = new Map<string, string[]>();
      if (sources.includes("health")) {
        if (!data.workouts) missing.push("health");
        for (const w of data.workouts ?? []) {
          if (!inRange(w.day) || w.minutes < threshold) continue;
          if (g.types.length && !g.types.includes(w.activity)) continue;
          health.set(w.day, [...(health.get(w.day) ?? []), `${w.activity} ${Math.round(w.minutes)} min`]);
        }
      }
      if (sources.includes("muscu")) {
        if (!data.muscu) missing.push("muscu");
        for (const m of data.muscu ?? []) if (inRange(m.day)) gym.set(m.day, [...(gym.get(m.day) ?? []), `Muscu : ${m.title}`]);
      }
      // The watch usually records the gym session that Muscu logs too: a day counts the larger of the two.
      for (const day of new Set([...health.keys(), ...gym.keys()])) {
        const h = health.get(day) ?? [];
        const m = gym.get(day) ?? [];
        add(day, Math.max(h.length, m.length), h.length >= m.length ? h : m);
      }
      break;
    }
    case "steps":
    case "exercise": {
      if (!data.activity) missing.push("health");
      for (const a of data.activity ?? []) {
        if (!inRange(a.day)) continue;
        const v = g.measure === "steps" ? a.steps : a.exerciseMinutes;
        if (v !== undefined && v >= threshold) add(a.day, 1, [g.measure === "steps" ? `${fmtInt(v)} pas` : `${Math.round(v)} min d'exercice`]);
      }
      break;
    }
    case "sleep": {
      if (!data.sleep) missing.push("health");
      for (const n of data.sleep ?? []) {
        if (!inRange(n.day) || n.asleepMinutes === undefined) continue;
        if (n.asleepMinutes >= threshold * 60) add(n.day, 1, [`${Math.floor(n.asleepMinutes / 60)} h ${String(Math.round(n.asleepMinutes % 60)).padStart(2, "0")}`]);
      }
      break;
    }
    case "manual":
      for (const d of data.checks ?? []) if (inRange(d)) add(d, 1, ["coché"]);
      break;
  }
  const days = [...byDay.values()].sort((a, b) => (a.day < b.day ? -1 : 1));
  return { done: days.reduce((s, d) => s + d.count, 0), days, missing };
}

export interface Progress {
  status: GoalStatus;
  done: number;
  target: number;
  remaining: number;
  /** Days of the period still to come, today included. */
  daysLeft: number;
  /** What should be done by the end of yesterday to keep a steady pace. */
  expected: number;
}

export function progressOf(g: Goal, done: number, range: PeriodRange, today: string, unknown = false): Progress {
  const remaining = Math.max(0, g.target - done);
  const daysLeft = Math.max(0, daysBetween(today, range.end) + 1);
  const elapsed = Math.min(range.days, Math.max(0, daysBetween(range.start, today)));
  const expected = Math.floor((g.target * elapsed) / range.days);
  let status: GoalStatus;
  if (remaining === 0) status = "done";
  else if (unknown) status = "unknown";
  // At most one session or one day a day: more left than days to do it in.
  else if (remaining > daysLeft) status = "missed";
  else if (done < expected) status = "behind";
  else status = "on_track";
  return { status, done, target: g.target, remaining, daysLeft, expected };
}

// ---- Slots ----

const DAY_NAMES: Record<string, Weekday> = {
  lun: "mon", lundi: "mon", mon: "mon", monday: "mon",
  mar: "tue", mardi: "tue", tue: "tue", tuesday: "tue",
  mer: "wed", mercredi: "wed", wed: "wed", wednesday: "wed",
  jeu: "thu", jeudi: "thu", thu: "thu", thursday: "thu",
  ven: "fri", vendredi: "fri", fri: "fri", friday: "fri",
  sam: "sat", samedi: "sat", sat: "sat", saturday: "sat",
  dim: "sun", dimanche: "sun", sun: "sun", sunday: "sun",
};
const WEEK: Weekday[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

export const DEFAULT_HOURS: WorkingHours = {
  mon: [["07:00", "09:00"], ["12:00", "14:00"], ["18:00", "21:00"]],
  tue: [["07:00", "09:00"], ["12:00", "14:00"], ["18:00", "21:00"]],
  wed: [["07:00", "09:00"], ["12:00", "14:00"], ["18:00", "21:00"]],
  thu: [["07:00", "09:00"], ["12:00", "14:00"], ["18:00", "21:00"]],
  fri: [["07:00", "09:00"], ["12:00", "14:00"], ["18:00", "21:00"]],
  sat: [["09:00", "12:00"], ["16:00", "19:00"]],
  sun: [["09:00", "12:00"], ["16:00", "19:00"]],
};

const hm = (s: string) => {
  const m = /^(\d{1,2})(?:[:h](\d{2})?)?$/.exec(s.trim().toLowerCase());
  if (!m) return undefined;
  const h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  if (h > 24 || min > 59 || (h === 24 && min > 0)) return undefined;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
};

/**
 * "lun-ven 07:00-09:00 18:00-21:00; sam,dim 9h-12h" → working hours. Without days, the hours hold every day.
 * Throws on what it cannot read, so a bot or the user hears it at once rather than getting no slot later.
 */
export function parseHours(text: string): WorkingHours {
  const out: WorkingHours = {};
  for (const part of text.split(/[;\n]/).map((p) => p.trim()).filter(Boolean)) {
    const tokens = part.split(/\s+/);
    const ranges: [string, string][] = [];
    const days = new Set<Weekday>();
    for (const tok of tokens.flatMap((t) => t.split(",")).filter(Boolean)) {
      const time = /^(\d{1,2}(?:[:h]\d{0,2})?)-(\d{1,2}(?:[:h]\d{0,2})?)$/i.exec(tok);
      if (time) {
        const a = hm(time[1]!);
        const b = hm(time[2]!);
        if (!a || !b || b <= a) throw new Error(`plage horaire illisible : « ${tok} »`);
        ranges.push([a, b]);
        continue;
      }
      const span = tok.toLowerCase().replace(/\.$/, "").split("-");
      const from = DAY_NAMES[span[0]!.replace(/\.$/, "")];
      const to = span[1] !== undefined ? DAY_NAMES[span[1].replace(/\.$/, "")] : from;
      if (!from || !to || span.length > 2) throw new Error(`jour illisible : « ${tok} » (lun, mar, mer, jeu, ven, sam, dim)`);
      for (let i = WEEK.indexOf(from); ; i = (i + 1) % 7) {
        days.add(WEEK[i]!);
        if (WEEK[i] === to) break;
      }
    }
    if (!ranges.length) throw new Error(`aucune heure dans « ${part} » (par exemple lun-ven 18:00-21:00)`);
    for (const d of days.size ? days : WEEK) out[d] = [...(out[d] ?? []), ...ranges];
  }
  if (!Object.keys(out).length) throw new Error("plages vides");
  return out;
}

export interface SlotQuery {
  now: number;
  /** Last day of the period, included. */
  until: string;
  busy: Interval[];
  /** Days that already have a session or a blocked slot. */
  skip: Set<string>;
  tz?: string;
}

/** The first free slot of each day left, in the goal's hours, around the calendar's busy time. */
export function freeSlots(g: Goal, q: SlotQuery): Interval[] {
  const tz = q.tz ?? BOOKING_TZ;
  let hours = DEFAULT_HOURS;
  if (g.hours?.trim()) {
    try {
      hours = parseHours(g.hours);
    } catch {}
  }
  const next = addDays(q.until, 1);
  const to = zonedToUtc(Number(next.slice(0, 4)), Number(next.slice(5, 7)), Number(next.slice(8, 10)), 0, 0, tz);
  const minutes = g.slotMinutes ?? DEFAULT_SLOT_MINUTES;
  const slots = computeSlots(
    { durationMin: minutes, slotStepMin: 30, bufferBeforeMin: 15, bufferAfterMin: 15, minNoticeMin: 60, maxDaysAhead: 40, workingHours: hours },
    { from: q.now, to, now: q.now, busy: q.busy },
    tz,
  );
  const seen = new Set<string>();
  const out: Interval[] = [];
  for (const s of slots) {
    const day = dayKey(s.start, tz);
    if (seen.has(day) || q.skip.has(day)) continue;
    seen.add(day);
    out.push(s);
  }
  return out;
}

const WEEKDAY_FR = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
const MONTH_FR = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const two = (n: number) => String(n).padStart(2, "0");

/** « jeu. 17 déc. 18:00–19:00 » */
export function slotLabel(s: Interval, tz = BOOKING_TZ): string {
  const a = wallTime(s.start, tz);
  const b = wallTime(s.end, tz);
  return `${WEEKDAY_FR[a.weekday]} ${a.day} ${MONTH_FR[a.month - 1]} ${two(a.hour)}:${two(a.minute)}–${two(b.hour)}:${two(b.minute)}`;
}

/** « lun. 14 déc. » */
export function dayLabel(day: string): string {
  const d = new Date(toUtc(day));
  return `${WEEKDAY_FR[d.getUTCDay()]} ${d.getUTCDate()} ${MONTH_FR[d.getUTCMonth()]}`;
}

/** « 3 séances par semaine », « 10 000 pas 5 jours par semaine »… */
export function goalRule(g: Goal): string {
  const per = g.period === "week" ? "par semaine" : "par mois";
  const t = thresholdOf(g);
  switch (g.measure) {
    case "workouts": {
      const what = g.types.length ? `séance${g.target > 1 ? "s" : ""} (${g.types.join(", ")})` : `séance${g.target > 1 ? "s" : ""}`;
      return `${g.target} ${what} ${per}${t ? `, ${t} min au moins` : ""}`;
    }
    case "steps":
      return `${fmtInt(t ?? 0)} pas ${g.target} jour${g.target > 1 ? "s" : ""} ${per}`;
    case "exercise":
      return `${t} min d'exercice ${g.target} jour${g.target > 1 ? "s" : ""} ${per}`;
    case "sleep":
      return `${t} h de sommeil ${g.target} nuit${g.target > 1 ? "s" : ""} ${per}`;
    case "manual":
      return `${g.target} fois ${per}`;
  }
}

export const todayIn = (now: number, tz = BOOKING_TZ) => dayKey(now, tz);
