import { head } from "../text";

/**
 * Timed workouts (AMRAP, EMOM, Tabata, For Time) for the Muscu screen's WOD tab. The gateway keeps them itself, beside
 * the Muscu screen's own tables in the fitness database: the coach's `save_wod` stores only gym sessions in blocks.
 */
export const WOD_FORMATS = ["amrap", "emom", "tabata", "fortime"] as const;
export type WodFormat = (typeof WOD_FORMATS)[number];

export const WOD_UNITS = ["reps", "m", "cal", "s"] as const;
export type WodUnit = (typeof WOD_UNITS)[number];

export interface WodMovement {
  name: string;
  /** Count in `unit`; absent for "max reps" (a Tabata round, an open effort). */
  reps?: number;
  unit?: Exclude<WodUnit, "reps">;
  /** As the coach writes it: "20 kg", "50 cm", "9 kg ball". */
  load?: string;
}

export interface Wod {
  id: number;
  name: string;
  format: WodFormat;
  note: string;
  movements: WodMovement[];
  /** AMRAP: duration. EMOM: number of intervals. For Time: the time cap, when there is one. */
  minutes?: number;
  /** EMOM: one interval (s). */
  every?: number;
  /** Tabata: rounds. For Time: rounds of the whole list, unless `ladder` sets them. */
  rounds?: number;
  /** Tabata: work and rest of a round (s). */
  work?: number;
  rest?: number;
  /** For Time: reps of every movement, round by round (21-15-9). */
  ladder?: number[];
}

/** One timed workout as done, the app's `POST /api/muscu/wods/results`. */
export interface WodResult {
  runId: string;
  wodId: number;
  /** Local day, YYYY-MM-DD. */
  day: string;
  seconds: number;
  /** As written, not scaled down. */
  rx: boolean;
  /** Effort felt, 1 to 10. */
  rpe?: number;
  /** AMRAP: complete rounds and the reps of the round under way. For Time at the cap: rounds and reps done. */
  rounds?: number;
  reps?: number;
  /** For Time: done before the cap. */
  finished?: boolean;
  /** AMRAP and For Time: time of each round. EMOM: time each interval took, null when it ran out. */
  laps?: (number | null)[];
  /** Tabata: reps of each round. */
  roundReps?: number[];
}

/** The last result of a WOD, sent with it so the screen can compare. */
export type WodLast = Omit<WodResult, "runId" | "wodId">;

export class WodInputError extends Error {}

const RUN_ID = /^[A-Za-z0-9-]{8,64}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const clamp = (v: unknown, min: number, max: number) => {
  const n = num(v);
  return n === undefined ? undefined : Math.min(max, Math.max(min, Math.round(n)));
};
const text = (v: unknown, max: number) => (typeof v === "string" ? head(v.trim(), max) : "");

/** A WOD as the coach gives it, checked and filled with each format's usual values. */
export function normalizeWod(input: Record<string, unknown>): Omit<Wod, "id"> {
  const name = text(input.name, 60);
  if (!name) throw new WodInputError("name is required");
  const format = typeof input.format === "string" ? input.format.toLowerCase().replace(/[^a-z]/g, "") : "";
  if (!(WOD_FORMATS as readonly string[]).includes(format)) throw new WodInputError(`format must be one of ${WOD_FORMATS.join(", ")}`);
  const raw = Array.isArray(input.movements) ? input.movements : [];
  const movements = raw.slice(0, 12).map((m): WodMovement => {
    const o = (m && typeof m === "object" ? m : { name: m }) as Record<string, unknown>;
    const out: WodMovement = { name: text(o.name, 60) };
    const reps = clamp(o.reps, 1, 5000);
    if (reps !== undefined) out.reps = reps;
    const unit = typeof o.unit === "string" ? o.unit.toLowerCase() : "reps";
    if (unit !== "reps" && (WOD_UNITS as readonly string[]).includes(unit)) out.unit = unit as WodMovement["unit"];
    const load = text(o.load, 30);
    if (load) out.load = load;
    return out;
  });
  if (!movements.length || movements.some((m) => !m.name)) throw new WodInputError("movements needs 1 to 12 movements, each with a name");
  const wod: Omit<Wod, "id"> = { name, format: format as WodFormat, note: text(input.note, 300), movements };
  switch (wod.format) {
    case "amrap":
      wod.minutes = clamp(input.minutes, 1, 60) ?? 12;
      break;
    case "emom":
      wod.minutes = clamp(input.minutes, 1, 60) ?? 10;
      wod.every = clamp(input.every, 15, 300) ?? 60;
      break;
    case "tabata":
      wod.rounds = clamp(input.rounds, 1, 30) ?? 8;
      wod.work = clamp(input.work, 5, 300) ?? 20;
      wod.rest = clamp(input.rest, 0, 300) ?? 10;
      break;
    case "fortime": {
      const ladder = Array.isArray(input.ladder) ? input.ladder.map((r) => clamp(r, 1, 500)).filter((r): r is number => r !== undefined).slice(0, 10) : [];
      if (ladder.length) wod.ladder = ladder;
      else wod.rounds = clamp(input.rounds, 1, 20) ?? 1;
      const cap = clamp(input.minutes, 1, 90);
      if (cap !== undefined) wod.minutes = cap;
      break;
    }
  }
  return wod;
}

