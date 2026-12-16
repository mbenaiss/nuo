import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { HttpError } from "../bots/service";
import { t, type UiLanguage } from "../i18n/language";

/**
 * One reading of the car's OBD adapter, taken by the iPhone (docs/car-obd.md): by itself when it got in the car
 * (`auto`), or for a bot's `obd_read` / `obd_codes` (`asked`), or right after `obd_clear_codes` (`cleared`).
 */
export interface CarReading {
  id: string;
  at: string;
  kind: "auto" | "asked" | "cleared";
  adapter?: string;
  vin?: string;
  protocol?: string;
  /** The adapter answered but not the car: the contact was off, only the battery was read. */
  ignition?: "off";
  battery_v?: number;
  check_engine_light?: boolean;
  codes_count?: number;
  stored?: string[];
  pending?: string[];
  permanent?: string[];
  /** Engine figures by name, unit in the name: coolant_temp_c, fuel_level_pct, odometer_km… */
  values: Record<string, number>;
}

/** What rings the user: codes the previous reading did not have, and whether the check engine light came on. */
export interface CarSignal {
  codes: string[];
  lit: boolean;
}

export function carAlert(signal: CarSignal, lang: UiLanguage): { title: string; body: string } {
  const title = t(signal.lit ? "car.lightTitle" : "car.codeTitle", {}, lang);
  if (!signal.codes.length) return { title, body: t("car.lightBody", {}, lang) };
  return { title, body: t(signal.codes.length > 1 ? "car.codesBody" : "car.codeBody", { codes: signal.codes.join(", ") }, lang) };
}

/** The history kept: a year of daily drives with room to spare. */
export const MAX_READINGS = 3000;
/** What one request may bring: the iPhone sends what waited, 100 at a time. */
export const MAX_BATCH = 200;
const KINDS = new Set(["auto", "asked", "cleared"]);
const CODE = /^[PCBU][0-3][0-9A-F]{3}$/;
const KEY = /^[a-z][a-z0-9_]{0,40}$/;
const META = new Set(["id", "at", "kind", "adapter", "vin", "protocol", "ignition", "battery_v", "check_engine_light", "codes_count", "stored", "pending", "permanent", "values", "samples", "not_available", "cut_short", "cleared"]);
/** Codes newer than this do not ring: a backlog the iPhone sends days later only goes in the history. */
const ALERT_WINDOW_MS = 2 * 24 * 3600_000;

const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v * 100) / 100 : undefined);
const codes = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((c): c is string => typeof c === "string" && CODE.test(c)))].slice(0, 50) : undefined);

/** What the iPhone sent, kept only in the shape above; undefined for what is not a reading. */
export function parseReading(raw: unknown, now: number): CarReading | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  const id = text(r.id, 64);
  const at = typeof r.at === "string" ? Date.parse(r.at) : NaN;
  if (!id || !Number.isFinite(at) || at > now + 24 * 3600_000) return undefined;
  const values: Record<string, number> = {};
  const nested = r.values && typeof r.values === "object" && !Array.isArray(r.values) ? (r.values as Record<string, unknown>) : {};
  for (const [k, v] of [...Object.entries(r), ...Object.entries(nested)]) {
    const n = num(v);
    if (n !== undefined && KEY.test(k) && !META.has(k) && Object.keys(values).length < 60) values[k] = n;
  }
  const reading: CarReading = { id, at: new Date(at).toISOString(), kind: KINDS.has(r.kind as string) ? (r.kind as CarReading["kind"]) : "asked", values };
  const adapter = text(r.adapter, 60);
  const vin = text(r.vin, 17);
  const protocol = text(r.protocol, 80);
  if (adapter) reading.adapter = adapter;
  if (vin && /^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) reading.vin = vin;
  if (protocol) reading.protocol = protocol;
  if (r.ignition === "off") reading.ignition = "off";
  const battery = num(r.battery_v);
  if (battery !== undefined) reading.battery_v = battery;
  if (typeof r.check_engine_light === "boolean") reading.check_engine_light = r.check_engine_light;
  const count = num(r.codes_count);
  if (count !== undefined) reading.codes_count = count;
  for (const k of ["stored", "pending", "permanent"] as const) {
    const c = codes(r[k]);
    if (c) reading[k] = c;
  }
  return reading;
}

/**
 * The car's readings, kept in one JSON file next to data.db: the iPhone sends them, the bots read them with
 * `car_history`, and a new fault code or the check engine light coming on rings the user's devices.
 */
export class CarLog {
  constructor(
    private file: string,
    private now: () => number = Date.now,
  ) {}

  readings(): CarReading[] {
    if (!existsSync(this.file)) return [];
    try {
      const raw = JSON.parse(readFileSync(this.file, "utf8")) as { readings?: CarReading[] };
      return Array.isArray(raw.readings) ? raw.readings : [];
    } catch (e) {
      console.warn(`[car] unreadable ${this.file}: ${(e as Error).message}`);
      return [];
    }
  }

