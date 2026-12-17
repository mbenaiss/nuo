import type { Database } from "bun:sqlite";
import type { CalendarStore } from "../calendar/store";
import type { CarReading } from "../car/log";
import type { Insights } from "../health/insights";
import { addDays, localDay } from "../health/insights";
import type { Parcel } from "../scan/parcels";
import type { Trip } from "../travel/trips";
import type { UpcomingDeadline } from "../paperwork/papers";
import { arrives, dayLabel, findLinks, leaves, timeLabel, whenLabel, type Link, type PCar, type PDeadline, type PEvent, type PGoal, type PHealth, type PParcel, type PReminder, type PTrip, type Snapshot } from "./links";

/**
 * `situation`: what every source of the user says about the days ahead, read at once on the gateway, and the links
 * between them (src/panorama/links.ts). Nothing is stored: each read gathers again, a few minutes' cache aside.
 */

export const DEFAULT_DAYS = 7;
export const MAX_DAYS = 31;
const DEFAULT_TIMEZONE = "Europe/Paris";
const CACHE_MS = 3 * 60_000;
/** Santé answers only while the iPhone is unlocked: past this, the situation goes on without it. */
const HEALTH_WAIT_MS = 8_000;
const MAX_LISTED = 25;

export interface PanoramaSources {
  calendar?: () => Pick<CalendarStore, "events"> | undefined;
  /** The data database: reminders (and their link to a filed document). */
  db?: () => Database | undefined;
  trips?: () => Trip[];
  parcels?: () => Parcel[];
  deadlines?: (days: number) => UpcomingDeadline[];
  goals?: () => Promise<PGoal[]>;
  car?: () => CarReading[];
  health?: { available: () => boolean; read: () => Promise<Pick<Insights, "notable">> };
}

export interface SituationArgs {
  days?: unknown;
  /** false: Santé is not read (the proactive check, which must stay cheap). */
  health?: unknown;
}

export interface Situation {
  snapshot: Snapshot;
  links: Link[];
  /** Sources that could not be read, with why. */
  missing: Record<string, string>;
}

type Row = Record<string, unknown>;

const PARCEL_DONE = new Set(["delivered", "returned", "expired"]);

export function carSnapshot(readings: CarReading[]): PCar | undefined {
  if (!readings.length) return undefined;
  const last = readings[readings.length - 1]!;
  const engine = [...readings].reverse().find((r) => r.stored !== undefined || r.check_engine_light !== undefined || r.kind === "cleared");
  const battery = [...readings].reverse().find((r) => r.battery_v !== undefined);
  const fuel = [...readings].reverse().find((r) => r.values?.fuel_level_pct !== undefined);
  const codes = engine && engine.kind !== "cleared" ? [...new Set([...(engine.stored ?? []), ...(engine.pending ?? [])])] : [];
  return {
    at: last.at,
    ...(engine?.check_engine_light ? { checkEngine: true } : {}),
    codes,
    ...(battery?.battery_v !== undefined ? { batteryV: battery.battery_v, ...(battery.ignition === "off" ? { ignitionOff: true } : {}) } : {}),
    ...(fuel ? { fuelPct: fuel.values.fuel_level_pct } : {}),
  };
}

export function healthSnapshot(read: Pick<Insights, "notable">): PHealth {
  const notable = (read.notable as { metric?: string; value?: unknown; usual?: unknown; daysInARow?: number }[]).map(
    (n) => `${n.metric ?? "?"} ${n.value ?? "?"} (usual ${n.usual ?? "?"}${n.daysInARow ? `, ${n.daysInARow} days in a row` : ""})`,
  );
  return { notable };
}

export class Panorama {
  private cache?: { key: string; at: number; result: Situation };

  constructor(
    private sources: PanoramaSources,
    private o: { now?: () => number; timeZone?: string } = {},
  ) {}

  private now() {
    return (this.o.now ?? Date.now)();
  }

  private get tz() {
    return this.o.timeZone ?? DEFAULT_TIMEZONE;
  }

