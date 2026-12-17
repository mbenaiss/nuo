import { zonedToUtc } from "../scheduler/cron";

export type TripKind = "flight" | "train";

export type TripStatus = "scheduled" | "on_time" | "delayed" | "boarding" | "departed" | "arrived" | "cancelled" | "diverted" | "unknown";

/**
 * Labels stored in the `statut` select column of the `voyages` collection (011_voyages.sql): stored values, French in
 * every database, never shown as such (`tripStatusLabel`).
 */
export const TRIP_STATUS_LABELS: Record<TripStatus, string> = {
  scheduled: "Prévu",
  on_time: "À l'heure",
  delayed: "Retardé",
  boarding: "Embarquement",
  departed: "Parti",
  arrived: "Arrivé",
  cancelled: "Annulé",
  diverted: "Dérouté",
  unknown: "Inconnu",
};

/** Stored in the `type` column. */
export const TRIP_KIND_LABELS: Record<TripKind, string> = { flight: "Vol", train: "Train" };

/** Nothing more will happen to the trip: no more checks. */
export const DONE_STATUSES: ReadonlySet<TripStatus> = new Set(["arrived", "cancelled"]);

/** What a mail, a bot or the app says about one flight or one train. */
export interface TripDraft {
  kind: TripKind;
  /** `AF 1234`, `6609`: see `cleanTripNumber`. */
  number: string;
  /** Scheduled departure, an instant (ISO 8601 with offset), or a wall-clock time `YYYY-MM-DDTHH:MM` in `timeZone`. */
  departure: string;
  arrival?: string;
  /** IANA zone of the departure; Europe/Paris when unknown. */
  timeZone?: string;
  /** "Air France", "TGV INOUI", "OUIGO". */
  carrier?: string;
  from?: string;
  fromCode?: string;
  to?: string;
  toCode?: string;
  terminal?: string;
  gate?: string;
  seat?: string;
  reference?: string;
  label?: string;
  mailId?: string;
  source?: "mail" | "bot" | "app";
}

export const DEFAULT_TZ = "Europe/Paris";

/**
 * `af1234`, `AF 01234`, `AF-1234` → `AF 1234`; a train number keeps its digits only. Undefined when it is not one.
 */
export function cleanTripNumber(kind: TripKind, raw: string): string | undefined {
  const s = raw.trim().toUpperCase().replace(/[\s\-.]/g, "");
  if (kind === "train") {
    const digits = s.replace(/^[A-Z]+/, "");
    return /^\d{2,6}$/.test(digits) ? digits.replace(/^0+(?=\d)/, "") : undefined;
  }
  const m = /^([A-Z0-9]{2})(\d{1,4})([A-Z]?)$/.exec(s);
  if (!m || !/[A-Z]/.test(m[1]!)) return undefined;
  return `${m[1]} ${String(Number(m[2]))}${m[3]}`;
}

const WALL_CLOCK = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/;

/**
 * An instant as ISO 8601 UTC. A time with an offset (or `Z`) is that instant; a wall-clock time without one is read in
 * `tz`. Undefined when it is neither.
 */
export function toInstant(value: string | undefined, tz = DEFAULT_TZ): string | undefined {
  const s = value?.trim();
  if (!s) return undefined;
  const wall = WALL_CLOCK.exec(s);
  if (wall) {
    const [, y, mo, d, h, mi] = wall.map(Number) as number[];
    const at = zonedToUtc(y!, mo!, d!, h!, mi!, tz);
    return Number.isFinite(at) ? new Date(at).toISOString() : undefined;
  }
  // `2026-12-20 09:05Z`, `2026-12-20 10:05+01:00` (AeroDataBox writes a space).
  const t = Date.parse(s.replace(/^(\d{4}-\d{2}-\d{2}) /, "$1T"));
  return Number.isNaN(t) ? undefined : new Date(t).toISOString();
}

/** `YYYY-MM-DD` of an instant in `tz`. */
export function localDay(instant: string | number, tz = DEFAULT_TZ): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(instant));
}

export function validZone(tz: string | undefined): tz is string {
  if (!tz) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