  private write(readings: CarReading[]) {
    mkdirSync(dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, JSON.stringify({ readings }));
    renameSync(tmp, this.file);
  }

  /** Adds what is new (a reading sent twice is kept once); says what to ring the user about, if anything. */
  add(body: unknown): { added: number; signal?: CarSignal } {
    const list = body && typeof body === "object" && !Array.isArray(body) ? (body as { readings?: unknown }).readings : undefined;
    if (!Array.isArray(list)) throw new HttpError(400, "readings must be an array");
    if (list.length > MAX_BATCH) throw new HttpError(413, `at most ${MAX_BATCH} readings at a time`);
    const now = this.now();
    const all = this.readings();
    const known = new Set(all.map((r) => r.id));
    const fresh: CarReading[] = [];
    for (const raw of list) {
      const r = parseReading(raw, now);
      if (r && !known.has(r.id)) {
        known.add(r.id);
        fresh.push(r);
      }
    }
    if (!fresh.length) return { added: 0 };
    const merged = [...all, ...fresh].sort((a, b) => a.at.localeCompare(b.at)).slice(-MAX_READINGS);
    this.write(merged);
    return { added: fresh.length, signal: this.signalFor(merged, new Set(fresh.map((r) => r.id)), now) };
  }

  /** The latest new reading that brought a code the previous reading of the codes did not have, or lit the light. */
  private signalFor(readings: CarReading[], fresh: Set<string>, now: number): CarSignal | undefined {
    let previous: CarReading | undefined;
    let signal: CarSignal | undefined;
    for (const r of readings) {
      if (r.stored === undefined && r.check_engine_light === undefined) continue;
      if (fresh.has(r.id) && now - Date.parse(r.at) <= ALERT_WINDOW_MS && r.kind !== "cleared") {
        const before = new Set([...(previous?.stored ?? []), ...(previous?.pending ?? [])]);
        const added = [...(r.stored ?? []), ...(r.pending ?? [])].filter((c) => !before.has(c));
        const lit = r.check_engine_light === true && previous?.check_engine_light !== true;
        if (added.length || lit) signal = { codes: [...new Set(added)], lit };
      }
      previous = r;
    }
    return signal;
  }

  /** `car_history`: the last reading in full, the readings of the period, and each code's first and last sighting. */
  history(args: Record<string, unknown>): Record<string, unknown> {
    const days = Math.min(Math.max(Math.round(num(args.days) ?? 30), 1), 400);
    const max = Math.min(Math.max(Math.round(num(args.max) ?? 40), 1), 300);
    const keys = Array.isArray(args.values) ? args.values.filter((k): k is string => typeof k === "string") : undefined;
    const all = this.readings();
    if (!all.length) {
      return {
        readings: [],
        note: "No reading yet: the iPhone sends one each time it gets in the car with the OBD adapter plugged in and Nuo allowed to use it (Settings › Bot access › Car). A reading taken while the gateway could not be reached arrives later.",
      };
    }
    const since = this.now() - days * 24 * 3600_000;
    const period = all.filter((r) => Date.parse(r.at) >= since);
    const pick = (r: CarReading): CarReading => (keys ? { ...r, values: Object.fromEntries(Object.entries(r.values).filter(([k]) => keys.includes(k))) } : r);
    const latest = all[all.length - 1]!;
    const lastCodes = [...all].reverse().find((r) => r.stored !== undefined);
    const sightings = new Map<string, { code: string; kinds: Set<string>; first_seen: string; last_seen: string }>();
    for (const r of period) {
      for (const kind of ["stored", "pending", "permanent"] as const) {
        for (const code of r[kind] ?? []) {
          const s = sightings.get(code) ?? { code, kinds: new Set<string>(), first_seen: r.at, last_seen: r.at };
          s.kinds.add(kind);
          s.last_seen = r.at;
          sightings.set(code, s);
        }
      }
    }
    const present = new Set([...(lastCodes?.stored ?? []), ...(lastCodes?.pending ?? []), ...(lastCodes?.permanent ?? [])]);
    const withOdometer = period.filter((r) => r.values.odometer_km !== undefined);
    return {
      latest: pick(latest),
      ...(lastCodes && lastCodes.id !== latest.id ? { latest_codes: { at: lastCodes.at, check_engine_light: lastCodes.check_engine_light, stored: lastCodes.stored, pending: lastCodes.pending, permanent: lastCodes.permanent } } : {}),
      period: { days, readings: period.length, ...(period.length > max ? { shown: max } : {}) },
      codes: [...sightings.values()].map((s) => ({ code: s.code, kinds: [...s.kinds], first_seen: s.first_seen, last_seen: s.last_seen, still_present: present.has(s.code) })),
      ...(withOdometer.length > 1 ? { distance_km: Math.round(withOdometer.at(-1)!.values.odometer_km! - withOdometer[0]!.values.odometer_km!) } : {}),
      readings: period.slice(-max).reverse().map(pick),
    };
  }
}
