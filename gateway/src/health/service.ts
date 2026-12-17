import { HttpError } from "../bots/service";
import type { CalendarStore } from "../calendar/store";
import type { DeviceBridge } from "../device/bridge";
import { zonedToUtc } from "../scheduler/cron";
import { addDays, analyze, BASELINE_DAYS, localDay, type EventIn, type HeartDayIn, type Insights, type NightIn, type WorkoutIn } from "./insights";

/** The user's time zone, as the scheduler's default: the iPhone writes its own times with their offset. */
const DEFAULT_TIMEZONE = "Europe/Paris";
export const DEFAULT_DAYS = 60;
const MIN_DAYS = 35;
const MAX_DAYS = 180;
/** `health_sleep` reads at most 2,000 pieces of sleep, a month of nights from a watch: longer periods go in parts. */
const SLEEP_CHUNK_DAYS = 31;
/** The morning check reads the iPhone, then the bot asks the same right after: one read serves both. */
const CACHE_MS = 10 * 60_000;

export interface HealthInsightArgs {
  days?: unknown;
  since?: unknown;
}

type Reader = Pick<DeviceBridge, "call" | "candidates">;

/**
 * `health_insights`: reads the iPhone's heart, sleep and sessions and the calendar mirror, and hands them to
 * `analyze`. The figures stay in memory for a few minutes at most and are never written anywhere.
 */
export class HealthInsights {
  private cache?: { key: string; at: number; result: Insights };

  constructor(
    private o: {
      device: Reader;
      calendar?: () => Pick<CalendarStore, "events"> | undefined;
      timeZone?: string;
      now?: () => number;
    },
  ) {}

  private get tz() {
    return this.o.timeZone ?? DEFAULT_TIMEZONE;
  }

  private now() {
    return (this.o.now ?? Date.now)();
  }

  /** Whether an iPhone lets the bots read Santé at all. */
  available(): boolean {
    return this.o.device.candidates("health_heart").length > 0;
  }

  async read(args: HealthInsightArgs = {}): Promise<Insights> {
    const days = args.days === undefined || args.days === null ? DEFAULT_DAYS : Number(args.days);
    if (!Number.isFinite(days)) throw new HttpError(400, "days must be a number of days");
    const span = Math.min(MAX_DAYS, Math.max(MIN_DAYS, Math.round(days)));
    let since: string | undefined;
    if (args.since !== undefined && args.since !== null && args.since !== "") {
      if (typeof args.since !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(args.since)) throw new HttpError(400, "since must be a day, YYYY-MM-DD");
      since = args.since;
    }
    const now = this.now();
    const today = localDay(now, this.tz);
    if (since && since > today) throw new HttpError(400, "since must not be after today");
    const key = `${today}|${span}|${since ?? ""}`;
    if (this.cache && this.cache.key === key && now - this.cache.at < CACHE_MS) return this.cache.result;

    let start = addDays(today, -(span - 1));
    // An experiment is compared with the four weeks before it: those have to be read too.
    if (since && addDays(since, -BASELINE_DAYS) < start) start = addDays(since, -BASELINE_DAYS);
    if (addDays(start, 400) <= today) start = addDays(today, -399);

    const sleepParts: { start: string; end: string }[] = [];
    for (let from = start; from <= today; from = addDays(from, SLEEP_CHUNK_DAYS)) {
      const end = addDays(from, SLEEP_CHUNK_DAYS - 1);
      sleepParts.push({ start: from, end: end < today ? end : today });
    }
    const [heart, workouts, ...sleep] = await Promise.all([
      this.o.device.call("health_heart", { start, end: today }),
      this.o.device.call("health_workouts", { start, end: today, max: 200 }),
      ...sleepParts.map((p) => this.o.device.call("health_sleep", p)),
    ]);
    const field = <T>(answer: unknown, name: string): T[] => {
      const list = answer && typeof answer === "object" ? (answer as Record<string, unknown>)[name] : undefined;
      return Array.isArray(list) ? (list as T[]) : [];
    };
    const store = this.o.calendar?.();
    const [y, m, d] = start.split("-").map(Number);
    const [ty, tm, td] = addDays(today, 1).split("-").map(Number);
    const events = store
      ?.events({
        from: new Date(zonedToUtc(y!, m!, d!, 0, 0, this.tz)).toISOString(),
        to: new Date(zonedToUtc(ty!, tm!, td!, 0, 0, this.tz)).toISOString(),
        reminders: false,
      })
      .filter((e) => e.kind === "event")
      .map((e): EventIn => ({ start: e.start, end: e.end, allDay: e.allDay, availability: e.availability as string | undefined, status: e.status as string | undefined }));

    const result = analyze({
      heart: field<HeartDayIn>(heart, "heart"),
      nights: sleep.flatMap((s) => field<NightIn>(s, "nights")),
      workouts: field<WorkoutIn>(workouts, "workouts"),
      events,
      today,
      timeZone: this.tz,
      since,
    });
    this.cache = { key, at: now, result };
    return result;
  }

  /** Whether last night is in Santé yet: the watch hands it to the iPhone some time after waking. */
  static hasLastNight(result: Insights): boolean {
    const sleep = result.metrics.sleep as { latest?: { day?: string } | null } | undefined;
    return sleep?.latest?.day === result.today;
  }
}
