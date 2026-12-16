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
  engine_type?: "diesel" | "petrol";
  /** Each self-test of the engine: complete or incomplete since the codes were cleared. */
  readiness?: Record<string, "complete" | "incomplete">;
  /** The figures the car kept when it stored the code that lit the light. */
  freeze_frame?: { code: string; values: Record<string, number> };
  /** The other computers of a PSA car, with their own fault codes. */
  modules?: CarModuleCodes[];
  /** The engine's self-test results (mode 06). */
  tests?: CarTest[];
}

export interface CarModuleCodes {
  module: string;
  answered: boolean;
  protocol?: string;
  codes: { code: string; current?: boolean }[];
}

export interface CarTest {
  monitor: string;
  test: string;
  value: number;
  min: number;
  max: number;
  passed: boolean;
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
const MODULE_CODE = /^[PCBU][0-3][0-9A-F]{3}(-[0-9A-F]{2})?$/;
const KEY = /^[a-z][a-z0-9_]{0,40}$/;
const META = new Set(["id", "at", "kind", "adapter", "vin", "protocol", "ignition", "battery_v", "check_engine_light", "codes_count", "stored", "pending", "permanent", "values", "samples", "not_available", "cut_short", "cleared", "engine_type", "readiness", "freeze_frame", "modules", "tests", "tests_failed", "failed"]);
/** The figures each reading of car_history's list shows, unless the bot names others. */
const BRIEF_FIGURES = ["coolant_temp_c", "fuel_level_pct", "module_voltage_v", "odometer_km", "distance_since_clear_km"];
/** Codes newer than this do not ring: a backlog the iPhone sends days later only goes in the history. */
const ALERT_WINDOW_MS = 2 * 24 * 3600_000;

const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v * 100) / 100 : undefined);
const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : undefined);
const figures = (o: Record<string, unknown>, into: Record<string, number> = {}) => {
  for (const [k, v] of Object.entries(o)) {
    const n = num(v);
    if (n !== undefined && KEY.test(k) && !META.has(k) && Object.keys(into).length < 120) into[k] = n;
  }
  return into;
};
const codes = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((c): c is string => typeof c === "string" && CODE.test(c)))].slice(0, 50) : undefined);

