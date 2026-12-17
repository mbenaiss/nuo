import type { Fetch } from "../scan/products";
import { zonedToUtc } from "../scheduler/cron";
import { DEFAULT_TZ, localDay, toInstant, validZone, type TripKind, type TripStatus } from "./types";

/** What a status source knows of one flight or train, at the time of asking. */
export interface TripUpdate {
  status: TripStatus;
  carrierName?: string;
  /** Scheduled, then expected (revised or predicted) departure, instants. */
  departure?: string;
  departureEstimated?: string;
  arrival?: string;
  arrivalEstimated?: string;
  from?: string;
  fromCode?: string;
  to?: string;
  toCode?: string;
  timeZone?: string;
  terminal?: string;
  /** Gate of a flight, platform of a train. */
  gate?: string;
  /** Minutes late at departure; 0 when on time. */
  delayMin?: number;
  /** The operator's own words: "Panne de signalisation", "Retard de l'appareil". */
  note?: string;
  url?: string;
  source: "aerodatabox" | "sncf";
}

export interface TripQuery {
  number: string;
  /** Scheduled departure, an instant. */
  departure: string;
  timeZone?: string;
  fromCode?: string;
  from?: string;
  to?: string;
}

export interface TripSource {
  readonly kind: TripKind;
  /** Undefined when the source does not know this flight or train on that day. */
  status(q: TripQuery): Promise<TripUpdate | undefined>;
}

export class TripSourceError extends Error {}

const TIMEOUT_MS = 10_000;
const minutesBetween = (a: string | undefined, b: string | undefined) => (a && b ? Math.round((Date.parse(b) - Date.parse(a)) / 60_000) : undefined);

// AeroDataBox (flights)

type Movement = {
  airport?: { iata?: string; name?: string; shortName?: string; municipalityName?: string; timeZone?: string };
  scheduledTime?: { utc?: string; local?: string };
  revisedTime?: { utc?: string; local?: string };
  predictedTime?: { utc?: string; local?: string };
  runwayTime?: { utc?: string; local?: string };
  /** Older versions of the API. */
  scheduledTimeUtc?: string;
  actualTimeUtc?: string;
  terminal?: string;
  gate?: string;
};
type AeroFlight = { number?: string; status?: string; airline?: { name?: string }; departure?: Movement; arrival?: Movement };

/** AeroDataBox's `FlightStatus` (Unknown, Expected, EnRoute, CheckIn, Boarding, GateClosed, Departed, Delayed, Approaching, Arrived, Canceled, Diverted, CanceledUncertain). */
export function aeroStatus(status: string | undefined): TripStatus {
  switch ((status ?? "").toLowerCase()) {
    case "expected":
      return "scheduled";
    case "checkin":
      return "on_time";
    case "boarding":
    case "gateclosed":
      return "boarding";
    case "departed":
    case "enroute":
    case "approaching":
      return "departed";
    case "arrived":
      return "arrived";
    case "delayed":
      return "delayed";
    case "canceled":
    case "cancelled":
    case "canceleduncertain":
      return "cancelled";
    case "diverted":
      return "diverted";
    default:
      return "unknown";
  }
}

const utcOf = (t: { utc?: string } | undefined, legacy?: string) => toInstant(t?.utc ?? legacy);

