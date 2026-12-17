// What the user's sources say about each other: a trip against the agenda, a deadline or a parcel while away, a goal
// a trip leaves no room for, a short night before a full day, a car fault before a drive. Pure: the gateway gathers
// the sources (src/panorama/service.ts) and hands them here.

import { addDays, localDay } from "../health/insights";

export type Severity = "warn" | "info";

export type LinkKind =
  | "event_vs_trip"
  | "event_while_away"
  | "delay_vs_event"
  | "deadline_vs_trip"
  | "reminder_vs_trip"
  | "parcel_vs_trip"
  | "goal_vs_trip"
  | "health_vs_day"
  | "car_vs_drive"
  | "events_overlap"
  | "deadline_vs_busy_day";

export interface Ref {
  type: "event" | "trip" | "parcel" | "deadline" | "reminder" | "goal" | "car" | "health";
  id: string;
  title: string;
}

export interface Link {
  /** Stable while the facts stay the same: what was told once is not told again. */
  key: string;
  kind: LinkKind;
  severity: Severity;
  /** The day it is about, YYYY-MM-DD in the user's time zone. */
  day: string;
  text: string;
  refs: Ref[];
}

export interface PEvent {
  id: string;
  title: string | null;
  start: string;
  end: string;
  allDay: boolean;
  calendarId?: string;
  location?: string;
  /** "free" events (a reminder slot, a holiday shown as free) never clash. */
  availability?: string;
  travelTimeSec?: number;
  travelMode?: string;
  /** The calendar's own copy of a trip (the airline's event). */
  tripId?: string;
}

export interface PTrip {
  id: string;
  kind: "flight" | "train";
  title: string;
  from?: string;
  fromCode?: string;
  to?: string;
  toCode?: string;
  departure: string;
  departureEstimated?: string;
  arrival?: string;
  arrivalEstimated?: string;
  delayMin?: number;
  cancelled?: boolean;
}

export interface PParcel {
  id: string;
  title: string;
  estimatedDelivery?: string;
  delivered: boolean;
  status?: string;
}

export interface PDeadline {
  id: string;
  title: string;
  /** YYYY-MM-DD, or YYYY-MM-DDTHH:MM for an appointment. */
  date: string;
  kind: string;
  amount?: number;
  done: boolean;
}

export interface PReminder {
  id: string;
  title: string;
  due: string;
  done: boolean;
}

export interface PGoal {
  id: string;
  title: string;
  measure: string;
  target: number;
  done: number;
  status: string;
  /** Last day of the period, included. */
  periodEnd: string;
}

export interface PCar {
  at: string;
  checkEngine?: boolean;
  codes: string[];
  batteryV?: number;
  ignitionOff?: boolean;
  fuelPct?: number;
}

export interface PHealth {
  /** One line per figure that moved: "HRV 38 ms (usual 52 ms)". */
  notable: string[];
}

export interface Snapshot {
  now: number;
  tz: string;
  days: number;
  events: PEvent[];
  trips: PTrip[];
  parcels: PParcel[];
  deadlines: PDeadline[];
  reminders: PReminder[];
  goals: PGoal[];
  car?: PCar;
  health?: PHealth;
}

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
/** Time to be at the airport or the station before leaving, as « Partir maintenant » counts it (src/travel/agenda.ts). */
const LEAD = { flight: 2 * HOUR, train: 30 * MIN } as const;
/** A one-way trip whose arrival is unknown is counted three hours long, as the agenda shows it. */
const DEFAULT_TRIP_MS = 3 * HOUR;
/** A return trip is looked for within this long after the arrival. */
const RETURN_WITHIN_MS = 30 * DAY;
const BUSY_DAY_MS = 6 * HOUR;
const HEAVY_DAY_MS = 5 * HOUR;
const EARLY_START_MIN = 8 * 60 + 30;
const MIN_OVERLAP_MS = 15 * MIN;
const CAR_FRESH_MS = 14 * DAY;
const CAR_DRIVE_WITHIN_MS = 3 * DAY;
const LOW_BATTERY_V = 12.0;
const LOW_FUEL_PCT = 15;

export const leaves = (t: PTrip) => Date.parse(t.departureEstimated ?? t.departure);
export const arrives = (t: PTrip) => {
  const at = t.arrivalEstimated ?? t.arrival;
  return at ? Date.parse(at) : leaves(t) + DEFAULT_TRIP_MS;
};
const scheduledArrival = (t: PTrip) => (t.arrival ? Date.parse(t.arrival) : Date.parse(t.departure) + DEFAULT_TRIP_MS);