  async read(args: SituationArgs = {}): Promise<Situation> {
    const asked = Number(args.days ?? DEFAULT_DAYS);
    const days = Number.isFinite(asked) ? Math.min(MAX_DAYS, Math.max(1, Math.round(asked))) : DEFAULT_DAYS;
    const withHealth = args.health !== false;
    const now = this.now();
    const key = `${days}|${withHealth}`;
    if (this.cache && this.cache.key === key && now - this.cache.at < CACHE_MS) return this.cache.result;

    const missing: Record<string, string> = {};
    const tz = this.tz;
    const from = new Date(now - 24 * 3_600_000).toISOString();
    const to = new Date(now + days * 24 * 3_600_000).toISOString();
    const attempt = <T>(name: string, read: () => T, fallback: T): T => {
      try {
        return read();
      } catch (e) {
        missing[name] = (e as Error).message;
        return fallback;
      }
    };

    const calendar = this.sources.calendar?.();
    if (!calendar) missing.calendar = "no calendar mirrored yet";
    const events: PEvent[] = calendar
      ? attempt(
          "calendar",
          () =>
            calendar
              .events({ from, to, reminders: false, bookings: true, trips: true })
              .filter((e) => e.kind === "event" || e.kind === "booking")
              .map((e) => ({
                id: e.id,
                title: e.title,
                start: e.start,
                end: e.end,
                allDay: e.allDay,
                ...(typeof e.calendarId === "string" ? { calendarId: e.calendarId } : {}),
                ...(typeof e.location === "string" && e.location ? { location: e.location } : {}),
                ...(typeof e.availability === "string" ? { availability: e.availability } : {}),
                ...(typeof e.travelTimeSec === "number" ? { travelTimeSec: e.travelTimeSec } : {}),
                ...(typeof e.travelMode === "string" ? { travelMode: e.travelMode } : {}),
                ...(typeof e.tripId === "string" ? { tripId: e.tripId } : {}),
              })),
          [],
        )
      : [];

    const db = this.sources.db?.();
    const reminders: PReminder[] = db
      ? attempt(
          "reminders",
          () =>
            (
              db
                .query(
                  `SELECT id, title, coalesce(snoozed_until, due_at) AS due, done_at FROM reminders
                   WHERE archived_at IS NULL AND done_at IS NULL AND coalesce(snoozed_until, due_at) IS NOT NULL
                     AND julianday(coalesce(snoozed_until, due_at)) < julianday(?)
                     AND (source_ref IS NULL OR source_ref NOT LIKE 'papiers:%')
                   ORDER BY julianday(coalesce(snoozed_until, due_at)) LIMIT 200`,
                )
                .all(to) as Row[]
            ).map((r) => ({ id: String(r.id), title: String(r.title), due: new Date(String(r.due)).toISOString(), done: false })),
          [],
        )
      : [];

    const trips: PTrip[] = attempt(
      "trips",
      () =>
        (this.sources.trips?.() ?? [])
          .filter((t) => Date.parse(t.departure) < Date.parse(to) && !t.archivedAt)
          .map((t) => ({
            id: t.id,
            kind: t.kind,
            title: t.label ? `${t.label} (${t.title})` : t.title,
            ...(t.from ? { from: t.from } : {}),
            ...(t.fromCode ? { fromCode: t.fromCode } : {}),
            ...(t.to ? { to: t.to } : {}),
            ...(t.toCode ? { toCode: t.toCode } : {}),
            departure: t.departure,
            ...(t.departureEstimated ? { departureEstimated: t.departureEstimated } : {}),
            ...(t.arrival ? { arrival: t.arrival } : {}),
            ...(t.arrivalEstimated ? { arrivalEstimated: t.arrivalEstimated } : {}),
            ...(t.delayMin ? { delayMin: t.delayMin } : {}),
            ...(t.status === "cancelled" ? { cancelled: true } : {}),
          }))
          .filter((t) => arrives(t) > now - 24 * 3_600_000),
      [],
    );
    if (!this.sources.trips) missing.trips = "not available";

    const parcels: PParcel[] = attempt(
      "parcels",
      () =>
        (this.sources.parcels?.() ?? []).map((p) => ({
          id: p.id,
          title: p.label ?? p.carrierName ?? p.number,
          ...(p.estimatedDelivery ? { estimatedDelivery: p.estimatedDelivery } : {}),
          delivered: PARCEL_DONE.has(p.status),
          status: p.statusLabel,
        })),
      [],
    );

    const deadlines: PDeadline[] = attempt(
      "deadlines",
      () =>
        (this.sources.deadlines?.(days) ?? []).map((d) => ({
          id: `${d.paperId}:${d.date}:${d.title}`,
          title: d.paper && d.paper !== d.title ? `${d.title} — ${d.paper}` : d.title,
          date: d.date,
          kind: d.kind,
          ...(d.amount !== undefined ? { amount: d.amount } : {}),
          done: d.done,
        })),
      [],
    );

    let goals: PGoal[] = [];
    if (this.sources.goals) {
      try {
        goals = await this.sources.goals();
      } catch (e) {
        missing.goals = (e as Error).message;
      }
    }

    const car = this.sources.car ? attempt("car", () => carSnapshot(this.sources.car!()), undefined) : undefined;

    let health: PHealth | undefined;
    const h = this.sources.health;
    if (!withHealth) missing.health = "not read in this check";
    else if (!h || !h.available()) missing.health = "no iPhone answers for Santé";
    else {
      try {
        const read = await Promise.race([h.read(), new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Santé did not answer: the iPhone may be locked")), HEALTH_WAIT_MS))]);
        health = healthSnapshot(read);
      } catch (e) {
        missing.health = (e as Error).message;
      }
    }

    const snapshot: Snapshot = { now, tz, days, events, trips, parcels, deadlines, reminders, goals, ...(car ? { car } : {}), ...(health ? { health } : {}) };
    const result: Situation = { snapshot, links: findLinks(snapshot), missing };
    this.cache = { key, at: now, result };
    return result;
  }
}

const list = <T>(items: T[], line: (x: T) => string) => {
  const shown = items.slice(0, MAX_LISTED).map((x) => `- ${line(x)}`);
  if (items.length > MAX_LISTED) shown.push(`- … and ${items.length - MAX_LISTED} more`);
  return shown.join("\n");
};

/** What the agent reads: the links first, then each source in a few lines. */
export function describeSituation(s: Situation, extra: string[] = []): string {
  const { snapshot: n, links, missing } = s;
  const tz = n.tz;
  const today = localDay(n.now, tz);
  const out: string[] = [`Situation for the next ${n.days} day(s). Now: ${whenLabel(n.now, tz)} (${tz}).`];

  const warn = links.filter((l) => l.severity === "warn");
  const info = links.filter((l) => l.severity === "info");
  if (links.length) {
    out.push(`Links between the sources (${warn.length} to act on, ${info.length} to know):\n${list(links, (l) => `[${l.severity}] ${l.text}`)}`);
  } else {
    out.push("Links between the sources: none found (no trip, deadline, parcel, goal, car or health fact that clashes with another).");
  }

  const upcoming = n.events.filter((e) => Date.parse(e.end) > n.now && !e.tripId);
  const eventLine = (e: PEvent) => {
    const s0 = Date.parse(e.start);
    const when = e.allDay ? `${dayLabel(s0, tz)} all day` : `${whenLabel(s0, tz)}–${timeLabel(Date.parse(e.end), tz)}`;
    return `${when} ${e.title ? `«${e.title}»` : "(busy)"}${e.location ? ` at ${e.location}` : ""}${e.travelTimeSec ? ` · ${Math.round(e.travelTimeSec / 60)} min travel` : ""}`;
  };
  out.push(upcoming.length ? `Agenda (${upcoming.length}):\n${list(upcoming, eventLine)}` : "Agenda: nothing.");

  const trips = n.trips.filter((t) => arrives(t) > n.now);
  if (trips.length) {
    out.push(
      `Trips (${trips.length}):\n${list(trips, (t) => `${t.title} ${t.from ?? t.fromCode ?? "?"} → ${t.to ?? t.toCode ?? "?"}, leaves ${whenLabel(leaves(t), tz)}, arrives ${timeLabel(arrives(t), tz)}${t.delayMin ? ` (+${t.delayMin} min)` : ""}${t.cancelled ? " · CANCELLED" : ""} [id ${t.id}]`)}`,
    );
  }
  const parcels = n.parcels.filter((p) => !p.delivered);
  if (parcels.length) out.push(`Parcels on the way (${parcels.length}):\n${list(parcels, (p) => `«${p.title}»${p.estimatedDelivery ? `, expected ${p.estimatedDelivery.slice(0, 10)}` : ""} [id ${p.id}]`)}`);
  const deadlines = n.deadlines.filter((d) => !d.done);
  if (deadlines.length) {
    out.push(
      `Deadlines of filed documents (${deadlines.length}):\n${list(deadlines, (d) => `${d.date}${d.date.slice(0, 10) < today ? " (PAST)" : ""} ${d.kind}: «${d.title}»${d.amount !== undefined ? `, ${d.amount} €` : ""}`)}`,
    );
  }
  const reminders = n.reminders.filter((r) => !r.done);
  if (reminders.length) out.push(`Reminders due (${reminders.length}):\n${list(reminders, (r) => `${Date.parse(r.due) < n.now ? "overdue since " : ""}${whenLabel(Date.parse(r.due), tz)} «${r.title}»`)}`);
  if (n.goals.length) out.push(`Goals (${n.goals.length}):\n${list(n.goals, (g) => `«${g.title}»: ${g.done}/${g.target} by ${g.periodEnd}, ${g.status}`)}`);
  if (n.health) out.push(n.health.notable.length ? `Health, away from the usual: ${n.health.notable.join("; ")}.` : "Health: heart rate, HRV and sleep within the usual.");
  if (n.car) {
    const c = n.car;
    const facts = [c.checkEngine ? "check engine light ON" : "", c.codes.length ? `codes ${c.codes.join(", ")}` : "no fault code", c.batteryV !== undefined ? `battery ${c.batteryV} V${c.ignitionOff ? " (engine off)" : ""}` : "", c.fuelPct !== undefined ? `fuel ${Math.round(c.fuelPct)} %` : ""].filter(Boolean);
    out.push(`Car (last reading ${whenLabel(Date.parse(c.at), tz)}): ${facts.join(", ")}.`);
  }
  out.push(...extra.filter(Boolean));
  const gaps = Object.entries(missing);
  if (gaps.length) out.push(`Not read: ${gaps.map(([k, v]) => `${k} (${v})`).join("; ")}.`);
  out.push(`For details: apple_events / calendar_events, trip_list, parcel_list, paperwork_deadlines, goals_list, health_insights, car_history; mails with gmail_search; the weather with weather. Window: ${today} to ${addDays(today, n.days)}.`);
  return out.join("\n\n");
}