export function aeroUpdate(f: AeroFlight, number: string): TripUpdate {
  const dep = f.departure ?? {};
  const arr = f.arrival ?? {};
  const departure = utcOf(dep.scheduledTime, dep.scheduledTimeUtc);
  const departureEstimated = utcOf(dep.revisedTime, dep.actualTimeUtc) ?? utcOf(dep.predictedTime);
  const arrival = utcOf(arr.scheduledTime, arr.scheduledTimeUtc);
  const arrivalEstimated = utcOf(arr.revisedTime, arr.actualTimeUtc) ?? utcOf(arr.predictedTime);
  const delay = Math.max(0, minutesBetween(departure, departureEstimated) ?? 0);
  let status = aeroStatus(f.status);
  if ((status === "scheduled" || status === "on_time" || status === "unknown") && delay >= 15) status = "delayed";
  if (status === "delayed" && delay < 5 && departureEstimated) status = "on_time";
  const place = (m: Movement) => m.airport?.name ?? m.airport?.shortName ?? m.airport?.municipalityName;
  return {
    status,
    ...(f.airline?.name ? { carrierName: f.airline.name } : {}),
    ...(departure ? { departure } : {}),
    ...(departureEstimated ? { departureEstimated } : {}),
    ...(arrival ? { arrival } : {}),
    ...(arrivalEstimated ? { arrivalEstimated } : {}),
    ...(place(dep) ? { from: place(dep) } : {}),
    ...(dep.airport?.iata ? { fromCode: dep.airport.iata } : {}),
    ...(place(arr) ? { to: place(arr) } : {}),
    ...(arr.airport?.iata ? { toCode: arr.airport.iata } : {}),
    ...(validZone(dep.airport?.timeZone) ? { timeZone: dep.airport!.timeZone } : {}),
    ...(dep.terminal ? { terminal: dep.terminal } : {}),
    ...(dep.gate ? { gate: dep.gate } : {}),
    delayMin: delay,
    url: `https://www.flightradar24.com/data/flights/${number.replace(/\s+/g, "").toLowerCase()}`,
    source: "aerodatabox",
  };
}

/**
 * AeroDataBox, through RapidAPI (`aerodatabox.p.rapidapi.com`, the default) or API.Market (`NUO_AERODATABOX_HOST=
 * prod.api.market`): one call per check, the flight of that local day; with several legs, the one leaving from the
 * trip's airport, else the closest to its scheduled time.
 */
export class AeroDataBoxSource implements TripSource {
  readonly kind = "flight" as const;
  constructor(
    private key: string,
    private fetcher: Fetch = fetch,
    private host = "aerodatabox.p.rapidapi.com",
  ) {}

