import type { Database } from "bun:sqlite";
import { asApp, NOW_SQL } from "../data/db";
import { DEFAULT_UI_LANGUAGE, t, type UiLanguage } from "../i18n/language";
import type { MessageKey } from "../i18n/messages";
import type { Pusher } from "../push/apns";
import type { Device } from "../store/store";
import { head } from "../text";
import { tripsFromMail, type MailInput } from "./extract";
import type { TripSource, TripSources, TripUpdate } from "./status";
import {
  cleanTripNumber,
  DEFAULT_TZ,
  DONE_STATUSES,
  toInstant,
  TRIP_KIND_LABELS,
  TRIP_STATUS_LABELS,
  validZone,
  type TripDraft,
  type TripKind,
  type TripStatus,
} from "./types";

export interface Trip {
  id: string;
  kind: TripKind;
  number: string;
  /** "AF 1234", "TGV INOUI 6609". */
  title: string;
  label?: string;
  carrier?: string;
  from?: string;
  fromCode?: string;
  to?: string;
  toCode?: string;
  /** Scheduled departure and arrival, instants. */
  departure: string;
  departureEstimated?: string;
  arrival?: string;
  arrivalEstimated?: string;
  timeZone: string;
  terminal?: string;
  /** Gate of a flight, platform of a train. */
  gate?: string;
  seat?: string;
  reference?: string;
  status: TripStatus;
  statusLabel: string;
  delayMin?: number;
  lastInfo?: string;
  url: string;
  source?: string;
  mailId?: string;
  checkedAt?: string;
  error?: string;
  createdAt: string;
  archivedAt?: string;
}

/** The mails of the profile's Google accounts, for the automatic scan. */
export interface TripMailSource {
  accounts(): string[];
  search(account: string, query: string, max: number): Promise<string[]>;
  read(account: string, id: string): Promise<MailInput>;
}

export interface TripOptions {
  /** How often the refresher wakes up. */
  intervalMs?: number;
  /** How often the mails are read (only with a mail source). */
  mailIntervalMs?: number;
  /** Trips leaving further than this are not asked yet (each check spends the source's quota). */
  aheadMs?: number;
  /** A manual refresh within this delay answers from the last check. */
  minRecheckMs?: number;
  /** Trips to come per profile. */
  maxActive?: number;
  clock?: () => number;
  autoStart?: boolean;
  language?: () => UiLanguage;
  /** Where the mail scan keeps what it already read. */
  meta?: { get(key: string): string | undefined; set(key: string, value: string): void };
}

export class TripError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

interface Row {
  id: string;
  type: string;
  numero: string;
  libelle: string | null;
  compagnie: string | null;
  depart_lieu: string | null;
  depart_code: string | null;
  arrivee_lieu: string | null;
  arrivee_code: string | null;
  depart_prevu: string;
  depart_estime: string | null;
  arrivee_prevue: string | null;
  arrivee_estimee: string | null;
  depart_fuseau: string | null;
  terminal: string | null;
  porte: string | null;
  place: string | null;
  reference: string | null;
  statut: string;
  retard_min: number | null;
  dernier_evenement: string | null;
  lien: string | null;
  source: string | null;
  mail_id: string | null;
  erreur: string | null;
  verifie_at: string | null;
  created_at: string;
  archived_at: string | null;
}

const STATUS_BY_LABEL = new Map(Object.entries(TRIP_STATUS_LABELS).map(([k, v]) => [v, k as TripStatus]));
const KIND_BY_LABEL = new Map(Object.entries(TRIP_KIND_LABELS).map(([k, v]) => [v, k as TripKind]));
const HOUR = 3_600_000;
/** A trip stays in the list this long after its arrival. */
const KEEP_AFTER_MS = 6 * HOUR;
/** Without an arrival time, a trip is taken to last this long. */
const DEFAULT_LENGTH_MS = 3 * HOUR;
/** A delay change smaller than this is not worth a notification. */
const DELAY_STEP_MIN = 10;