export function parseWod(row: { id: number; name: string; config_json: string; note: string | null }): Wod | null {
  try {
    const config = JSON.parse(row.config_json) as Record<string, unknown>;
    return { ...normalizeWod({ ...config, name: row.name, note: row.note ?? "" }), id: row.id };
  } catch {
    return null;
  }
}

export function parseResult(input: unknown): WodResult {
  const b = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const runId = typeof b.runId === "string" ? b.runId : "";
  if (!RUN_ID.test(runId)) throw new WodInputError("runId is required");
  if (typeof b.wodId !== "number" || !Number.isInteger(b.wodId)) throw new WodInputError("wodId is required");
  const day = typeof b.day === "string" ? b.day : "";
  if (!DAY.test(day)) throw new WodInputError("day must be YYYY-MM-DD");
  const out: WodResult = { runId, wodId: b.wodId, day, seconds: clamp(b.seconds, 0, 3 * 3600) ?? 0, rx: b.rx !== false };
  const rpe = clamp(b.rpe, 1, 10);
  if (rpe !== undefined) out.rpe = rpe;
  const rounds = clamp(b.rounds, 0, 500);
  if (rounds !== undefined) out.rounds = rounds;
  const reps = clamp(b.reps, 0, 5000);
  if (reps !== undefined) out.reps = reps;
  if (typeof b.finished === "boolean") out.finished = b.finished;
  if (Array.isArray(b.laps)) out.laps = b.laps.slice(0, 100).map((l) => (l === null ? null : clamp(l, 0, 3 * 3600) ?? null));
  if (Array.isArray(b.roundReps)) out.roundReps = b.roundReps.slice(0, 30).map((r) => clamp(r, 0, 500) ?? 0);
  return out;
}