const fold = (s: string | undefined) => (s ?? "").normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase().trim();

/** Two places are the same when their codes match, or when one name holds the other ("Paris" and "Paris Gare de Lyon"). */
function samePlace(aName?: string, aCode?: string, bName?: string, bCode?: string): boolean {
  if (aCode && bCode) return aCode.toUpperCase() === bCode.toUpperCase();
  const a = fold(aName);
  const b = fold(bName);
  if (!a || !b) return false;
  const first = (s: string) => s.split(/[\s,(-]+/)[0]!;
  return a.includes(b) || b.includes(a) || (first(a).length >= 4 && first(a) === first(b));
}

const placeOf = (t: PTrip, side: "from" | "to") => (side === "from" ? (t.from ?? t.fromCode) : (t.to ?? t.toCode)) ?? "?";

export interface Away {
  out: PTrip;
  back?: PTrip;
  /** When the user has to leave for the station or the airport. */
  start: number;
  /** Back home, or the end of the trip itself when no return is known. */
  end: number;
  /** Arrival at the destination: from here to `back`'s departure the user is there. */
  there: number;
  place: string;
}

/** Each outbound trip with the return found for it: the time the user is not at home. */
export function awayWindows(trips: PTrip[]): Away[] {
  const live = trips.filter((t) => !t.cancelled).sort((a, b) => leaves(a) - leaves(b));
  const used = new Set<string>();
  const out: Away[] = [];
  for (const t of live) {
    if (used.has(t.id)) continue;
    used.add(t.id);
    const back = live.find(
      (r) => !used.has(r.id) && leaves(r) > arrives(t) && leaves(r) - arrives(t) <= RETURN_WITHIN_MS && samePlace(r.to, r.toCode, t.from, t.fromCode) && samePlace(r.from, r.fromCode, t.to, t.toCode),
    );
    if (back) used.add(back.id);
    out.push({ out: t, ...(back ? { back } : {}), start: leaves(t) - LEAD[t.kind], end: back ? arrives(back) : arrives(t), there: arrives(t), place: placeOf(t, "to") });
  }
  return out;
}

function formatter(tz: string, o: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: tz, ...o });
}

export const dayLabel = (t: number, tz: string) => formatter(tz, { weekday: "short", day: "numeric", month: "short" }).format(t);
export const timeLabel = (t: number, tz: string) => formatter(tz, { hour: "2-digit", minute: "2-digit", hour12: false }).format(t);
export const whenLabel = (t: number, tz: string) => `${dayLabel(t, tz)} ${timeLabel(t, tz)}`;
const dayOnly = (day: string) => formatter("UTC", { weekday: "short", day: "numeric", month: "short" }).format(Date.parse(`${day}T12:00:00Z`));

const quoted = (s: string | null) => (s ? `«${s}»` : "a busy slot");

function awayText(a: Away, tz: string): string {
  const out = `${a.out.title} ${whenLabel(leaves(a.out), tz)}`;
  return a.back ? `${a.place}, ${out} → back with ${a.back.title} ${whenLabel(leaves(a.back), tz)}` : `${a.place}, ${out}`;
}

/** Each local day touched by [from, to]. */
function daysOf(from: number, to: number, tz: string): string[] {
  const first = localDay(from, tz);
  const last = localDay(Math.max(from, to), tz);
  const out: string[] = [];
  for (let d = first; d <= last && out.length < 62; d = addDays(d, 1)) out.push(d);
  return out;
}

const overlap = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0);

/** Busy time of each day from the timed events, overlaps counted once. */
function busyByDay(events: PEvent[], tz: string): Map<string, { ms: number; first: number }> {
  const byDay = new Map<string, [number, number][]>();
  for (const e of events) {
    if (e.allDay || e.availability === "free") continue;
    const s = Date.parse(e.start);
    const f = Date.parse(e.end);
    if (!(f > s)) continue;
    const day = localDay(s, tz);
    byDay.set(day, [...(byDay.get(day) ?? []), [s, f]]);
  }
  const out = new Map<string, { ms: number; first: number }>();
  for (const [day, spans] of byDay) {
    spans.sort((a, b) => a[0] - b[0]);
    let ms = 0;
    let [cs, cf] = spans[0]!;
    for (const [s, f] of spans.slice(1)) {
      if (s <= cf) cf = Math.max(cf, f);
      else {
        ms += cf - cs;
        [cs, cf] = [s, f];
      }
    }
    ms += cf - cs;
    out.set(day, { ms, first: spans[0]![0] });
  }
  return out;
}