/** What the iPhone sent, kept only in the shape above; undefined for what is not a reading. */
export function parseReading(raw: unknown, now: number): CarReading | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  const id = text(r.id, 64);
  const at = typeof r.at === "string" ? Date.parse(r.at) : NaN;
  if (!id || !Number.isFinite(at) || at > now + 24 * 3600_000) return undefined;
  const values = figures(obj(r.values) ?? {}, figures(r));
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
  if (r.engine_type === "diesel" || r.engine_type === "petrol") reading.engine_type = r.engine_type;
  const readiness = obj(r.readiness);
  if (readiness) {
    reading.readiness = Object.fromEntries(
      Object.entries(readiness)
        .filter(([k, v]) => KEY.test(k) && (v === "complete" || v === "incomplete"))
        .slice(0, 20),
    ) as Record<string, "complete" | "incomplete">;
  }
  const frame = obj(r.freeze_frame);
  if (frame && typeof frame.code === "string" && CODE.test(frame.code)) reading.freeze_frame = { code: frame.code, values: figures(frame) };
  if (Array.isArray(r.modules)) {
    reading.modules = r.modules.slice(0, 20).flatMap((m): CarModuleCodes[] => {
      const o = obj(m);
      const name = text(o?.module, 40);
      if (!o || !name) return [];
      const list = Array.isArray(o.codes) ? o.codes : [];
      const found = list.slice(0, 100).flatMap((c) => {
        const e = obj(c);
        const code = typeof e?.code === "string" && MODULE_CODE.test(e.code) ? e.code : undefined;
        return code ? [{ code, ...(typeof e!.current === "boolean" ? { current: e!.current as boolean } : {}) }] : [];
      });
      const protocol = text(o.protocol, 10);
      return [{ module: name, answered: o.answered !== false, ...(protocol ? { protocol } : {}), codes: found }];
    });
  }
  if (Array.isArray(r.tests)) {
    reading.tests = r.tests.slice(0, 300).flatMap((x): CarTest[] => {
      const o = obj(x);
      const monitor = text(o?.monitor, 60);
      const test = text(o?.test, 4);
      const [value, min, max] = [num(o?.value), num(o?.min), num(o?.max)];
      if (!o || !monitor || !test || value === undefined || min === undefined || max === undefined) return [];
      return [{ monitor, test, value, min, max, passed: value >= min && value <= max }];
    });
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
    let previousModules: CarReading | undefined;
    let signal: CarSignal | undefined;
    const moduleCodes = (r: CarReading) => (r.modules ?? []).flatMap((m) => m.codes.map((c) => `${m.module} ${c.code}`));
    for (const r of readings) {
      const engine = r.stored !== undefined || r.check_engine_light !== undefined;
      if (!engine && !r.modules) continue;
      if (fresh.has(r.id) && now - Date.parse(r.at) <= ALERT_WINDOW_MS && r.kind !== "cleared") {
        const added: string[] = [];
        if (engine) {
          const before = new Set([...(previous?.stored ?? []), ...(previous?.pending ?? [])]);
          added.push(...[...(r.stored ?? []), ...(r.pending ?? [])].filter((c) => !before.has(c)));
        }
        // The first time the computers are read, their old codes are no news.
        if (r.modules && previousModules) {
          const before = new Set(moduleCodes(previousModules));
          added.push(...moduleCodes(r).filter((c) => !before.has(c)));
        }
        const lit = engine && r.check_engine_light === true && previous?.check_engine_light !== true;
        if (added.length || lit) signal = { codes: [...new Set(added)], lit };
      }
      if (engine) previous = r;
      if (r.modules) previousModules = r;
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
    // The list stays short: codes, battery and a few figures; the latest reading carries the rest.
    const brief = (r: CarReading) => {
      const shown = keys ?? BRIEF_FIGURES;
      const failed = r.tests?.filter((x) => !x.passed);
      const withCodes = r.modules?.filter((m) => m.codes.length);
      return {
        id: r.id,
        at: r.at,
        kind: r.kind,
        ...(r.ignition ? { ignition: r.ignition } : {}),
        ...(r.battery_v !== undefined ? { battery_v: r.battery_v } : {}),
        ...(r.check_engine_light !== undefined ? { check_engine_light: r.check_engine_light } : {}),
        ...(r.stored ? { stored: r.stored, pending: r.pending, permanent: r.permanent } : {}),
        ...(withCodes ? { modules: withCodes.map((m) => ({ module: m.module, codes: m.codes })) } : {}),
        ...(failed ? { tests_failed: failed.map((x) => `${x.monitor} ${x.test}`) } : {}),
        values: Object.fromEntries(Object.entries(r.values).filter(([k]) => shown.includes(k))),
      };
    };
    const latest = all[all.length - 1]!;
    const lastCodes = [...all].reverse().find((r) => r.stored !== undefined);
    const sightings = new Map<string, { code: string; kinds: Set<string>; first_seen: string; last_seen: string }>();
    for (const r of period) {
      for (const m of r.modules ?? []) {
        for (const { code: c } of m.codes) {
          const code = `${m.module} ${c}`;
          const s = sightings.get(code) ?? { code, kinds: new Set<string>(), first_seen: r.at, last_seen: r.at };
          s.kinds.add("module");
          s.last_seen = r.at;
          sightings.set(code, s);
        }
      }
      for (const kind of ["stored", "pending", "permanent"] as const) {
        for (const code of r[kind] ?? []) {
          const s = sightings.get(code) ?? { code, kinds: new Set<string>(), first_seen: r.at, last_seen: r.at };
          s.kinds.add(kind);
          s.last_seen = r.at;
          sightings.set(code, s);
        }
      }
    }
    const lastModules = [...all].reverse().find((r) => r.modules !== undefined);
    const present = new Set([
      ...(lastCodes?.stored ?? []),
      ...(lastCodes?.pending ?? []),
      ...(lastCodes?.permanent ?? []),
      ...(lastModules?.modules ?? []).flatMap((m) => m.codes.map((c) => `${m.module} ${c.code}`)),
    ]);
    const withOdometer = period.filter((r) => r.values.odometer_km !== undefined);
    return {
      latest: pick(latest),
      ...(lastCodes && lastCodes.id !== latest.id ? { latest_codes: { at: lastCodes.at, check_engine_light: lastCodes.check_engine_light, stored: lastCodes.stored, pending: lastCodes.pending, permanent: lastCodes.permanent } } : {}),
      period: { days, readings: period.length, ...(period.length > max ? { shown: max } : {}) },
      codes: [...sightings.values()].map((s) => ({ code: s.code, kinds: [...s.kinds], first_seen: s.first_seen, last_seen: s.last_seen, still_present: present.has(s.code) })),
      ...(withOdometer.length > 1 ? { distance_km: Math.round(withOdometer.at(-1)!.values.odometer_km! - withOdometer[0]!.values.odometer_km!) } : {}),
      readings: period.slice(-max).reverse().map(brief),
    };
  }
}