const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.round(sec) % 60).padStart(2, "0")}`;

/** "12 Kettlebell swings (20 kg)", "250 m Rowing", "Burpees". */
export function movementText(m: WodMovement): string {
  const amount = m.reps === undefined ? "" : m.unit ? `${m.reps} ${m.unit} ` : `${m.reps} `;
  return `${amount}${m.name}${m.load ? ` (${m.load})` : ""}`;
}

/** "AMRAP 12 min", "EMOM 10 × 60 s", "Tabata 8 × 20/10 s", "For Time 21-15-9, cap 15 min". */
export function formatText(w: Omit<Wod, "id">): string {
  switch (w.format) {
    case "amrap":
      return `AMRAP ${w.minutes} min`;
    case "emom":
      return w.every === 60 ? `EMOM ${w.minutes} min` : `EMOM ${w.minutes} × ${w.every} s`;
    case "tabata":
      return `Tabata ${w.rounds} × ${w.work}/${w.rest} s`;
    case "fortime": {
      const scheme = w.ladder ? w.ladder.join("-") : `${w.rounds} round${w.rounds === 1 ? "" : "s"}`;
      return `For Time ${scheme}${w.minutes ? `, cap ${w.minutes} min` : ""}`;
    }
  }
}

/** EMOM: an interval of a movement done against the clock ("60 s Rower", "60 s Rest"), ticked by the app, not by hand. */
const isTimedInterval = (w: Omit<Wod, "id">, i: number) => w.movements[i % w.movements.length]?.unit === "s";

/** An EMOM interval the clock got through before the WOD stopped. */
const reached = (w: Omit<Wod, "id">, r: WodLast, i: number) => (i + 1) * (w.every ?? 60) <= r.seconds;

/** EMOM: intervals on time among the ones ticked by hand, and the timed ones reached; old app versions sent those as null. */
function emomScore(w: Omit<Wod, "id">, r: WodLast, laps: (number | null)[]): string {
  const intervals = w.minutes ?? laps.length;
  const timedPlanned = Array.from({ length: intervals }, (_, i) => i).filter((i) => isTimedInterval(w, i));
  const timed = timedPlanned.filter((i) => reached(w, r, i)).length;
  const onTime = laps.slice(0, intervals).filter((l, i) => l !== null && !isTimedInterval(w, i)).length;
  const clockPart = w.every === 60 ? `${timed} min on the clock` : `${timed} × ${w.every} s on the clock`;
  const counted = intervals - timedPlanned.length;
  if (!counted) return clockPart;
  return `${onTime}/${counted} intervals on time${timed ? ` (+ ${clockPart})` : ""}`;
}

/** The score as one reads it on a whiteboard; English, as the coach reads it. */
export function scoreText(w: Omit<Wod, "id">, r: WodLast): string {
  switch (w.format) {
    case "amrap":
      return `${r.rounds ?? 0} rounds + ${r.reps ?? 0} reps`;
    case "emom": {
      if (!r.laps?.length) return "intervals not ticked";
      return emomScore(w, r, r.laps);
    }
    case "tabata": {
      const reps = r.roundReps ?? [];
      if (!reps.length) return "no reps counted";
      return `lowest round ${Math.min(...reps)} reps, ${reps.reduce((a, b) => a + b, 0)} in total`;
    }
    case "fortime":
      return r.finished ? `finished in ${clock(r.seconds)}` : `capped at ${clock(r.seconds)} with ${r.rounds ?? 0} rounds + ${r.reps ?? 0} reps`;
  }
}

/** What the coach reads in `workouts.detail`. */
export function wodRecap(w: Omit<Wod, "id">, r: WodResult): string {
  const lines = [
    `WOD "${w.name}" (Muscu screen, ${formatText(w)}): ${scoreText(w, r)}, ${r.rx ? "Rx" : "scaled"}.`,
    `Movements: ${w.movements.map(movementText).join(", ")}.`,
  ];
  const laps = r.laps ?? [];
  if (laps.length) {
    const label = w.format === "emom" ? "Interval times" : "Round times";
    const lap = (l: number | null, i: number) =>
      w.format !== "emom" || !isTimedInterval(w, i)
        ? l === null ? "missed" : clock(l)
        : reached(w, r, i) ? `${clock(l ?? w.every ?? 60)} on the clock` : "not reached";
    lines.push(`${label}: ${laps.map(lap).join(", ")}.`);
  }
  if (r.roundReps?.length) lines.push(`Reps per round: ${r.roundReps.join(", ")}.`);
  if (r.rpe !== undefined) lines.push(`Effort felt: ${r.rpe}/10.`);
  return lines.join("\n");
}

const numberProp = (description: string) => ({ type: "number", description });

/** Definitions for the `nuo` MCP server, which forwards each call to the gateway (POST /api/muscu/tools/:name). */
export const WOD_TOOLS = [
  {
    name: "timed_wod_save",
    description:
      "Saves (or replaces, with id) a timed workout for the WOD tab of the Nuo app's Muscu screen: AMRAP, EMOM, Tabata or For Time. The screen runs the clock, counts rounds and sends the score back as a workout. Gym sessions in blocks and sets stay in save_wod.",
    inputSchema: {
      type: "object",
      properties: {
        id: numberProp("Id of a timed WOD to replace (timed_wod_list); absent for a new one."),
        name: { type: "string", description: "Short name, e.g. \"Engine 12\"." },
        format: { type: "string", enum: [...WOD_FORMATS] },
        movements: {
          type: "array",
          description: "1 to 12 movements, in order. EMOM and Tabata rotate them, one per interval or round.",
          items: {
            type: "object",
            properties: {
              name: { type: "string", description: "e.g. \"Kettlebell swings\"" },
              reps: numberProp("Count per round, in unit. Leave out for max reps (Tabata)."),
              unit: { type: "string", enum: [...WOD_UNITS], description: "reps by default; m, cal or s for a rower, a bike or a hold." },
              load: { type: "string", description: "Load or height as written, e.g. \"20 kg\", \"50 cm\"." },
            },
            required: ["name"],
          },
        },
        minutes: numberProp("AMRAP: duration (default 12). EMOM: number of intervals (default 10). For Time: time cap, optional."),
        every: numberProp("EMOM: length of one interval in seconds (default 60)."),
        rounds: numberProp("Tabata: rounds (default 8). For Time: rounds of the whole list (default 1)."),
        work: numberProp("Tabata: work seconds (default 20)."),
        rest: numberProp("Tabata: rest seconds (default 10)."),
        ladder: { type: "array", items: { type: "number" }, description: "For Time: reps of every movement round by round, e.g. [21, 15, 9]." },
        note: { type: "string", description: "Advice shown on the screen: target, pacing, when to do it." },
      },
      required: ["name", "format", "movements"],
    },
  },
  {
    name: "timed_wod_list",
    description: "Lists the timed WODs of the Muscu screen (id, name, format, movements) with their last score.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "timed_wod_delete",
    description: "Deletes a timed WOD of the Muscu screen by id (timed_wod_list). Its past scores stay in the workouts.",
    inputSchema: { type: "object", properties: { id: numberProp("Id of the timed WOD.") }, required: ["id"] },
  },
] as const;

export const WOD_TOOL_NAMES: ReadonlySet<string> = new Set(WOD_TOOLS.map((t) => t.name));