  async status(q: TripQuery): Promise<TripUpdate | undefined> {
    const number = q.number.replace(/\s+/g, "");
    const day = localDay(q.departure, q.timeZone ?? DEFAULT_TZ);
    const market = this.host.includes("api.market");
    const base = market ? `https://${this.host}/api/v1/aedbx/aerodatabox` : `https://${this.host}`;
    const headers: Record<string, string> = market ? { "x-api-market-key": this.key } : { "X-RapidAPI-Key": this.key, "X-RapidAPI-Host": this.host };
    let res: Response;
    try {
      res = await this.fetcher(`${base}/flights/number/${encodeURIComponent(number)}/${day}?withAircraftImage=false&withLocation=false`, {
        headers: { accept: "application/json", ...headers },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (e) {
      throw new TripSourceError(`AeroDataBox unreachable: ${(e as Error)?.message ?? e}`);
    }
    if (res.status === 204 || res.status === 404) return undefined;
    if (!res.ok) throw new TripSourceError(`AeroDataBox: HTTP ${res.status}`);
    const data = (await res.json().catch(() => undefined)) as AeroFlight[] | AeroFlight | undefined;
    const flights = (Array.isArray(data) ? data : data ? [data] : []).filter((f) => f && typeof f === "object");
    if (!flights.length) return undefined;
    const target = Date.parse(q.departure);
    const scheduled = (f: AeroFlight) => Date.parse(utcOf(f.departure?.scheduledTime, f.departure?.scheduledTimeUtc) ?? "");
    const fromHere = q.fromCode ? flights.filter((f) => f.departure?.airport?.iata === q.fromCode) : [];
    const pool = fromHere.length ? fromHere : flights;
    const best = pool.reduce((a, b) => (Math.abs((scheduled(b) || Infinity) - target) < Math.abs((scheduled(a) || Infinity) - target) ? b : a));
    return aeroUpdate(best, q.number);
  }
}

// SNCF (trains), the Navitia API of api.sncf.com

type StopTime = { stop_point?: { name?: string; label?: string }; departure_time?: string; arrival_time?: string };
type ImpactedStop = {
  stop_point?: { name?: string };
  base_departure_time?: string;
  amended_departure_time?: string;
  base_arrival_time?: string;
  amended_arrival_time?: string;
  departure_status?: string;
  arrival_status?: string;
  stop_time_effect?: string;
  cause?: string;
};
type Disruption = {
  id?: string;
  severity?: { effect?: string; name?: string };
  messages?: { text?: string }[];
  impacted_objects?: { impacted_stops?: ImpactedStop[] }[];
};
type Navitia = {
  vehicle_journeys?: { name?: string; headsign?: string; stop_times?: StopTime[]; disruptions?: { id?: string }[] }[];
  disruptions?: Disruption[];
};

const normalize = (s: string | undefined) =>
  (s ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** The stop the trip means: its name inside the stop's (or the other way round), else none. */
function findStop<T extends { stop_point?: { name?: string } }>(stops: T[], name: string | undefined): number {
  const n = normalize(name);
  if (!n) return -1;
  return stops.findIndex((s) => {
    const sn = normalize(s.stop_point?.name);
    return !!sn && (sn.includes(n) || n.includes(sn));
  });
}

/** `HHMMSS` of `day` in Paris, a day later when the train has passed midnight since `after`. */
function stopInstant(day: string, hhmmss: string | undefined, after?: number): number | undefined {
  if (!hhmmss || !/^\d{6}$/.test(hhmmss)) return undefined;
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  let at = zonedToUtc(y, m, d, Number(hhmmss.slice(0, 2)), Number(hhmmss.slice(2, 4)), DEFAULT_TZ);
  while (after !== undefined && at < after - 3_600_000) at += 86_400_000;
  return at;
}

export function sncfUpdate(data: Navitia, q: TripQuery, now: number): TripUpdate | undefined {
  const vj = data.vehicle_journeys?.[0];
  const stops = vj?.stop_times ?? [];
  if (!vj || !stops.length) return undefined;
  const day = localDay(q.departure, DEFAULT_TZ);
  // Absolute instants of the stops, in order, so a train past midnight stays on the right day.
  const instants: { dep?: number; arr?: number }[] = [];
  let last: number | undefined;
  for (const s of stops) {
    const arr = stopInstant(day, s.arrival_time, last);
    const dep = stopInstant(day, s.departure_time, arr ?? last);
    instants.push({ dep, arr });
    last = dep ?? arr ?? last;
  }
  let fromIdx = findStop(stops, q.from);
  if (fromIdx < 0) {
    // The stop whose departure is the trip's.
    const target = Date.parse(q.departure);
    fromIdx = instants.findIndex((i) => i.dep !== undefined && Math.abs(i.dep - target) < 2 * 60_000);
  }
  if (fromIdx < 0) fromIdx = 0;
  let toIdx = findStop(stops.slice(fromIdx + 1), q.to);
  toIdx = toIdx < 0 ? stops.length - 1 : toIdx + fromIdx + 1;
  const departureMs = instants[fromIdx]?.dep;
  const arrivalMs = instants[toIdx]?.arr ?? instants[toIdx]?.dep;
  const departure = departureMs !== undefined ? new Date(departureMs).toISOString() : undefined;
  const arrival = arrivalMs !== undefined ? new Date(arrivalMs).toISOString() : undefined;

  const mine = new Set((vj.disruptions ?? []).map((d) => d.id).filter(Boolean));
  const disruptions = (data.disruptions ?? []).filter((d) => !mine.size || (d.id && mine.has(d.id)));
  let cancelled = false;
  let departureEstimated: string | undefined;
  let arrivalEstimated: string | undefined;
  let note: string | undefined;
  for (const d of disruptions) {
    const effect = (d.severity?.effect ?? "").toUpperCase();
    const impacted = (d.impacted_objects ?? []).flatMap((o) => o.impacted_stops ?? []);
    const at = (name: string | undefined) => impacted[findStop(impacted, name)];
    const fromStop = at(stops[fromIdx]?.stop_point?.name);
    const toStop = at(stops[toIdx]?.stop_point?.name);
    if (effect === "NO_SERVICE" && !impacted.length) cancelled = true;
    if (fromStop && (fromStop.departure_status === "deleted" || fromStop.stop_time_effect === "deleted")) cancelled = true;
    if (toStop && (toStop.arrival_status === "deleted" || toStop.stop_time_effect === "deleted")) cancelled = true;
    if (departureMs !== undefined && fromStop?.amended_departure_time) {
      const t = stopInstant(day, fromStop.amended_departure_time, departureMs);
      if (t !== undefined) departureEstimated = new Date(t).toISOString();
    }
    if (arrivalMs !== undefined && toStop?.amended_arrival_time) {
      const t = stopInstant(day, toStop.amended_arrival_time, arrivalMs);
      if (t !== undefined) arrivalEstimated = new Date(t).toISOString();
    }
    note ??= d.messages?.find((m) => m.text?.trim())?.text?.trim() ?? fromStop?.cause?.trim() ?? undefined;
  }
  const delay = Math.max(0, minutesBetween(departure, departureEstimated) ?? 0);
  const leaves = Date.parse(departureEstimated ?? departure ?? "");
  const lands = Date.parse(arrivalEstimated ?? arrival ?? "");
  const status: TripStatus = cancelled
    ? "cancelled"
    : now >= lands
      ? "arrived"
      : now >= leaves
        ? "departed"
        : delay >= 5
          ? "delayed"
          : "on_time";
  return {
    status,
    ...(departure ? { departure } : {}),
    ...(departureEstimated && departureEstimated !== departure ? { departureEstimated } : {}),
    ...(arrival ? { arrival } : {}),
    ...(arrivalEstimated && arrivalEstimated !== arrival ? { arrivalEstimated } : {}),
    ...(stops[fromIdx]?.stop_point?.name ? { from: stops[fromIdx]!.stop_point!.name } : {}),
    ...(stops[toIdx]?.stop_point?.name ? { to: stops[toIdx]!.stop_point!.name } : {}),
    timeZone: DEFAULT_TZ,
    delayMin: delay,
    ...(note ? { note: note.slice(0, 300) } : {}),
    source: "sncf",
  };
}

const navitiaTime = (day: string, hhmmss: string) => `${day.replace(/-/g, "")}T${hhmmss}`;

/**
 * SNCF's open API (api.sncf.com, a Navitia key from numerique.sncf.com/startup/api): the train of that number on that
 * day with its real-time disruptions. It knows SNCF trains (TGV INOUI, OUIGO, Intercités, TER), not platforms.
 */
export class SncfSource implements TripSource {
  readonly kind = "train" as const;
  constructor(
    private key: string,
    private fetcher: Fetch = fetch,
    private clock: () => number = Date.now,
  ) {}

  async status(q: TripQuery): Promise<TripUpdate | undefined> {
    const day = localDay(q.departure, DEFAULT_TZ);
    const params = new URLSearchParams({
      filter: `vehicle_journey.name="${q.number.replace(/\D/g, "")}"`,
      since: navitiaTime(day, "000000"),
      until: navitiaTime(day, "235959"),
      data_freshness: "realtime",
      depth: "2",
    });
    let res: Response;
    try {
      res = await this.fetcher(`https://api.sncf.com/v1/coverage/sncf/vehicle_journeys?${params}`, {
        headers: { accept: "application/json", authorization: this.key },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (e) {
      throw new TripSourceError(`SNCF unreachable: ${(e as Error)?.message ?? e}`);
    }
    if (res.status === 404) return undefined;
    if (!res.ok) throw new TripSourceError(`SNCF: HTTP ${res.status}`);
    const data = (await res.json().catch(() => undefined)) as Navitia | undefined;
    return data ? sncfUpdate(data, q, this.clock()) : undefined;
  }
}

export interface TripSources {
  flight?: TripSource;
  train?: TripSource;
}

/** NUO_AERODATABOX_KEY (+ NUO_AERODATABOX_HOST) for flights, NUO_SNCF_API_KEY for trains. */
export function tripSourcesFromEnv(env: Record<string, string | undefined>, fetcher: Fetch = fetch): TripSources {
  return {
    ...(env.NUO_AERODATABOX_KEY ? { flight: new AeroDataBoxSource(env.NUO_AERODATABOX_KEY, fetcher, env.NUO_AERODATABOX_HOST || undefined) } : {}),
    ...(env.NUO_SNCF_API_KEY ? { train: new SncfSource(env.NUO_SNCF_API_KEY, fetcher) } : {}),
  };
}