const hours = (ms: number) => `${Math.round((ms / HOUR) * 10) / 10} h`;

const DEADLINE_DATE = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2})?$/;

const isDriving = (e: PEvent) => !!e.travelTimeSec && (!e.travelMode || /driv|car|auto/i.test(e.travelMode));

/** Every link found between the sources, the ones to act on first, then by day. */
export function findLinks(s: Snapshot): Link[] {
  const { tz, now } = s;
  const today = localDay(now, tz);
  const horizonEnd = now + s.days * DAY;
  const lastDay = addDays(today, s.days);
  const links: Link[] = [];
  const add = (l: Link) => {
    if (!links.some((x) => x.key === l.key)) links.push(l);
  };

  const events = s.events.filter((e) => !e.tripId && Date.parse(e.end) > now && Date.parse(e.start) < horizonEnd);
  const timed = events.filter((e) => !e.allDay && e.availability !== "free");
  const trips = s.trips.filter((t) => arrives(t) > now - DAY);
  const away = awayWindows(trips).filter((a) => a.end > now && a.start < horizonEnd);

  // A meeting while the user is on the way to the airport or on board.
  for (const t of trips) {
    if (t.cancelled) continue;
    const from = leaves(t) - LEAD[t.kind];
    const to = arrives(t);
    for (const e of timed) {
      const s0 = Date.parse(e.start);
      const s1 = Date.parse(e.end);
      if (overlap(s0, s1, from, to) <= 0) continue;
      add({
        key: `event_vs_trip:${e.id}:${t.id}`,
        kind: "event_vs_trip",
        severity: "warn",
        day: localDay(s0, tz),
        text: `${quoted(e.title)} (${whenLabel(s0, tz)}–${timeLabel(s1, tz)}) clashes with ${t.title} ${placeOf(t, "from")} → ${placeOf(t, "to")}: be at the ${t.kind === "flight" ? "airport" : "station"} by ${timeLabel(from, tz)}, arrival ${timeLabel(to, tz)}.`,
        refs: [
          { type: "event", id: e.id, title: e.title ?? "busy" },
          { type: "trip", id: t.id, title: t.title },
        ],
      });
    }
  }

  // At home on the agenda, away in fact.
  for (const a of away) {
    if (!a.back) continue;
    const from = a.there;
    const to = leaves(a.back) - LEAD[a.back.kind];
    for (const e of timed) {
      const s0 = Date.parse(e.start);
      if (overlap(s0, Date.parse(e.end), from, to) <= 0 || links.some((l) => l.kind === "event_vs_trip" && l.refs[0]!.id === e.id)) continue;
      if (e.location && samePlace(e.location, undefined, a.place, undefined)) continue;
      // Online, it can be held from anywhere.
      if (!e.location && !e.travelTimeSec) continue;
      add({
        key: `event_while_away:${e.id}:${a.out.id}`,
        kind: "event_while_away",
        severity: e.travelTimeSec ? "warn" : "info",
        day: localDay(s0, tz),
        text: `${quoted(e.title)} ${whenLabel(s0, tz)}${e.location ? ` at ${e.location}` : ""} falls while you are away (${awayText(a, tz)}).`,
        refs: [
          { type: "event", id: e.id, title: e.title ?? "busy" },
          { type: "trip", id: a.out.id, title: a.out.title },
        ],
      });
    }
  }

  // A late arrival eats into what comes next.
  for (const t of trips) {
    if (t.cancelled) continue;
    const late = arrives(t) - scheduledArrival(t);
    const delay = Math.max(late, (t.delayMin ?? 0) * MIN);
    if (delay < 15 * MIN || arrives(t) < now) continue;
    const landing = arrives(t);
    const next = timed.find((e) => {
      const s0 = Date.parse(e.start);
      return s0 >= scheduledArrival(t) && s0 <= landing + HOUR;
    });
    if (!next) continue;
    add({
      key: `delay_vs_event:${t.id}:${next.id}`,
      kind: "delay_vs_event",
      severity: "warn",
      day: localDay(landing, tz),
      text: `${t.title} is ${Math.round(delay / MIN)} min late and now arrives ${timeLabel(landing, tz)}: ${quoted(next.title)} starts ${timeLabel(Date.parse(next.start), tz)}${next.location ? ` at ${next.location}` : ""}.`,
      refs: [
        { type: "trip", id: t.id, title: t.title },
        { type: "event", id: next.id, title: next.title ?? "busy" },
      ],
    });
  }

  // What is due while the user is away, and what arrives at an empty home.
  for (const a of away) {
    const days = new Set(daysOf(a.start, a.end, tz));
    const leaveDay = dayLabel(a.start, tz);
    for (const d of s.deadlines) {
      if (d.done) continue;
      const day = d.date.slice(0, 10);
      if (day < today || !days.has(day)) continue;
      add({
        key: `deadline_vs_trip:${d.id}:${a.out.id}`,
        kind: "deadline_vs_trip",
        severity: "warn",
        day,
        text: `${quoted(d.title)} (${d.kind}${d.amount !== undefined ? `, ${d.amount} €` : ""}) is due ${dayOnly(day)}, while you are away (${awayText(a, tz)}): settle it before ${leaveDay}.`,
        refs: [
          { type: "deadline", id: d.id, title: d.title },
          { type: "trip", id: a.out.id, title: a.out.title },
        ],
      });
    }
    for (const r of s.reminders) {
      if (r.done) continue;
      const at = Date.parse(r.due);
      if (!(at >= a.start && at <= a.end) || at < now) continue;
      add({
        key: `reminder_vs_trip:${r.id}:${a.out.id}`,
        kind: "reminder_vs_trip",
        severity: "info",
        day: localDay(at, tz),
        text: `The reminder ${quoted(r.title)} rings ${whenLabel(at, tz)}, while you are away (${awayText(a, tz)}).`,
        refs: [
          { type: "reminder", id: r.id, title: r.title },
          { type: "trip", id: a.out.id, title: a.out.title },
        ],
      });
    }
    for (const p of s.parcels) {
      if (p.delivered || !p.estimatedDelivery) continue;
      const day = p.estimatedDelivery.length > 10 ? localDay(Date.parse(p.estimatedDelivery), tz) : p.estimatedDelivery;
      if (!days.has(day) || day < today) continue;
      add({
        key: `parcel_vs_trip:${p.id}:${a.out.id}`,
        kind: "parcel_vs_trip",
        severity: "warn",
        day,
        text: `The parcel ${quoted(p.title)} is expected ${dayOnly(day)}, while you are away (${awayText(a, tz)}): a pickup point, a neighbour or another day.`,
        refs: [
          { type: "parcel", id: p.id, title: p.title },
          { type: "trip", id: a.out.id, title: a.out.title },
        ],
      });
    }
  }

  // A workout goal the trip leaves no room for.
  for (const g of s.goals) {
    // "unknown": Santé could not be read, so what is done is not known.
    if (g.measure !== "workouts" || g.status === "done" || g.status === "missed" || g.status === "unknown") continue;
    const left = g.target - g.done;
    if (left <= 0 || g.periodEnd < today) continue;
    const days: string[] = [];
    for (let d = today; d <= g.periodEnd && days.length < 31; d = addDays(d, 1)) days.push(d);
    const touching = away.filter((a) => daysOf(a.start, a.end, tz).some((d) => d >= today && d <= g.periodEnd));
    if (!touching.length) continue;
    const awayDays = new Set(touching.flatMap((a) => daysOf(a.start, a.end, tz)));
    const free = days.filter((d) => !awayDays.has(d)).length;
    const taken = days.length - free;
    if (free >= left + 1) continue;
    add({
      key: `goal_vs_trip:${g.id}:${touching.map((a) => a.out.id).join("+")}:${g.periodEnd}`,
      kind: "goal_vs_trip",
      severity: free < left ? "warn" : "info",
      day: today,
      text: `${quoted(g.title)}: ${left} session(s) still to do by ${dayOnly(g.periodEnd)}, and ${taken} of the ${days.length} days left are taken by ${touching.map((a) => a.out.title).join(", ")}: ${free < left ? "not enough days at home, plan one there or before leaving" : "no room to skip a day"}.`,
      refs: [{ type: "goal", id: g.id, title: g.title }, ...touching.map((a) => ({ type: "trip" as const, id: a.out.id, title: a.out.title }))],
    });
  }

  const busy = busyByDay(timed, tz);

  // A short night or a low HRV before a full day.
  if (s.health?.notable.length) {
    const day = busy.get(today);
    const first = day ? wallMinutes(day.first, tz) : undefined;
    const tripToday = trips.some((t) => !t.cancelled && localDay(leaves(t), tz) === today);
    const heavy = (day && day.ms >= HEAVY_DAY_MS) || (first !== undefined && first < EARLY_START_MIN && day!.first > now) || tripToday;
    if (heavy) {
      const what = [day && day.ms >= HEAVY_DAY_MS ? `${hours(day.ms)} of events` : "", first !== undefined && first < EARLY_START_MIN ? `a first one at ${timeLabel(day!.first, tz)}` : "", tripToday ? "a trip" : ""].filter(Boolean).join(", ");
      add({
        key: `health_vs_day:${today}`,
        kind: "health_vs_day",
        severity: "info",
        day: today,
        text: `${s.health.notable.join("; ")}, before a full day: ${what}.`,
        refs: [{ type: "health", id: today, title: s.health.notable[0]! }],
      });
    }
  }

  // A car that reports a problem before a drive.
  const car = s.car;
  if (car && now - Date.parse(car.at) <= CAR_FRESH_MS) {
    const issues = [
      car.checkEngine ? "check engine light on" : "",
      car.codes.length ? `fault code${car.codes.length > 1 ? "s" : ""} ${car.codes.slice(0, 4).join(", ")}` : "",
      car.batteryV !== undefined && car.batteryV < LOW_BATTERY_V ? `battery at ${car.batteryV} V` : "",
      car.fuelPct !== undefined && car.fuelPct < LOW_FUEL_PCT ? `fuel at ${Math.round(car.fuelPct)} %` : "",
    ].filter(Boolean);
    const drive = issues.length ? timed.find((e) => isDriving(e) && Date.parse(e.start) > now && Date.parse(e.start) <= now + CAR_DRIVE_WITHIN_MS) : undefined;
    if (drive) {
      const s0 = Date.parse(drive.start);
      add({
        key: `car_vs_drive:${drive.id}:${issues.join("|")}`,
        kind: "car_vs_drive",
        severity: "warn",
        day: localDay(s0, tz),
        text: `The car reported ${issues.join(", ")} (reading of ${dayLabel(Date.parse(car.at), tz)}), and you drive to ${quoted(drive.title)} ${whenLabel(s0, tz)} (${Math.round((drive.travelTimeSec ?? 0) / 60)} min).`,
        refs: [
          { type: "car", id: car.at, title: issues.join(", ") },
          { type: "event", id: drive.id, title: drive.title ?? "busy" },
        ],
      });
    }
  }

  // Two calendars that book the same time.
  const sorted = [...timed].filter((e) => Date.parse(e.start) >= now).sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  for (let i = 0; i < sorted.length; i++) {
    const a = sorted[i]!;
    for (let j = i + 1; j < sorted.length; j++) {
      const b = sorted[j]!;
      if (Date.parse(b.start) >= Date.parse(a.end)) break;
      if (a.calendarId && a.calendarId === b.calendarId) continue;
      if (a.title && a.title === b.title && a.start === b.start) continue;
      if (overlap(Date.parse(a.start), Date.parse(a.end), Date.parse(b.start), Date.parse(b.end)) < MIN_OVERLAP_MS) continue;
      const s0 = Date.parse(b.start);
      add({
        key: `events_overlap:${[a.id, b.id].sort().join(":")}`,
        kind: "events_overlap",
        severity: "warn",
        day: localDay(s0, tz),
        text: `${quoted(a.title)} (${whenLabel(Date.parse(a.start), tz)}–${timeLabel(Date.parse(a.end), tz)}) and ${quoted(b.title)} (${timeLabel(s0, tz)}–${timeLabel(Date.parse(b.end), tz)}) overlap, from two different calendars.`,
        refs: [
          { type: "event", id: a.id, title: a.title ?? "busy" },
          { type: "event", id: b.id, title: b.title ?? "busy" },
        ],
      });
    }
  }

  // A deadline on a day already full.
  for (const d of s.deadlines) {
    if (d.done) continue;
    const day = d.date.slice(0, 10);
    if (day < today || day > lastDay || links.some((l) => l.kind === "deadline_vs_trip" && l.refs[0]!.id === d.id)) continue;
    const b = busy.get(day);
    if (!b || b.ms < BUSY_DAY_MS || !DEADLINE_DATE.test(d.date)) continue;
    add({
      key: `deadline_vs_busy_day:${d.id}`,
      kind: "deadline_vs_busy_day",
      severity: "info",
      day,
      text: `${quoted(d.title)} is due ${dayOnly(day)}, a day with ${hours(b.ms)} of events: better the day before.`,
      refs: [{ type: "deadline", id: d.id, title: d.title }],
    });
  }

  const rank = (l: Link) => (l.severity === "warn" ? 0 : 1);
  return links.sort((a, b) => rank(a) - rank(b) || a.day.localeCompare(b.day) || a.key.localeCompare(b.key));
}

function wallMinutes(t: number, tz: string): number {
  const [h, m] = timeLabel(t, tz).split(":").map(Number);
  return h! * 60 + m!;
}