/** Mail search: booking confirmations, e-tickets and boarding passes of the operators most mails come from. */
export const TRIP_MAIL_QUERY =
  '-in:spam -in:trash -in:sent (subject:(vol OR flight OR train OR billet OR e-billet OR "carte d\'embarquement" OR "boarding pass" OR réservation OR booking OR itinéraire OR itinerary OR voyage OR trip OR confirmation) OR from:(sncf-connect.com OR sncf.com OR ouigo.com OR eurostar.com OR airfrance.fr OR airfrance.com OR klm.com OR easyjet.com OR transavia.com OR ryanair.com OR vueling.com OR lufthansa.com OR ba.com OR iberia.com OR trenitalia.com OR lyria.com OR trainline.com OR opodo.fr OR expedia.fr OR booking.com OR kayak.fr OR lastminute.com))';

export const tripStatusLabel = (s: TripStatus, lang: UiLanguage) => t(`trip.status.${s}` as MessageKey, {}, lang);

function titleOf(kind: TripKind, number: string, carrier: string | null): string {
  if (kind === "flight") return number;
  const c = carrier?.trim();
  return c && c.length <= 24 && !/\d/.test(c) ? `${c.toUpperCase()} ${number}` : `Train ${number}`;
}

function defaultUrl(kind: TripKind, number: string): string {
  return kind === "flight" ? `https://www.flightradar24.com/data/flights/${number.replace(/\s+/g, "").toLowerCase()}` : "https://www.sncf-connect.com/app/trips/upcoming";
}

function toTrip(r: Row, lang: UiLanguage, checkedAt?: string): Trip {
  const kind = KIND_BY_LABEL.get(r.type) ?? "flight";
  const status = STATUS_BY_LABEL.get(r.statut) ?? "unknown";
  const opt = <K extends string, V>(k: K, v: V | null | undefined) => (v === null || v === undefined || v === "" ? {} : ({ [k]: v } as Record<K, V>));
  return {
    id: r.id,
    kind,
    number: r.numero,
    title: titleOf(kind, r.numero, r.compagnie),
    ...opt("label", r.libelle),
    ...opt("carrier", r.compagnie),
    ...opt("from", r.depart_lieu),
    ...opt("fromCode", r.depart_code),
    ...opt("to", r.arrivee_lieu),
    ...opt("toCode", r.arrivee_code),
    departure: r.depart_prevu,
    ...opt("departureEstimated", r.depart_estime),
    ...opt("arrival", r.arrivee_prevue),
    ...opt("arrivalEstimated", r.arrivee_estimee),
    timeZone: r.depart_fuseau && validZone(r.depart_fuseau) ? r.depart_fuseau : DEFAULT_TZ,
    ...opt("terminal", r.terminal),
    ...opt("gate", r.porte),
    ...opt("seat", r.place),
    ...opt("reference", r.reference),
    status,
    statusLabel: tripStatusLabel(status, lang),
    ...opt("delayMin", r.retard_min),
    ...opt("lastInfo", r.dernier_evenement),
    url: r.lien ?? defaultUrl(kind, r.numero),
    ...opt("source", r.source),
    ...opt("mailId", r.mail_id),
    ...opt("checkedAt", checkedAt ?? r.verifie_at),
    ...opt("error", r.erreur),
    createdAt: r.created_at,
    ...opt("archivedAt", r.archived_at),
  };
}

/** When the trip leaves: the expected time when a source gave one. */
export const leavesAt = (p: Pick<Trip, "departure" | "departureEstimated">) => Date.parse(p.departureEstimated ?? p.departure);
/** When the trip is over. */
export const endsAt = (p: Pick<Trip, "departure" | "departureEstimated" | "arrival" | "arrivalEstimated">) =>
  Date.parse(p.arrivalEstimated ?? p.arrival ?? "") || leavesAt(p) + DEFAULT_LENGTH_MS;

