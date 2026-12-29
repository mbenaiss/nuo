import { Database } from "bun:sqlite";
import { head } from "../text";
import { t } from "../i18n/language";
import { existsSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { fold, loadCatalog, type Equipment, type ExerciseCatalog } from "./catalog";
import { formatText, movementText, normalizeWod, parseResult, parseWod, scoreText, WodInputError, wodRecap, type Wod, type WodLast } from "./wods";

/**
 * The owner's gym sessions, read live from the fitness coach's database (`wods`, written by its `save_wod` tool) so
 * the app's Muscu screen never shows a stale copy. A finished session goes to the same `workouts` table the coach's
 * `log_workout` writes, which its day and week summaries read.
 */
export interface MuscuOptions {
  /** The fitness repo's `data/fitness.db`. */
  db: string;
  /** The fitness repo's `webapp/chrono` folder: exercise catalog and machine photos. */
  chronoDir: string;
}

export function muscuFromEnv(env: Record<string, string | undefined> = process.env): MuscuOptions | undefined {
  const dir = env.NUO_FITNESS_DIR?.trim();
  if (!dir) return undefined;
  return { db: env.NUO_FITNESS_DB?.trim() || join(dir, "data/fitness.db"), chronoDir: join(dir, "webapp/chrono") };
}

export class MuscuInputError extends Error {}

type WodRow = { id: number; name: string; config_json: string; note: string | null };

export interface MuscuExercise {
  name: string;
  reps: number;
  /** Replacements when the machine is taken, the suggested one first. */
  alts: string[];
}

export interface MuscuBlock {
  exercises: MuscuExercise[];
  note?: string;
}

export interface MuscuSession {
  id: number;
  name: string;
  note: string;
  blocks: MuscuBlock[];
  sets: number;
  /** Rest between two sets of a block (s). */
  rest: number;
  /** Rest when moving to another block (s). */
  restBlock: number;
  rir?: number;
  /** ISO weekdays (1 = Monday) the session is planned on. */
  days: number[];
}

export interface LastLoad {
  kg: number | null;
  reps: number;
  day: string;
}

/** What this gateway offers the Muscu screen beyond the base session list; the app hides a feature whose name is missing. */
export const MUSCU_FEATURES = ["search", "extras", "merge", "wods", "chat"];

export interface MuscuList {
  features: string[];
  sessions: MuscuSession[];
  /** Photo path (`/api/muscu/photos/…`) of every exercise and replacement named in the sessions. */
  photos: Record<string, string>;
  /** Last load lifted on every exercise and replacement named in the sessions, when there is one. */
  loads: Record<string, LastLoad>;
  /** What every exercise and replacement named in the sessions is done with, when the catalog knows. */
  equipment: Record<string, Equipment>;
  /** The timed WODs, newest first, each with its last result. */
  wods: (Wod & { last?: WodLast })[];
}

/** One set as done: its block and each exercise of the superset with what was really lifted. */
export interface DoneSet {
  /** Index in the session's blocks, or null for an exercise added during the session. */
  block: number | null;
  exercises: { name: string; base: string; reps: number; kg: number | null }[];
}

export interface FinishedSession {
  /** Chosen by the app for the run: a second send of the same run rewrites its workout instead of adding one. */
  runId: string;
  sessionId: number;
  /** Local day of the session, YYYY-MM-DD. */
  day: string;
  seconds: number;
  sets: DoneSet[];
  /** A workout of the day to complete instead of creating one. */
  into?: number;
}

export interface MuscuSearchResult {
  exercises: { name: string; photo?: string; load?: LastLoad }[];
}

export interface MuscuWorkouts {
  workouts: { id: number; title: string; createdAt: string }[];
}

export const PHOTO_PREFIX = "/api/muscu/photos/";
const PHOTO_PATH = /^(mx\/)?[a-z0-9-]+\.jpg$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const RUN_ID = /^[A-Za-z0-9-]{8,64}$/;

const int = (v: unknown, fallback: number, min: number, max: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;
const text = (v: unknown, max: number) => (typeof v === "string" ? head(v.trim(), max) : "");

/** A stored session config, in the structured shape the coach's `save_wod` writes. */
export function parseSession(row: { id: number; name: string; config_json: string; note: string | null }): MuscuSession | null {
  let c: Record<string, unknown>;
  try {
    c = JSON.parse(row.config_json);
  } catch {
    return null;
  }
  if (!c || !Array.isArray(c.blocks)) return null;
  const blocks = (c.blocks as unknown[])
    .map((b): MuscuBlock => {
      const o = (b ?? {}) as Record<string, unknown>;
      const exercises = (Array.isArray(o.exercises) ? o.exercises : [])
        .map((e): MuscuExercise => {
          const x = (e ?? {}) as Record<string, unknown>;
          return {
            name: text(x.name, 60),
            reps: int(x.reps, 10, 1, 100),
            alts: (Array.isArray(x.alts) ? x.alts : []).map((a) => text(a, 60)).filter(Boolean).slice(0, 5),
          };
        })
        .filter((e) => e.name);
      const note = text(o.note, 200);
      return note ? { exercises, note } : { exercises };
    })
    .filter((b) => b.exercises.length);
  if (!blocks.length) return null;
  const days = Array.isArray(c.days) ? [...new Set(c.days.filter((d): d is number => Number.isInteger(d) && d >= 1 && d <= 7))].sort() : [];
  const session: MuscuSession = {
    id: row.id,
    name: row.name,
    note: row.note ?? "",
    blocks,
    sets: int(c.sets, 3, 1, 10),
    rest: int(c.rest, 75, 10, 600),
    restBlock: int(c.restBlock, 120, 10, 600),
    days,
  };
  if (typeof c.rir === "number" && c.rir >= 0) session.rir = Math.round(c.rir);
  return session;
}

/** An empty coach detail leaves just the recap, without a blank lead. */
const joinDetail = (base: string, recap: string) => (base ? `${base}\n\n${recap}` : recap);

const letter = (i: number) => String.fromCharCode(65 + i);
const fmtKg = (kg: number) => String(Math.round(kg * 100) / 100);
const fmtClock = (sec: number) => {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};
const repsText = (reps: number[]) => (reps.every((r) => r === reps[0]) ? `${reps.length}×${reps[0]}` : reps.join(", "));
const kgText = (kgs: (number | null)[]) => {
  const k = kgs.filter((x): x is number => x != null);
  if (!k.length) return "";
  const first = k[0]!;
  const last = k[k.length - 1]!;
  return `${first === last ? fmtKg(last) : `${fmtKg(first)} → ${fmtKg(last)}`} kg`;
};

type Row = { ei: number; name: string; base: string; reps: number[]; kgs: (number | null)[] };

const rowText = (r: Row) => {
  const kg = kgText(r.kgs);
  return `${r.name !== r.base ? `⇄ ${r.name} (instead of ${r.base})` : r.name} ${repsText(r.reps)}${kg ? ` · ${kg}` : ""}`;
};

/** The recap the coach reads in its summaries, as the chrono's "Share with the coach" text; English, as the coach reads it. */
export function recap(session: MuscuSession, done: FinishedSession): string {
  const planned = done.sets.filter((s): s is DoneSet & { block: number } => s.block !== null);
  const added = done.sets.filter((s) => s.block === null);
  const order: number[] = [];
  for (const s of planned) if (!order.includes(s.block)) order.push(s.block);
  const lines = [
    `Session "${session.name}" (Muscu screen): ${fmtClock(done.seconds)}, ${planned.length}/${session.sets * session.blocks.length} sets.`,
    `Actual order: ${order.map(letter).join(" → ") || "none"}${session.rir != null ? ` · ${session.rir} reps in reserve targeted` : ""}`,
  ];
  for (const bi of order) {
    const rows: Row[] = [];
    // A set told in the chat may lack an exercise of its superset: the planned place tells them apart.
    const names = session.blocks[bi]?.exercises.map((e) => e.name) ?? [];
    for (const set of planned.filter((s) => s.block === bi)) {
      set.exercises.forEach((x, position) => {
        const place = names.indexOf(x.base);
        const ei = place < 0 ? position : place;
        let row = rows.find((r) => r.ei === ei && r.name === x.name);
        if (!row) rows.push((row = { ei, name: x.name, base: x.base, reps: [], kgs: [] }));
        row.reps.push(x.reps);
        row.kgs.push(x.kg);
      });
    }
    rows.sort((a, b) => a.ei - b.ei);
    lines.push(`${letter(bi)} · ${rows.map(rowText).join("; ")}`);
  }
  const missed = session.blocks.map((_, i) => i).filter((i) => !order.includes(i));
  if (missed.length) lines.push(`Not done: ${missed.map(letter).join(", ")}`);
  if (added.length) {
    const rows: Row[] = [];
    for (const set of added) {
      for (const x of set.exercises) {
        let row = rows.find((r) => r.name === x.name);
        if (!row) rows.push((row = { ei: 0, name: x.name, base: x.base, reps: [], kgs: [] }));
        row.reps.push(x.reps);
        row.kgs.push(x.kg);
      }
    }
    lines.push(`Added · ${rows.map(rowText).join("; ")}`);
  }
  return lines.join("\n");
}

export class Muscu {
  private db?: Database;
  private catalog?: ExerciseCatalog;
  private readonly photosDir: string;

  constructor(private o: MuscuOptions) {
    this.photosDir = resolve(o.chronoDir, "img");
  }

  /** Opened on first use: the fitness database is the coach's, and may appear after the gateway starts. */
  private open(): Database {
    if (this.db) return this.db;
    if (!existsSync(this.o.db)) throw new Error(`fitness database not found: ${this.o.db}`);
    const db = new Database(this.o.db);
    // The coach's MCP server writes to the same file.
    db.exec("PRAGMA busy_timeout = 3000;");
    db.exec(`
      CREATE TABLE IF NOT EXISTS muscu_loads (
        key  TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        kg   REAL,
        reps INTEGER NOT NULL,
        day  TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS muscu_runs (
        run_id     TEXT PRIMARY KEY,
        workout_id INTEGER NOT NULL,
        base_detail TEXT
      );
      CREATE TABLE IF NOT EXISTS muscu_wods (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        name        TEXT NOT NULL,
        config_json TEXT NOT NULL,
        note        TEXT,
        created_at  TEXT NOT NULL DEFAULT (datetime('now','localtime'))
      );
      CREATE TABLE IF NOT EXISTS muscu_wod_runs (
        run_id      TEXT PRIMARY KEY,
        wod_id      INTEGER NOT NULL,
        workout_id  INTEGER NOT NULL,
        day         TEXT NOT NULL,
        result_json TEXT NOT NULL,
        created_at  TEXT NOT NULL DEFAULT (datetime('now','localtime'))
      );
    `);
    // Tables made before the "complete a workout" feature lack the column; NULL means the screen created the workout.
    const cols = db.query("PRAGMA table_info(muscu_runs)").all() as { name: string }[];
    if (!cols.some((c) => c.name === "base_detail")) db.exec("ALTER TABLE muscu_runs ADD COLUMN base_detail TEXT");
    return (this.db = db);
  }

  private photoOf(name: string): string | null {
    this.catalog ??= loadCatalog(this.o.chronoDir);
    return this.catalog.photo(name);
  }

  list(): MuscuList {
    const db = this.open();
    const rows = db.query("SELECT id, name, config_json, note FROM wods ORDER BY created_at DESC, id DESC").all() as {
      id: number;
      name: string;
      config_json: string;
      note: string | null;
    }[];
    const sessions = rows.map(parseSession).filter((s): s is MuscuSession => !!s);
    const names = new Set(sessions.flatMap((s) => s.blocks.flatMap((b) => b.exercises.flatMap((e) => [e.name, ...e.alts]))));
    const photos: Record<string, string> = {};
    const loads: Record<string, LastLoad> = {};
    const equipment: Record<string, Equipment> = {};
    const load = db.query("SELECT kg, reps, day FROM muscu_loads WHERE key = ?");
    for (const name of names) {
      const photo = this.photoOf(name);
      if (photo) photos[name] = PHOTO_PREFIX + photo;
      const last = load.get(fold(name)) as LastLoad | null;
      if (last) loads[name] = last;
      const used = (this.catalog ??= loadCatalog(this.o.chronoDir)).equipment(name);
      if (used) equipment[name] = used;
    }
    return { features: MUSCU_FEATURES, sessions, photos, loads, equipment, wods: this.wods() };
  }

  private wods(): (Wod & { last?: WodLast })[] {
    const db = this.open();
    const rows = db.query("SELECT id, name, config_json, note FROM muscu_wods ORDER BY created_at DESC, id DESC").all() as WodRow[];
    const last = db.query("SELECT result_json FROM muscu_wod_runs WHERE wod_id = ? ORDER BY day DESC, created_at DESC LIMIT 1");
    return rows
      .map(parseWod)
      .filter((w): w is Wod => !!w)
      .map((w) => {
        const row = last.get(w.id) as { result_json: string } | null;
        if (!row) return w;
        const { runId: _, wodId: __, ...result } = JSON.parse(row.result_json);
        return { ...w, last: result as WodLast };
      });
  }

  private wod(id: unknown): Wod {
    if (typeof id !== "number" || !Number.isInteger(id)) throw new MuscuInputError("id is required");
    const row = this.open().query("SELECT id, name, config_json, note FROM muscu_wods WHERE id = ?").get(id) as WodRow | null;
    const wod = row && parseWod(row);
    if (!wod) throw new MuscuInputError(t("muscu.wodNotFound"));
    return wod;
  }

  /** The coach's `timed_wod_*` tools; the answer is the text the coach reads. */
  wodTool(name: string, args: Record<string, unknown>): string {
    try {
      switch (name) {
        case "timed_wod_save": {
          const wod = normalizeWod(args);
          const { name: wodName, note, ...config } = wod;
          const db = this.open();
          let id: number;
          if (args.id !== undefined && args.id !== null) {
            id = this.wod(args.id).id;
            db.query("UPDATE muscu_wods SET name = ?, config_json = ?, note = ? WHERE id = ?").run(wodName, JSON.stringify(config), note || null, id);
          } else {
            id = (db.query("INSERT INTO muscu_wods (name, config_json, note) VALUES (?, ?, ?) RETURNING id").get(wodName, JSON.stringify(config), note || null) as { id: number }).id;
          }
          return `Saved timed WOD #${id} "${wodName}": ${formatText(wod)}, ${wod.movements.map(movementText).join(", ")}. It is in the WOD tab of the Muscu screen (link: nuo://muscu/wod/${id}).`;
        }
        case "timed_wod_list": {
          const wods = this.wods();
          if (!wods.length) return "No timed WOD saved.";
          return wods
            .map((w) => {
              const last = w.last ? `\nLast: ${w.last.day}, ${scoreText(w, w.last)}${w.last.rx ? "" : " (scaled)"}` : "";
              return `#${w.id} ${w.name}: ${formatText(w)}, ${w.movements.map(movementText).join(", ")}${w.note ? `\nNote: ${w.note}` : ""}${last}`;
            })
            .join("\n\n");
        }
        case "timed_wod_delete": {
          const wod = this.wod(args.id);
          this.open().query("DELETE FROM muscu_wods WHERE id = ?").run(wod.id);
          return `Timed WOD #${wod.id} "${wod.name}" deleted.`;
        }
        default:
          throw new MuscuInputError(`unknown tool ${name}`);
      }
    } catch (e) {
      if (e instanceof WodInputError) throw new MuscuInputError(e.message);
      throw e;
    }
  }

  /** Logs a timed WOD as the coach's workout; the same run sent again rewrites it. */
  finishWod(input: unknown): { workoutId: number; title: string; detail: string } {
    let result;
    try {
      result = parseResult(input);
    } catch (e) {
      if (e instanceof WodInputError) throw new MuscuInputError(e.message);
      throw e;
    }
    const wod = this.wod(result.wodId);
    const db = this.open();
    const title = `WOD: ${wod.name}`;
    const detail = wodRecap(wod, result);
    return db.transaction(() => {
      const known = db.query("SELECT workout_id AS id FROM muscu_wod_runs WHERE run_id = ?").get(result.runId) as { id: number } | null;
      let workoutId: number;
      if (known) {
        db.query("UPDATE workouts SET day = ?, title = ?, detail = ? WHERE id = ?").run(result.day, title, detail, known.id);
        workoutId = known.id;
      } else {
        workoutId = (db.query("INSERT INTO workouts (day, title, detail) VALUES (?, ?, ?) RETURNING id").get(result.day, title, detail) as { id: number }).id;
      }
      db.query("INSERT OR REPLACE INTO muscu_wod_runs (run_id, wod_id, workout_id, day, result_json) VALUES (?, ?, ?, ?, ?)").run(
        result.runId,
        wod.id,
        workoutId,
        result.day,
        JSON.stringify(result),
      );
      return { workoutId, title, detail };
    })();
  }

  /** Catalog exercises matching a free-text query, each with its photo and last known load. */
  searchExercises(q: unknown): MuscuSearchResult {
    const query = typeof q === "string" ? q.trim() : "";
    if (!query || query.length > 60) throw new MuscuInputError("q must be 1 to 60 characters");
    this.catalog ??= loadCatalog(this.o.chronoDir);
    const load = this.open().query("SELECT kg, reps, day FROM muscu_loads WHERE key = ?");
    return {
      exercises: this.catalog.search(query).map((e) => {
        const out: MuscuSearchResult["exercises"][number] = { name: e.name };
        if (e.photo) out.photo = PHOTO_PREFIX + e.photo;
        const last = load.get(fold(e.name)) as LastLoad | null;
        if (last) out.load = last;
        return out;
      }),
    };
  }

  /** A session drawn from something the user kept (src/ideas): one exercise per block, on no planned day. Gives its name. */
  addSession(o: { name: string; note: string; sets: number; exercises: { name: string; reps: number }[] }): string {
    const config = { blocks: o.exercises.map((e) => ({ exercises: [{ name: e.name, reps: e.reps, alts: [] }] })), sets: o.sets, rest: 60, restBlock: 90, days: [] };
    if (!parseSession({ id: 0, name: o.name, config_json: JSON.stringify(config), note: o.note })) throw new MuscuInputError("a session needs at least one exercise");
    this.open().query("INSERT INTO wods (name, kind, config_json, note) VALUES (?, 'sets', ?, ?)").run(o.name, JSON.stringify(config), o.note || null);
    return o.name;
  }

  /** Every workout the coach logged (Muscu sessions and WODs included) between two days, both included: what goals count. */
  logged(from: string, to: string): { day: string; title: string }[] {
    if (!DAY.test(from) || !DAY.test(to)) throw new MuscuInputError("days must be YYYY-MM-DD");
    return this.open().query("SELECT day, title FROM workouts WHERE day >= ? AND day <= ? ORDER BY day, id").all(from, to) as { day: string; title: string }[];
  }

  /** The day's workouts the Muscu screen did not create: the ones a finished session can be added to. */
  workouts(day: unknown): MuscuWorkouts {
    if (typeof day !== "string" || !DAY.test(day)) throw new MuscuInputError("day must be YYYY-MM-DD");
    const rows = this.open()
      .query("SELECT id, title, created_at AS createdAt FROM workouts WHERE day = ? AND id NOT IN (SELECT workout_id FROM muscu_runs) ORDER BY created_at DESC, id DESC")
      .all(day) as MuscuWorkouts["workouts"];
    return { workouts: rows };
  }

  /** A machine photo of the chrono's `img/` folder, or null for any other path. */
  photo(path: string): string | null {
    if (!PHOTO_PATH.test(path)) return null;
    const file = resolve(this.photosDir, path);
    if (!file.startsWith(this.photosDir + sep) || !existsSync(file)) return null;
    return file;
  }

  /** Logs a finished session as a workout and remembers its loads; the same run sent again rewrites its workout. */
  finish(input: unknown): { workoutId: number; title: string; detail: string } {
    const done = this.parseFinished(input);
    const db = this.open();
    const row = db.query("SELECT id, name, config_json, note FROM wods WHERE id = ?").get(done.sessionId) as Parameters<typeof parseSession>[0] | null;
    const session = row && parseSession(row);
    if (!session) throw new MuscuInputError(t("muscu.sessionNotFound"));
    for (const s of done.sets) if (s.block !== null && s.block >= session.blocks.length) throw new MuscuInputError(t("muscu.unknownBlock"));
    let title = `Muscu — ${session.name}`;
    const detail = recap(session, done);
    return db.transaction(() => {
      const known = db
        .query("SELECT w.id, w.title, r.base_detail AS base FROM muscu_runs r JOIN workouts w ON w.id = r.workout_id WHERE r.run_id = ?")
        .get(done.runId) as { id: number; title: string; base: string | null } | null;
      let workoutId: number;
      let full = detail;
      if (known && known.base !== null) {
        // A completed workout keeps its coach title and day; the first send's target wins over any later `into`.
        full = joinDetail(known.base, detail);
        db.query("UPDATE workouts SET detail = ? WHERE id = ?").run(full, known.id);
        workoutId = known.id;
        title = known.title;
      } else if (known) {
        db.query("UPDATE workouts SET day = ?, title = ?, detail = ? WHERE id = ?").run(done.day, title, detail, known.id);
        workoutId = known.id;
      } else if (done.into !== undefined) {
        const target = db
          .query("SELECT id, title, detail FROM workouts WHERE id = ? AND day = ? AND id NOT IN (SELECT workout_id FROM muscu_runs)")
          .get(done.into, done.day) as { id: number; title: string; detail: string | null } | null;
        if (!target) throw new MuscuInputError(t("muscu.workoutNotFound"));
        const base = target.detail ?? "";
        full = joinDetail(base, detail);
        db.query("UPDATE workouts SET detail = ? WHERE id = ?").run(full, target.id);
        db.query("INSERT OR REPLACE INTO muscu_runs (run_id, workout_id, base_detail) VALUES (?, ?, ?)").run(done.runId, target.id, base);
        workoutId = target.id;
        title = target.title;
      } else {
        workoutId = (db.query("INSERT INTO workouts (day, title, detail) VALUES (?, ?, ?) RETURNING id").get(done.day, title, detail) as { id: number }).id;
        db.query("INSERT OR REPLACE INTO muscu_runs (run_id, workout_id) VALUES (?, ?)").run(done.runId, workoutId);
      }
      const remember = db.query(
        "INSERT INTO muscu_loads (key, name, kg, reps, day) VALUES (?, ?, ?, ?, ?) ON CONFLICT(key) DO UPDATE SET name = excluded.name, kg = excluded.kg, reps = excluded.reps, day = excluded.day",
      );
      for (const set of done.sets) for (const x of set.exercises) if (x.kg != null) remember.run(fold(x.name), x.name, x.kg, x.reps, done.day);
      return { workoutId, title, detail: full };
    })();
  }

  private parseFinished(input: unknown): FinishedSession {
    const b = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
    const runId = typeof b.runId === "string" ? b.runId : "";
    if (!RUN_ID.test(runId)) throw new MuscuInputError("runId is required");
    if (typeof b.sessionId !== "number" || !Number.isInteger(b.sessionId)) throw new MuscuInputError("sessionId is required");
    const day = typeof b.day === "string" ? b.day : "";
    if (!DAY.test(day)) throw new MuscuInputError("day must be YYYY-MM-DD");
    if (!Array.isArray(b.sets) || b.sets.length > 100) throw new MuscuInputError("sets is required");
    const sets = b.sets.map((raw): DoneSet => {
      const s = (raw ?? {}) as Record<string, unknown>;
      const exercises = (Array.isArray(s.exercises) ? s.exercises : []).slice(0, 4).map((e) => {
        const x = (e ?? {}) as Record<string, unknown>;
        const name = text(x.name, 60);
        if (!name) throw new MuscuInputError("exercise name is required");
        const kg = typeof x.kg === "number" && Number.isFinite(x.kg) ? Math.min(500, Math.max(0, Math.round(x.kg * 100) / 100)) : null;
        return { name, base: text(x.base, 60) || name, reps: int(x.reps, 1, 1, 100), kg };
      });
      if (!exercises.length) throw new MuscuInputError("a set needs its exercises");
      return { block: s.block === null ? null : int(s.block, 0, 0, 19), exercises };
    });
    let into: number | undefined;
    if (b.into !== undefined && b.into !== null) {
      if (typeof b.into !== "number" || !Number.isInteger(b.into)) throw new MuscuInputError("into must be a workout id");
      into = b.into;
    }
    const done: FinishedSession = { runId, sessionId: b.sessionId, day, seconds: int(b.seconds, 0, 0, 6 * 3600), sets };
    if (into !== undefined) done.into = into;
    return done;
  }

  close() {
    this.db?.close();
    this.db = undefined;
  }
}