/** "CDG → NCE", "Paris Gare de Lyon → Lyon Part Dieu". */
export function routeOf(p: Pick<Trip, "kind" | "from" | "fromCode" | "to" | "toCode">): string {
  const place = (name?: string, code?: string) => (p.kind === "flight" ? (code ?? name) : (name ?? code));
  const a = place(p.from, p.fromCode);
  const b = place(p.to, p.toCode);
  return a && b ? `${a} → ${b}` : (a ?? (b ? `→ ${b}` : ""));
}

const locale = (lang: UiLanguage) => (lang === "fr" ? "fr-FR" : "en-GB");

export function formatTime(instant: string | number, tz: string, lang: UiLanguage): string {
  return new Intl.DateTimeFormat(locale(lang), { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(instant));
}

export function formatDayTime(instant: string | number, tz: string, lang: UiLanguage): string {
  return new Intl.DateTimeFormat(locale(lang), { timeZone: tz, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(instant));
}

/** "Paris Gare de Lyon" → "Paris": the big word of a train card, where a flight shows its airport code. */
const cityOf = (station: string) => station.split(/\s+/)[0]!.slice(0, 16);

/**
 * The `::flight` card the app draws (docs/protocol.md), `mode: "train"` for a train: route, times of the departure
 * place (the expected one first when late), terminal, gate or platform, seat, status.
 */
export function tripCard(p: Trip, lang: UiLanguage = DEFAULT_UI_LANGUAGE): string {
  const tz = p.timeZone;
  const time = (scheduled?: string, expected?: string) =>
    scheduled ? (expected && expected !== scheduled ? `${formatTime(expected, tz, lang)} (${formatTime(scheduled, tz, lang)})` : formatTime(scheduled, tz, lang)) : undefined;
  const end = (code: string | undefined, name: string | undefined) =>
    p.kind === "flight" ? { code: code ?? (name ? name.slice(0, 3).toUpperCase() : "?"), ...(name ? { city: name } : {}) } : { code: name ? cityOf(name) : "?", ...(name ? { city: name } : {}) };
  const card = {
    ...(p.kind === "train" ? { mode: "train" } : {}),
    id: p.id,
    number: p.title,
    ...(p.carrier ? { airline: p.carrier } : {}),
    date: new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(p.departure)),
    from: { ...end(p.fromCode, p.from), ...(time(p.departure, p.departureEstimated) ? { time: time(p.departure, p.departureEstimated) } : {}), ...(p.terminal ? { terminal: p.terminal } : {}) },
    to: { ...end(p.toCode, p.to), ...(time(p.arrival, p.arrivalEstimated) ? { time: time(p.arrival, p.arrivalEstimated) } : {}) },
    ...(p.gate ? { gate: p.gate } : {}),
    ...(p.seat ? { seats: p.seat } : {}),
    status: p.delayMin && p.status === "delayed" ? `${p.statusLabel} +${p.delayMin} min` : p.statusLabel,
    statusKind: p.status,
    url: `nuo://data/voyages/${p.id}`,
  };
  return `::flight ${JSON.stringify(card)}`;
}

/**
 * Flights and trains live in the `voyages` collection of the profile's data.db, so the app lists them like any other
 * collection and agents read `v_voyages`. The gateway finds them in the mails, asks their status as the departure
 * comes near, and pushes what changes (a delay, a gate or a platform, a cancellation). They are in the agenda, where
 * the iPhone's « Partir maintenant » counts back from the time to be at the station or the airport.
 */
export class Trips {
  private timer?: ReturnType<typeof setInterval>;
  private mailTimer?: ReturnType<typeof setInterval>;
  private running = false;
  private scanning?: Promise<Trip[]>;
  private readonly clock: () => number;
  private checks = new Map<string, string>();
  private inflight = new Map<string, Promise<Trip | undefined>>();

  constructor(
    private db: Database,
    private sources: TripSources,
    private pusher: Pusher,
    private devices: () => Device[],
    private o: TripOptions = {},
    private mail?: TripMailSource,
  ) {
    this.clock = o.clock ?? Date.now;
  }

  configured(kind: TripKind): boolean {
    return !!this.sources[kind];
  }

  get mailScan(): boolean {
    return !!this.mail;
  }

  start() {
    if (this.timer || this.o.autoStart === false) return;
    this.timer = setInterval(() => void this.tick(), this.o.intervalMs ?? 10 * 60_000);
    void this.tick();
    if (this.mail) {
      this.mailTimer = setInterval(() => void this.scanMail().catch(() => {}), this.o.mailIntervalMs ?? 30 * 60_000);
      void this.scanMail().catch(() => {});
    }
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    if (this.mailTimer) clearInterval(this.mailTimer);
    this.timer = this.mailTimer = undefined;
  }

  private lang(): UiLanguage {
    return this.o.language?.() ?? DEFAULT_UI_LANGUAGE;
  }

  private row(id: string): Row | undefined {
    return (this.db.query("SELECT * FROM voyages WHERE id = ?").get(id) as Row | null) ?? undefined;
  }

  private trip(r: Row): Trip {
    return toTrip(r, this.lang(), this.checks.get(r.id));
  }

  get(id: string): Trip | undefined {
    const r = this.row(id);
    return r ? this.trip(r) : undefined;
  }

  /** Trips to come or under way, the next one first; `includeDone` adds the past and cancelled ones. */
  list(o: { includeDone?: boolean } = {}): Trip[] {
    const rows = this.db.query("SELECT * FROM voyages WHERE archived_at IS NULL ORDER BY depart_prevu").all() as Row[];
    const now = this.clock();
    const trips = rows.map((r) => this.trip(r));
    return o.includeDone ? trips.reverse() : trips.filter((p) => endsAt(p) + KEEP_AFTER_MS > now && p.status !== "cancelled" && p.status !== "arrived");
  }

  /** The trip of this kind and number leaving on the same day, if any. */
  private sameTrip(kind: TripKind, number: string, departure: string): Row | undefined {
    return (
      (this.db
        .query("SELECT * FROM voyages WHERE type = ? AND numero = ? AND substr(depart_prevu, 1, 10) = ? AND archived_at IS NULL")
        .get(TRIP_KIND_LABELS[kind], number, departure.slice(0, 10)) as Row | null) ?? undefined
    );
  }

  /**
   * Adds the trip, or completes the one already known (same kind, number and day): fields it lacks are filled, a label
   * given replaces its own. Then asks its status when it leaves soon. `created` says whether it is new.
   */
  async add(d: TripDraft): Promise<{ trip: Trip; created: boolean }> {
    const kind = d.kind === "train" ? "train" : d.kind === "flight" ? "flight" : undefined;
    if (!kind) throw new TripError(400, t("trip.invalidKind"));
    const number = cleanTripNumber(kind, d.number ?? "");
    if (!number) throw new TripError(400, t("trip.invalidNumber"));
    const tz = validZone(d.timeZone) ? d.timeZone : DEFAULT_TZ;
    const departure = toInstant(d.departure, tz);
    if (!departure) throw new TripError(400, t("trip.invalidDeparture"));
    let arrival = toInstant(d.arrival, tz);
    if (arrival && Date.parse(arrival) <= Date.parse(departure)) arrival = undefined;
    const clip = (s: string | undefined, n = 120) => (s?.trim() ? head(s.trim(), n) : null);
    const fields = {
      libelle: clip(d.label),
      compagnie: clip(d.carrier, 60),
      depart_lieu: clip(d.from),
      depart_code: d.fromCode && /^[A-Za-z]{3}$/.test(d.fromCode) ? d.fromCode.toUpperCase() : null,
      arrivee_lieu: clip(d.to),
      arrivee_code: d.toCode && /^[A-Za-z]{3}$/.test(d.toCode) ? d.toCode.toUpperCase() : null,
      arrivee_prevue: arrival ?? null,
      depart_fuseau: tz === DEFAULT_TZ && !d.timeZone ? null : tz,
      terminal: clip(d.terminal, 20),
      porte: clip(d.gate, 20),
      place: clip(d.seat, 60),
      reference: clip(d.reference, 40),
      source: d.source ?? "bot",
      mail_id: clip(d.mailId, 200),
    };
    const existing = this.sameTrip(kind, number, departure);
    let id: string;
    if (existing) {
      id = existing.id;
      const set: string[] = [];
      const values: (string | null)[] = [];
      for (const [k, v] of Object.entries(fields) as [keyof typeof fields, string | null][]) {
        if (v === null || k === "source") continue;
        // A label given replaces; every other field only fills a gap.
        if (k !== "libelle" && existing[k as keyof Row] !== null) continue;
        if (existing[k as keyof Row] === v) continue;
        set.push(`${k} = ?`);
        values.push(v);
      }
      if (set.length) asApp(this.db, () => this.db.query(`UPDATE voyages SET ${set.join(", ")}, updated_at = ${NOW_SQL} WHERE id = ?`).run(...values, id));
    } else {
      const max = this.o.maxActive ?? 50;
      if (this.list().length >= max) throw new TripError(429, t("trip.tooMany", { max }));
      const cols = Object.keys(fields);
      const row = asApp(this.db, () =>
        this.db
          .query(`INSERT INTO voyages (type, numero, depart_prevu, statut, ${cols.join(", ")}) VALUES (?, ?, ?, ?, ${cols.map(() => "?").join(", ")}) RETURNING id`)
          .get(TRIP_KIND_LABELS[kind], number, departure, TRIP_STATUS_LABELS.scheduled, ...Object.values(fields)),
      ) as { id: string };
      id = row.id;
    }
    const soon = Date.parse(departure) - this.clock() < (this.o.aheadMs ?? 48 * HOUR);
    const trip = (soon ? await this.refresh(id, { notify: false, manual: true }) : undefined) ?? this.get(id)!;
    return { trip, created: !existing };
  }

  archive(id: string): Trip {
    const r = this.row(id);
    if (!r || r.archived_at) throw new TripError(404, t("trip.notFound"));
    asApp(this.db, () => this.db.query(`UPDATE voyages SET archived_at = ${NOW_SQL}, updated_at = ${NOW_SQL} WHERE id = ?`).run(id));
    return this.get(id)!;
  }

  /** Asks the trip's source; calls for the same trip share one request, a manual one soon after a check answers from it. */
  refresh(id: string, o: { notify?: boolean; manual?: boolean } = {}): Promise<Trip | undefined> {
    const running = this.inflight.get(id);
    if (running) return running;
    const p = this.check(id, o).finally(() => this.inflight.delete(id));
    this.inflight.set(id, p);
    return p;
  }

  private async check(id: string, o: { notify?: boolean; manual?: boolean }): Promise<Trip | undefined> {
    const r = this.row(id);
    if (!r) return undefined;
    const before = this.trip(r);
    const source: TripSource | undefined = this.sources[before.kind];
    if (!source) return before;
    const last = this.checks.get(id) ?? r.verifie_at ?? undefined;
    if (o.manual && last && this.clock() - Date.parse(last) < (this.o.minRecheckMs ?? 5 * 60_000)) return before;
    const checkedAt = new Date(this.clock()).toISOString();
    try {
      const u = await source.status({ number: before.number, departure: before.departure, timeZone: before.timeZone, fromCode: before.fromCode, from: before.from, to: before.to });
      if (u) this.apply(r, u, checkedAt);
    } catch (e) {
      const error = ((e as Error)?.message ?? String(e)).slice(0, 300);
      if (error !== r.erreur) asApp(this.db, () => this.db.query(`UPDATE voyages SET erreur = ?, verifie_at = ? WHERE id = ?`).run(error, checkedAt, id));
    }
    this.checks.set(id, checkedAt);
    const after = this.get(id)!;
    if (o.notify !== false) await this.notifyChanges(before, after);
    return after;
  }

  private apply(r: Row, u: TripUpdate, checkedAt: string) {
    // A source that lost the flight for a moment never replaces a known status.
    const status = u.status === "unknown" && r.statut !== TRIP_STATUS_LABELS.unknown ? (STATUS_BY_LABEL.get(r.statut) ?? "unknown") : u.status;
    const keep = <T>(v: T | undefined, old: T | null) => (v === undefined || v === null || v === "" ? old : v);
    // The scheduled departure keeps its day (the row's key): a source's time only corrects it within that day.
    const departure = u.departure && u.departure.slice(0, 10) === r.depart_prevu.slice(0, 10) ? u.departure : r.depart_prevu;
    const next = {
      statut: TRIP_STATUS_LABELS[status],
      compagnie: keep(u.carrierName, r.compagnie),
      depart_lieu: keep(u.from, r.depart_lieu),
      depart_code: keep(u.fromCode, r.depart_code),
      arrivee_lieu: keep(u.to, r.arrivee_lieu),
      arrivee_code: keep(u.toCode, r.arrivee_code),
      depart_prevu: departure,
      depart_estime: u.departureEstimated ?? null,
      arrivee_prevue: keep(u.arrival, r.arrivee_prevue),
      arrivee_estimee: u.arrivalEstimated ?? null,
      depart_fuseau: keep(u.timeZone, r.depart_fuseau),
      terminal: keep(u.terminal, r.terminal),
      porte: keep(u.gate, r.porte),
      retard_min: u.delayMin ?? null,
      dernier_evenement: keep(u.note, r.dernier_evenement),
      lien: keep(u.url, r.lien),
      erreur: null as string | null,
    };
    const changed = (Object.keys(next) as (keyof typeof next)[]).some((k) => next[k] !== r[k as keyof Row]);
    if (!changed) return;
    const cols = Object.keys(next) as (keyof typeof next)[];
    asApp(this.db, () =>
      this.db
        .query(`UPDATE voyages SET ${cols.map((c) => `${c} = ?`).join(", ")}, verifie_at = ?, updated_at = ${NOW_SQL} WHERE id = ?`)
        .run(...cols.map((c) => next[c]), checkedAt, r.id),
    );
  }

  /** What changed that the traveller must know: one push, its parts joined. */
  changes(before: Trip, after: Trip): string[] {
    const lang = this.lang();
    const parts: string[] = [];
    if (after.status === "cancelled" && before.status !== "cancelled") return [t("trip.change.cancelled", {}, lang)];
    if (after.status === "diverted" && before.status !== "diverted") parts.push(t("trip.change.diverted", {}, lang));
    const was = before.delayMin ?? 0;
    const now = after.delayMin ?? 0;
    if (after.status !== "arrived" && after.status !== "departed" && Math.abs(now - was) >= DELAY_STEP_MIN) {
      parts.push(now >= DELAY_STEP_MIN ? t("trip.change.delayed", { min: now }, lang) : t("trip.change.onTime", {}, lang));
    }
    if (after.gate && after.gate !== before.gate) parts.push(t(after.kind === "flight" ? "trip.change.gate" : "trip.change.platform", { gate: after.gate }, lang));
    if (after.status === "boarding" && before.status !== "boarding") parts.push(t("trip.change.boarding", {}, lang));
    return parts;
  }

  private async notifyChanges(before: Trip, after: Trip) {
    const parts = this.changes(before, after);
    if (!parts.length) return;
    const lang = this.lang();
    const icon = after.kind === "flight" ? "✈️" : "🚄";
    const title = t("trip.pushTitle", { icon, trip: after.title, changes: parts.join(", ") }, lang);
    const time = formatTime(leavesAt(after), after.timeZone, lang);
    const route = routeOf(after);
    const body = [
      after.status === "cancelled" ? t("trip.pushBodyCancelled", { time: formatDayTime(after.departure, after.timeZone, lang) }, lang) : t("trip.pushBody", { time }, lang),
      after.terminal && after.kind === "flight" ? t("trip.terminal", { terminal: after.terminal }, lang) : "",
      route,
      after.lastInfo && after.lastInfo !== before.lastInfo ? after.lastInfo : "",
    ]
      .filter(Boolean)
      .join(" · ");
    await this.push(after, title, body, `trip-${after.id}-${Bun.hash(parts.join("|")).toString(36)}`);
  }

  private async push(p: Trip, title: string, body: string, messageId: string, defer?: "other") {
    const url = `nuo://data/voyages/${p.id}`;
    await Promise.all(
      this.devices().map((d) =>
        this.pusher.send(d, { title, body, category: "nuo.trip", messageId, url, destination: { kind: "link", url }, ...(defer ? { defer } : {}) }).catch(() => {}),
      ),
    );
  }

  /** How long a check stays good: the closer the departure, the more often. */
  private dueAfter(p: Trip, now: number): number | undefined {
    const leaves = leavesAt(p);
    const ends = endsAt(p);
    if (DONE_STATUSES.has(p.status) || ends + HOUR < now) return undefined;
    if (leaves - now > (this.o.aheadMs ?? 48 * HOUR)) return undefined;
    if (leaves - now > 6 * HOUR) return 3 * HOUR;
    if (leaves > now) return 20 * 60_000;
    return 30 * 60_000;
  }

  /** Refreshes, one at a time, the trips that leave soon or are under way and whose last check is old enough. */
  async tick(): Promise<number> {
    if (this.running) return 0;
    this.running = true;
    try {
      const now = this.clock();
      const due = this.list()
        .filter((p) => this.sources[p.kind])
        .filter((p) => {
          const every = this.dueAfter(p, now);
          const last = p.checkedAt ? Date.parse(p.checkedAt) : 0;
          return every !== undefined && now - last >= every;
        });
      for (const p of due) await this.refresh(p.id);
      return due.length;
    } finally {
      this.running = false;
    }
  }

  // Mails

  /**
   * Reads the booking mails of every Google account with Gmail: the last 30 days the first time, the last 3 days
   * afterwards. A mail is read once; a trip already gone or more than a year away is left out. Each new trip is
   * pushed once.
   */
  scanMail(): Promise<Trip[]> {
    if (!this.mail) return Promise.resolve([]);
    this.scanning ??= this.readMails().finally(() => (this.scanning = undefined));
    return this.scanning;
  }

  private async readMails(): Promise<Trip[]> {
    const mail = this.mail!;
    const meta = this.o.meta;
    const seen: string[] = JSON.parse(meta?.get("trips.mail.seen") ?? "[]");
    const seenSet = new Set(seen);
    const now = this.clock();
    const added: Trip[] = [];
    for (const account of mail.accounts()) {
      // An account added later gets its own first, longer look back.
      const first = !meta?.get(`trips.mail.scannedAt.${account}`);
      let ids: string[];
      try {
        ids = await mail.search(account, `newer_than:${first ? 30 : 3}d ${TRIP_MAIL_QUERY}`, first ? 50 : 25);
      } catch {
        continue;
      }
      for (const id of ids) {
        const key = `${account}:${id}`;
        if (seenSet.has(key)) continue;
        let message: MailInput;
        try {
          message = await mail.read(account, id);
        } catch {
          continue;
        }
        seenSet.add(key);
        seen.push(key);
        for (const draft of tripsFromMail({ ...message, id })) {
          const leaves = Date.parse(draft.departure);
          if (!(leaves > now - HOUR && leaves < now + 366 * 86_400_000)) continue;
          try {
            const { trip, created } = await this.add(draft);
            if (created) {
              added.push(trip);
              await this.notifyFound(trip);
            }
          } catch {}
        }
      }
      meta?.set(`trips.mail.scannedAt.${account}`, new Date(now).toISOString());
    }
    meta?.set("trips.mail.seen", JSON.stringify(seen.slice(-500)));
    return added;
  }

  private async notifyFound(p: Trip) {
    const lang = this.lang();
    const icon = p.kind === "flight" ? "✈️" : "🚄";
    const title = t("trip.foundTitle", { icon, trip: p.title }, lang);
    const body = [formatDayTime(p.departure, p.timeZone, lang), routeOf(p)].filter(Boolean).join(" · ");
    await this.push(p, title, body, `trip-${p.id}-found`, "other");
  }
}
