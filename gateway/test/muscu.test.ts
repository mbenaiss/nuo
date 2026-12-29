import { Database } from "bun:sqlite";
import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { effectiveInstructions } from "../src/bots/instructions";
import { Muscu, muscuFromEnv, parseSession, recap, type MuscuOptions } from "../src/muscu/service";
import { loadCatalog } from "../src/muscu/catalog";
import { normalizeWod, scoreText, wodRecap } from "../src/muscu/wods";
import { NuoTools, toolDefinitions } from "../src/mcp/nuo-server";
import { botConfig, Socket, startTestApp, type TestApp } from "./helpers";

/** The chrono's catalog as the fitness repo ships it (webapp/chrono/exercises.js), cut to the gym's upper-body machines. */
const CATALOG = `"use strict";
const EXDB = [
  { k: "pec-fly",      n: "Pec Fly",                re: /pec fly|pec deck|butterfly/i, img: 1, mx: 1 },
  { k: "lat-pulldown", n: "Lat Pulldown",           re: /pull.?down|tirage (vertical|poitrine|nuque|haut)/i, img: 1, mx: 1 },
  { k: "chest-press",  n: "Chest Press machine",    re: /chest press|développé couché|bench press/i, img: 1, mx: 1, m: 1 },
  { k: "seated-row",   n: "Seated Row machine",     re: /rowing|\\brow\\b|tirage/i, img: 1, mx: 1, m: 1 },
  { k: "db-row",       n: "Rowing haltère",         re: /rowing|\\brow\\b/i, img: 1 },
];
const FREE_WEIGHT = /halt[eè]res?|dumbbell|kettlebell|\\bbarre\\b|poids du corps|bodyweight/i;
const findEx = (name) => {
  const n = String(name || "");
  const machine = !FREE_WEIGHT.test(n);
  for (const e of EXDB) if ((machine || !e.m) && e.re.test(n)) return e;
  return null;
};
const exThumb = (e) => (!e ? "" : e.mx ? "img/mx/" + e.k + ".jpg" : e.img ? "img/" + e.k + "-0.jpg" : "");
`;

/** « Haut du corps » as the coach's save_wod stores it (fitness repo, src/db/queries.ts normalizeWodConfig). */
const UPPER_BODY = {
  blocks: [
    {
      exercises: [
        { name: "Chest Press", reps: 10, alts: ["Pec Fly"] },
        { name: "Seated Row", reps: 10, alts: ["Rowing haltère"] },
      ],
    },
    {
      exercises: [
        { name: "Lat Pulldown", reps: 10, alts: ["Tirage vertical poulie haute"] },
        { name: "Lateral Raise", reps: 15, alts: [] },
      ],
    },
  ],
  sets: 3,
  rest: 75,
  restBlock: 120,
  rir: 2,
  days: [2],
};

const LEGS = {
  blocks: [{ exercises: [{ name: "Leg Press", reps: 10, alts: ["Hack Squat"] }] }],
  sets: 3,
  rest: 75,
  restBlock: 120,
  days: [4],
};

/** A fitness repo checkout: its database with the coach's tables and the chrono folder. */
function fitnessDir(): { dir: string; options: MuscuOptions; db: Database } {
  const dir = mkdtempSync(join(tmpdir(), "fitness-"));
  mkdirSync(join(dir, "data"));
  mkdirSync(join(dir, "webapp/chrono/img/mx"), { recursive: true });
  writeFileSync(join(dir, "webapp/chrono/exercises.js"), CATALOG);
  writeFileSync(join(dir, "webapp/chrono/img/mx/chest-press.jpg"), Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]));
  const db = new Database(join(dir, "data/fitness.db"));
  db.exec(`
    CREATE TABLE workouts (id INTEGER PRIMARY KEY AUTOINCREMENT, day TEXT NOT NULL, title TEXT NOT NULL, detail TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')));
    CREATE TABLE wods (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, kind TEXT NOT NULL, config_json TEXT NOT NULL, note TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')));
  `);
  db.query("INSERT INTO wods (id, name, kind, config_json, note, created_at) VALUES (101, 'Haut du corps', 'sets', ?, 'Blocs dans l''ordre que tu veux.', '2026-09-07 18:30:00')").run(JSON.stringify(UPPER_BODY));
  db.query("INSERT INTO wods (id, name, kind, config_json, note, created_at) VALUES (102, 'Jambes + tronc', 'sets', ?, NULL, '2026-09-07 18:35:00')").run(JSON.stringify(LEGS));
  return { dir, options: muscuFromEnv({ NUO_FITNESS_DIR: dir })!, db };
}

/** Tuesday 8 Sep 2026: A twice (chest press swapped for the Pec Fly on the 2nd set, 30 → 32,5 kg), then B once. */
const tuesday = {
  runId: "run-2026-09-08-1845",
  sessionId: 101,
  day: "2026-09-08",
  seconds: 1934,
  sets: [
    { block: 0, exercises: [{ name: "Chest Press", base: "Chest Press", reps: 10, kg: 30 }, { name: "Seated Row", base: "Seated Row", reps: 10, kg: 45 }] },
    { block: 0, exercises: [{ name: "Pec Fly", base: "Chest Press", reps: 12, kg: 32.5 }, { name: "Seated Row", base: "Seated Row", reps: 10, kg: 45 }] },
    { block: 1, exercises: [{ name: "Lat Pulldown", base: "Lat Pulldown", reps: 10, kg: 47.5 }, { name: "Lateral Raise", base: "Lateral Raise", reps: 15, kg: null }] },
  ],
};

const cleanups: (() => unknown)[] = [];
afterEach(async () => {
  for (const c of cleanups.splice(0)) await c();
});

function service() {
  const f = fitnessDir();
  const m = new Muscu(f.options);
  cleanups.push(() => m.close(), () => f.db.close(), () => rmSync(f.dir, { recursive: true, force: true }));
  return { ...f, m };
}

describe("muscu service", () => {
  test("NUO_FITNESS_DIR names the database and the chrono folder; without it the screen is off", () => {
    expect(muscuFromEnv({ NUO_FITNESS_DIR: "/srv/fitness" })).toEqual({ db: "/srv/fitness/data/fitness.db", chronoDir: "/srv/fitness/webapp/chrono" });
    expect(muscuFromEnv({ NUO_FITNESS_DIR: "/srv/fitness", NUO_FITNESS_DB: "/var/lib/fitness.db" })?.db).toBe("/var/lib/fitness.db");
    expect(muscuFromEnv({})).toBeUndefined();
  });

  test("lists the saved sessions live, newest first, with the machine photos of every exercise and replacement", () => {
    const { m, db } = service();
    const list = m.list();
    expect(list.sessions.map((s) => s.name)).toEqual(["Jambes + tronc", "Haut du corps"]);
    const upper = list.sessions[1]!;
    expect(upper).toMatchObject({ id: 101, sets: 3, rest: 75, restBlock: 120, rir: 2, days: [2], note: "Blocs dans l'ordre que tu veux." });
    expect(upper.blocks[0]!.exercises[0]).toEqual({ name: "Chest Press", reps: 10, alts: ["Pec Fly"] });
    expect(list.photos["Chest Press"]).toBe("/api/muscu/photos/mx/chest-press.jpg");
    expect(list.photos["Pec Fly"]).toBe("/api/muscu/photos/mx/pec-fly.jpg");
    // « haltère » asks for the free-weight row, not the machine.
    expect(list.photos["Rowing haltère"]).toBe("/api/muscu/photos/db-row-0.jpg");
    expect(list.photos["Lateral Raise"]).toBeUndefined();
    // A session the coach rewrites shows at once: nothing is copied.
    db.query("UPDATE wods SET name = 'Haut du corps (léger)' WHERE id = 101").run();
    expect(m.list().sessions[1]!.name).toBe("Haut du corps (léger)");
  });

  test("lists what every exercise and replacement is done with, the name's own words first", () => {
    const { m } = service();
    const { equipment } = m.list();
    expect(equipment["Chest Press"]).toBe("machine");
    expect(equipment["Pec Fly"]).toBe("machine");
    expect(equipment["Rowing haltère"]).toBe("dumbbells");
    // The lat pulldown machine's entry, but the name says the cable.
    expect(equipment["Tirage vertical poulie haute"]).toBe("cable");
    expect(equipment["Lateral Raise"]).toBeUndefined();
    expect(equipment["Hack Squat"]).toBeUndefined();

    const f = fitnessDir();
    cleanups.push(() => f.db.close(), () => rmSync(f.dir, { recursive: true, force: true }));
    const catalog = loadCatalog(f.options.chronoDir);
    expect(catalog.equipment("Kettlebell swing russe")).toBe("kettlebell");
    expect(catalog.equipment("Développé couché barre")).toBe("barbell");
    expect(catalog.equipment("Tractions poids du corps")).toBe("bodyweight");
    expect(catalog.equipment("Farmer walk")).toBeNull();
  });

  test("a finished session becomes the coach's workout and its loads prefill the next one", () => {
    const { m, db } = service();
    const out = m.finish(tuesday);
    expect(out.title).toBe("Muscu — Haut du corps");
    expect(out.detail).toBe(
      [
        'Session "Haut du corps" (Muscu screen): 32:14, 3/6 sets.',
        "Actual order: A → B · 2 reps in reserve targeted",
        "A · Chest Press 1×10 · 30 kg; ⇄ Pec Fly (instead of Chest Press) 1×12 · 32.5 kg; Seated Row 2×10 · 45 kg",
        "B · Lat Pulldown 1×10 · 47.5 kg; Lateral Raise 1×15",
      ].join("\n"),
    );
    expect(db.query("SELECT day, title, detail FROM workouts").all()).toEqual([{ day: "2026-09-08", title: out.title, detail: out.detail }]);
    const loads = m.list().loads;
    expect(loads["Pec Fly"]).toEqual({ kg: 32.5, reps: 12, day: "2026-09-08" });
    expect(loads["Lat Pulldown"]).toEqual({ kg: 47.5, reps: 10, day: "2026-09-08" });
    expect(loads["Lateral Raise"]).toBeUndefined();
  });

  test("the same run sent again rewrites its workout instead of adding a second one", () => {
    const { m, db } = service();
    const first = m.finish(tuesday);
    const again = m.finish({ ...tuesday, seconds: 2100, sets: [...tuesday.sets, { block: 1, exercises: tuesday.sets[2]!.exercises }] });
    expect(again.workoutId).toBe(first.workoutId);
    const rows = db.query("SELECT detail FROM workouts").all() as { detail: string }[];
    expect(rows).toHaveLength(1);
    expect(rows[0]!.detail).toContain("35:00, 4/6 sets");
  });

  test("a superset told one exercise at a time in the chat keeps one line per exercise", () => {
    const upper = parseSession({ id: 101, name: "Haut du corps", config_json: JSON.stringify(UPPER_BODY), note: null })!;
    const press = { name: "Chest Press", base: "Chest Press", reps: 10, kg: 30 };
    const row = { name: "Seated Row", base: "Seated Row", reps: 10, kg: 45 };
    const text = recap(upper, { ...tuesday, sets: [{ block: 0, exercises: [press, row] }, { block: 0, exercises: [row] }] });
    expect(text).toContain("A · Chest Press 1×10 · 30 kg; Seated Row 2×10 · 45 kg");
  });

  test("blocks never started are listed as not done", () => {
    const upper = parseSession({ id: 101, name: "Haut du corps", config_json: JSON.stringify(UPPER_BODY), note: null })!;
    const text = recap(upper, { ...tuesday, sets: [tuesday.sets[0]!] });
    expect(text.split("\n").at(-1)).toBe("Not done: B");
  });

  test("refuses unknown sessions, blocks and malformed sends", () => {
    const { m } = service();
    expect(() => m.finish({ ...tuesday, sessionId: 99 })).toThrow("session not found");
    expect(() => m.finish({ ...tuesday, sets: [{ block: 5, exercises: tuesday.sets[0]!.exercises }] })).toThrow("unknown block");
    expect(() => m.finish({ ...tuesday, day: "24/11/2026" })).toThrow("YYYY-MM-DD");
    expect(() => m.finish({ ...tuesday, runId: "x" })).toThrow("runId");
  });

  test("serves only the chrono's photos", () => {
    const { m, dir } = service();
    expect(m.photo("mx/chest-press.jpg")).toBe(join(dir, "webapp/chrono/img/mx/chest-press.jpg"));
    expect(m.photo("mx/pec-fly.jpg")).toBeNull();
    expect(m.photo("../exercises.js")).toBeNull();
    expect(m.photo("mx/../../exercises.js")).toBeNull();
  });
});

/** Tuesday's extras: a Cable Curl added during the session (hors programme), 3 sets, 12 → 15 kg is not real health data, just loads. */
const cableCurl = (reps: number, kg: number | null) => ({ block: null, exercises: [{ name: "Cable Curl", base: "Cable Curl", reps, kg }] });

describe("muscu interactive session", () => {
  test("lists the features this gateway offers", () => {
    const { m } = service();
    expect(m.list().features).toEqual(["search", "extras", "merge", "wods", "chat"]);
  });

  test("searches the catalog by name, accents, pattern, with photo and last load", () => {
    const { m } = service();
    m.finish(tuesday);
    expect(m.searchExercises("pec").exercises).toEqual([{ name: "Pec Fly", photo: "/api/muscu/photos/mx/pec-fly.jpg", load: { kg: 32.5, reps: 12, day: "2026-09-08" } }]);
    expect(m.searchExercises("HALTERE").exercises.map((e) => e.name)).toEqual(["Rowing haltère"]);
    expect(m.searchExercises("haltère").exercises[0]!.photo).toBe("/api/muscu/photos/db-row-0.jpg");
    // « tirage » only appears in the patterns of the pulldown and the seated row.
    expect(m.searchExercises("tirage vertical").exercises.map((e) => e.name)).toEqual(["Lat Pulldown", "Seated Row machine"]);
    expect(m.searchExercises("chest press").exercises[0]).toEqual({ name: "Chest Press machine", photo: "/api/muscu/photos/mx/chest-press.jpg" });
    expect(m.searchExercises("squat").exercises).toEqual([]);
  });

  test("an empty or overlong query is refused", () => {
    const { m } = service();
    expect(() => m.searchExercises("  ")).toThrow("q must be");
    expect(() => m.searchExercises(undefined)).toThrow("q must be");
    expect(() => m.searchExercises("x".repeat(61))).toThrow("q must be");
  });

  test("sets with block null are exercises added on the day: counted apart, recapped on an Added line, loads remembered", () => {
    const { m, db } = service();
    const out = m.finish({ ...tuesday, sets: [...tuesday.sets, cableCurl(12, 15), cableCurl(10, 17.5), cableCurl(8, 20)] });
    expect(out.detail.split("\n")).toEqual([
      'Session "Haut du corps" (Muscu screen): 32:14, 3/6 sets.',
      "Actual order: A → B · 2 reps in reserve targeted",
      "A · Chest Press 1×10 · 30 kg; ⇄ Pec Fly (instead of Chest Press) 1×12 · 32.5 kg; Seated Row 2×10 · 45 kg",
      "B · Lat Pulldown 1×10 · 47.5 kg; Lateral Raise 1×15",
      "Added · Cable Curl 12, 10, 8 · 15 → 20 kg",
    ]);
    // Block 19 is the highest accepted index; it is still checked against the session.
    expect(() => m.finish({ ...tuesday, sets: [{ block: 19, exercises: tuesday.sets[0]!.exercises }] })).toThrow("unknown block");
    expect(db.query("SELECT kg, reps FROM muscu_loads WHERE key = 'cable curl'").get()).toEqual({ kg: 20, reps: 8 });
  });

  test("added sets without a planned one leave the order empty and are grouped by name", () => {
    const upper = parseSession({ id: 101, name: "Haut du corps", config_json: JSON.stringify(UPPER_BODY), note: null })!;
    const text = recap(upper, { ...tuesday, seconds: 600, sets: [cableCurl(12, 15), cableCurl(12, 15)] });
    expect(text.split("\n")).toEqual([
      'Session "Haut du corps" (Muscu screen): 10:00, 0/6 sets.',
      "Actual order: none · 2 reps in reserve targeted",
      "Not done: A, B",
      "Added · Cable Curl 2×12 · 15 kg",
    ]);
  });

  test("without added sets the recap is the one the coach already reads", () => {
    const upper = parseSession({ id: 101, name: "Haut du corps", config_json: JSON.stringify(UPPER_BODY), note: null })!;
    expect(recap(upper, tuesday)).not.toContain("Added");
  });

  test("lists the day's workouts except those created by the screen, newest first", () => {
    const { m, db } = service();
    const insert = db.query("INSERT INTO workouts (day, title, detail, created_at) VALUES (?, ?, ?, ?)");
    insert.run("2026-09-08", "Séance salle", "Pompes 4×15", "2026-09-08 12:30:00");
    insert.run("2026-09-08", "Footing 8 km", null, "2026-09-08 19:10:00");
    insert.run("2026-09-09", "Yoga", null, "2026-09-09 07:00:00");
    m.finish(tuesday);
    expect(m.workouts("2026-09-08")).toEqual({
      workouts: [
        { id: 2, title: "Footing 8 km", createdAt: "2026-09-08 19:10:00" },
        { id: 1, title: "Séance salle", createdAt: "2026-09-08 12:30:00" },
      ],
    });
    expect(() => m.workouts("08/09/2026")).toThrow("YYYY-MM-DD");
  });

  test("into completes the coach's workout: its title stays, its detail comes first, a resend never doubles the recap", () => {
    const { m, db } = service();
    const id = (db.query("INSERT INTO workouts (day, title, detail) VALUES ('2026-09-08', 'Séance salle', 'Pompes 4×15') RETURNING id").get() as { id: number }).id;
    const first = m.finish({ ...tuesday, into: id });
    expect(first).toMatchObject({ workoutId: id, title: "Séance salle" });
    expect(first.detail).toBe(`Pompes 4×15\n\n${recap(m.list().sessions[1]!, tuesday)}`);
    const again = m.finish({ ...tuesday, seconds: 2100, into: id });
    expect(again.workoutId).toBe(id);
    const rows = db.query("SELECT title, detail FROM workouts").all() as { title: string; detail: string }[];
    expect(rows).toHaveLength(1);
    expect(rows[0]!.title).toBe("Séance salle");
    expect(rows[0]!.detail.startsWith("Pompes 4×15\n\nSession")).toBe(true);
    expect(rows[0]!.detail.match(/Session "/g)).toHaveLength(1);
    expect(rows[0]!.detail).toContain("35:00");
    // Another target on the resend: the first one is kept.
    const other = (db.query("INSERT INTO workouts (day, title) VALUES ('2026-09-08', 'Footing 8 km') RETURNING id").get() as { id: number }).id;
    expect(m.finish({ ...tuesday, into: other }).workoutId).toBe(id);
    expect(db.query("SELECT detail FROM workouts WHERE id = ?").get(other)).toEqual({ detail: null });
    // The completed workout no longer shows in the list.
    expect(m.workouts("2026-09-08").workouts.map((w) => w.id)).toEqual([other]);
  });

  test("into refuses a missing workout, another day and a workout the screen created", () => {
    const { m, db } = service();
    const other = (db.query("INSERT INTO workouts (day, title) VALUES ('2026-09-07', 'Course') RETURNING id").get() as { id: number }).id;
    expect(() => m.finish({ ...tuesday, into: 999 })).toThrow("workout not found");
    expect(() => m.finish({ ...tuesday, into: other })).toThrow("workout not found");
    expect(() => m.finish({ ...tuesday, into: "12" })).toThrow("into must be");
    const screen = m.finish({ ...tuesday, runId: "run-2026-09-08-0900" });
    expect(() => m.finish({ ...tuesday, into: screen.workoutId })).toThrow("workout not found");
    expect(db.query("SELECT COUNT(*) AS n FROM muscu_runs").get()).toEqual({ n: 1 });
  });

  test("a muscu_runs table made before base_detail gets the column and keeps its runs", () => {
    const f = fitnessDir();
    cleanups.push(() => f.db.close(), () => rmSync(f.dir, { recursive: true, force: true }));
    f.db.exec("CREATE TABLE muscu_runs (run_id TEXT PRIMARY KEY, workout_id INTEGER NOT NULL);");
    f.db.exec("INSERT INTO workouts (day, title, detail) VALUES ('2026-09-01', 'Séance jambes', 'old recap');");
    f.db.exec("INSERT INTO muscu_runs (run_id, workout_id) VALUES ('run-2026-09-01-1800', 1);");
    const m = new Muscu(f.options);
    cleanups.push(() => m.close());
    m.list();
    const cols = (f.db.query("PRAGMA table_info(muscu_runs)").all() as { name: string }[]).map((c) => c.name);
    expect(cols).toEqual(["run_id", "workout_id", "base_detail"]);
    expect(f.db.query("SELECT base_detail FROM muscu_runs").get()).toEqual({ base_detail: null });
    const out = m.finish({ ...tuesday, runId: "run-2026-09-01-1800", day: "2026-09-01" });
    expect(out.workoutId).toBe(1);
  });

  test("the coach guide appears only for bots with the fitness tool server", () => {
    const base = { name: "Coach", instructions: "Coach sportif de Julie.", permissionPolicy: "ask" } as any;
    const withFitness = effectiveInstructions({ ...base, toolServers: ["fitness"] });
    expect(withFitness).toContain("nuo://muscu/session/<id>");
    expect(withFitness).toContain("nuo://muscu/use/");
    expect(withFitness).toContain("`save_wod`");
    expect(withFitness).toContain("`timed_wod_save`");
    expect(withFitness).toContain("nuo://muscu/wod/<id>");
    expect(withFitness).toContain("`muscu_session`");
    expect(withFitness).toContain("`muscu_log`");
    expect(effectiveInstructions({ ...base, toolServers: [] })).not.toContain("nuo://muscu");
  });
});

/** « Moteur 12 » as the coach saves it for the WOD tab. */
const ENGINE = {
  name: "Moteur 12",
  format: "amrap",
  minutes: 12,
  movements: [
    { name: "Kettlebell swings", reps: 12, load: "20 kg" },
    { name: "Box jumps", reps: 10, load: "50 cm" },
    { name: "Burpees", reps: 8 },
    { name: "Rameur", reps: 250, unit: "m" },
  ],
  note: "Rythme tenable, vise 5 tours.",
};

/** Tuesday 1 Dec 2026, 18:40: 4 rounds and the swings plus box jumps of the fifth. */
const engineResult = (wodId: number) => ({
  runId: "wod-2026-12-01-1840",
  wodId,
  day: "2026-12-01",
  seconds: 720,
  rx: true,
  rpe: 8,
  rounds: 4,
  reps: 22,
  laps: [144, 156, 158, 171],
});

describe("timed WODs", () => {
  test("each format gets its usual clock when the coach leaves it out", () => {
    expect(normalizeWod({ name: "Moteur 12", format: "AMRAP", movements: ["Burpees"] })).toMatchObject({ format: "amrap", minutes: 12 });
    expect(normalizeWod({ name: "Épaules", format: "emom", movements: [{ name: "Wall balls", reps: 12, load: "9 kg" }] })).toMatchObject({ minutes: 10, every: 60 });
    expect(normalizeWod({ name: "Finisher gainage", format: "tabata", movements: [{ name: "Mountain climbers" }, { name: "Hollow hold" }] })).toMatchObject({
      rounds: 8,
      work: 20,
      rest: 10,
      movements: [{ name: "Mountain climbers" }, { name: "Hollow hold" }],
    });
    const ladder = normalizeWod({ name: "21-15-9", format: "for time", minutes: 15, ladder: [21, 15, 9], movements: [{ name: "Thrusters", load: "30 kg" }, { name: "Tractions" }] });
    expect(ladder).toMatchObject({ format: "fortime", ladder: [21, 15, 9], minutes: 15 });
    expect(ladder.rounds).toBeUndefined();
    expect(() => normalizeWod({ name: "Moteur 12", format: "chipper", movements: ["Burpees"] })).toThrow("format must be one of");
    expect(() => normalizeWod({ name: "Moteur 12", format: "amrap", movements: [] })).toThrow("movements needs");
    expect(() => normalizeWod({ format: "amrap", movements: ["Burpees"] })).toThrow("name is required");
  });

  test("the score reads as on a whiteboard, per format", () => {
    const engine = normalizeWod(ENGINE);
    expect(scoreText(engine, { day: "2026-12-01", seconds: 720, rx: true, rounds: 4, reps: 22 })).toBe("4 rounds + 22 reps");
    const emom = normalizeWod({ name: "Épaules", format: "emom", minutes: 4, movements: ["Wall balls", "Push press"] });
    expect(scoreText(emom, { day: "2026-12-01", seconds: 240, rx: true, laps: [34, 36, null, 41] })).toBe("3/4 intervals on time");
    expect(scoreText(emom, { day: "2026-12-01", seconds: 240, rx: true })).toBe("intervals not ticked");
    const tabata = normalizeWod({ name: "Finisher gainage", format: "tabata", movements: ["Mountain climbers"] });
    expect(scoreText(tabata, { day: "2026-12-01", seconds: 240, rx: true, roundReps: [22, 20, 18, 16] })).toBe("lowest round 16 reps, 76 in total");
    expect(scoreText(tabata, { day: "2026-12-01", seconds: 240, rx: true })).toBe("no reps counted");
    const fortime = normalizeWod({ name: "21-15-9", format: "fortime", minutes: 15, ladder: [21, 15, 9], movements: ["Thrusters", "Tractions"] });
    expect(scoreText(fortime, { day: "2026-12-01", seconds: 761, rx: true, finished: true })).toBe("finished in 12:41");
    expect(scoreText(fortime, { day: "2026-12-01", seconds: 900, rx: true, finished: false, rounds: 2, reps: 6 })).toBe("capped at 15:00 with 2 rounds + 6 reps");
  });

  test("the coach saves, lists, replaces and deletes a WOD; the screen gets it with its last score", () => {
    const { m } = service();
    const saved = m.wodTool("timed_wod_save", ENGINE);
    expect(saved).toBe(
      'Saved timed WOD #1 "Moteur 12": AMRAP 12 min, 12 Kettlebell swings (20 kg), 10 Box jumps (50 cm), 8 Burpees, 250 m Rameur. It is in the WOD tab of the Muscu screen (link: nuo://muscu/wod/1).',
    );
    const [wod] = m.list().wods;
    expect(wod).toEqual({ id: 1, name: "Moteur 12", format: "amrap", minutes: 12, note: "Rythme tenable, vise 5 tours.", movements: ENGINE.movements });

    m.finishWod(engineResult(1));
    expect(m.list().wods[0]!.last).toEqual({ day: "2026-12-01", seconds: 720, rx: true, rpe: 8, rounds: 4, reps: 22, laps: [144, 156, 158, 171] });
    expect(m.wodTool("timed_wod_list", {})).toBe(
      "#1 Moteur 12: AMRAP 12 min, 12 Kettlebell swings (20 kg), 10 Box jumps (50 cm), 8 Burpees, 250 m Rameur\nNote: Rythme tenable, vise 5 tours.\nLast: 2026-12-01, 4 rounds + 22 reps",
    );

    m.wodTool("timed_wod_save", { ...ENGINE, id: 1, minutes: 15 });
    expect(m.list().wods.map((w) => [w.id, w.minutes])).toEqual([[1, 15]]);
    expect(() => m.wodTool("timed_wod_save", { ...ENGINE, id: 7 })).toThrow("WOD not found");
    expect(m.wodTool("timed_wod_delete", { id: 1 })).toBe('Timed WOD #1 "Moteur 12" deleted.');
    expect(m.list().wods).toEqual([]);
    expect(m.wodTool("timed_wod_list", {})).toBe("No timed WOD saved.");
  });

  test("a finished WOD becomes the coach's workout, and sending the same run again rewrites it", () => {
    const { m, db } = service();
    m.wodTool("timed_wod_save", ENGINE);
    const out = m.finishWod(engineResult(1));
    expect(out.title).toBe("WOD: Moteur 12");
    expect(out.detail).toBe(
      [
        'WOD "Moteur 12" (Muscu screen, AMRAP 12 min): 4 rounds + 22 reps, Rx.',
        "Movements: 12 Kettlebell swings (20 kg), 10 Box jumps (50 cm), 8 Burpees, 250 m Rameur.",
        "Round times: 2:24, 2:36, 2:38, 2:51.",
        "Effort felt: 8/10.",
      ].join("\n"),
    );
    const again = m.finishWod({ ...engineResult(1), rx: false, reps: 18 });
    expect(again.workoutId).toBe(out.workoutId);
    expect(db.query("SELECT COUNT(*) AS n FROM workouts").get()).toEqual({ n: 1 });
    expect((db.query("SELECT detail FROM workouts").get() as { detail: string }).detail).toStartWith('WOD "Moteur 12" (Muscu screen, AMRAP 12 min): 4 rounds + 18 reps, scaled.');
    expect(() => m.finishWod({ ...engineResult(1), wodId: 9 })).toThrow("WOD not found");
    expect(() => m.finishWod({ ...engineResult(1), runId: "x" })).toThrow("runId is required");
    expect(() => m.finishWod({ ...engineResult(1), day: "mardi" })).toThrow("day must be");
  });

  test("an EMOM recap says which intervals ran out", () => {
    const emom = normalizeWod({ name: "Épaules", format: "emom", minutes: 4, movements: [{ name: "Wall balls", reps: 12, load: "9 kg" }, { name: "Push press", reps: 10, load: "30 kg" }] });
    const r = { runId: "wod-2026-12-02-0700", wodId: 2, day: "2026-12-02", seconds: 240, rx: true, laps: [34, 36, null, 41] };
    expect(wodRecap(emom, r)).toBe(
      [
        'WOD "Épaules" (Muscu screen, EMOM 4 min): 3/4 intervals on time, Rx.',
        "Movements: 12 Wall balls (9 kg), 10 Push press (30 kg).",
        "Interval times: 0:34, 0:36, missed, 0:41.",
      ].join("\n"),
    );
  });

  test("an EMOM's minutes on the clock are neither scored nor missed", () => {
    const evening = normalizeWod({
      name: "Moteur du soir",
      format: "emom",
      minutes: 20,
      movements: [
        { name: "Rameur", reps: 60, unit: "s" },
        { name: "Kettlebell swings", reps: 15, load: "20 kg" },
        { name: "Fentes", reps: 12 },
        { name: "Burpees", reps: 10 },
        { name: "Repos", reps: 60, unit: "s" },
      ],
    });
    // Sent by an app that still had a Done button on them: two rower minutes ticked, the others left at null.
    const ticked = [null, 38, 41, 44, null, 52, 39, 43, 46, null, null, 40, 44, 47, null, 55, 41, 45, 48, null];
    expect(scoreText(evening, { day: "2026-12-10", seconds: 1200, rx: true, laps: ticked })).toBe("12/12 intervals on time (+ 8 min on the clock)");
    const laps = ticked.map((l, i) => ([0, 4].includes(i % 5) ? 60 : l));
    const recap = wodRecap(evening, { runId: "wod-2026-12-10-1900", wodId: 7, day: "2026-12-10", seconds: 1200, rx: true, laps });
    expect(recap).not.toContain("missed");
    expect(recap.split("\n")[2]).toBe(
      "Interval times: 1:00 on the clock, 0:38, 0:41, 0:44, 1:00 on the clock, 1:00 on the clock, 0:39, 0:43, 0:46, 1:00 on the clock, " +
        "1:00 on the clock, 0:40, 0:44, 0:47, 1:00 on the clock, 1:00 on the clock, 0:41, 0:45, 0:48, 1:00 on the clock.",
    );
    // Stopped after 5:30: two minutes on the clock were reached, the rower minute at 5:00 was not over.
    const stopped = { runId: "wod-2026-12-11-1900", wodId: 7, day: "2026-12-11", seconds: 330, rx: true, laps: [60, 38, 41, 44, 60, null, null, null] };
    expect(scoreText(evening, stopped)).toBe("3/12 intervals on time (+ 2 min on the clock)");
    expect(wodRecap(evening, stopped).split("\n")[2]).toBe(
      "Interval times: 1:00 on the clock, 0:38, 0:41, 0:44, 1:00 on the clock, not reached, missed, missed.",
    );
    const restOnly = normalizeWod({ name: "Récup", format: "emom", minutes: 3, every: 90, movements: [{ name: "Repos", reps: 90, unit: "s" }] });
    expect(scoreText(restOnly, { day: "2026-12-10", seconds: 270, rx: true, laps: [90, 90, 90] })).toBe("3 × 90 s on the clock");
  });

  test("only the coach reads and fills in the session under way", async () => {
    const names = (muscu?: boolean) => toolDefinitions(Date.now(), { muscu }).map((d) => d.name);
    expect(names(true)).toEqual(expect.arrayContaining(["muscu_session", "muscu_log"]));
    expect(names()).not.toContain("muscu_log");
    const tools = new NuoTools({ url: "http://127.0.0.1:9", token: "local", botId: "bot-assistant" });
    await expect(tools.call("muscu_log", {})).rejects.toThrow("reserved for the coach");
  });

  test("only the coach is offered the WOD tools, and they need the gateway's muscu routes", async () => {
    const names = (muscu?: boolean) => toolDefinitions(Date.now(), { muscu }).map((d) => d.name);
    expect(names(true)).toEqual(expect.arrayContaining(["timed_wod_save", "timed_wod_list", "timed_wod_delete"]));
    expect(names()).not.toContain("timed_wod_save");
    const tools = new NuoTools({ url: "http://127.0.0.1:9", token: "local", botId: "bot-assistant" });
    await expect(tools.call("timed_wod_list", {})).rejects.toThrow("reserved for the coach");
  });
});

describe("muscu routes", () => {
  let t: TestApp;
  afterEach(async () => t && (await t.close()));

  test("the paired app lists the sessions, loads a photo and logs a session", async () => {
    const f = fitnessDir();
    cleanups.push(() => f.db.close(), () => rmSync(f.dir, { recursive: true, force: true }));
    t = await startTestApp({ muscu: f.options });
    const list = await t.api("GET", "/api/muscu");
    expect(list.status).toBe(200);
    expect(list.data.sessions.map((s: { id: number }) => s.id)).toEqual([102, 101]);

    const photo = await fetch(t.base + "/api/muscu/photos/mx/chest-press.jpg", { headers: { authorization: `Bearer ${t.token}` } });
    expect(photo.status).toBe(200);
    expect(photo.headers.get("content-type")).toBe("image/jpeg");
    expect(new Uint8Array(await photo.arrayBuffer())[0]).toBe(0xff);
    expect((await t.api("GET", "/api/muscu/photos/mx/pec-fly.jpg")).status).toBe(404);

    const done = await t.api("POST", "/api/muscu/sessions", tuesday);
    expect(done.status).toBe(200);
    expect(done.data.title).toBe("Muscu — Haut du corps");
    expect((await t.api("POST", "/api/muscu/sessions", { ...tuesday, sessionId: 99 })).status).toBe(400);
  });

  test("the paired app searches the catalog and lists the day's workouts", async () => {
    const f = fitnessDir();
    cleanups.push(() => f.db.close(), () => rmSync(f.dir, { recursive: true, force: true }));
    f.db.exec("INSERT INTO workouts (day, title, detail, created_at) VALUES ('2026-09-08', 'Séance salle', 'Pompes 4×15', '2026-09-08 12:30:00')");
    t = await startTestApp({ muscu: f.options });
    expect((await t.api("GET", "/api/muscu")).data.features).toEqual(["search", "extras", "merge", "wods", "chat"]);
    const found = await t.api("GET", "/api/muscu/exercises?q=chest%20press");
    expect(found.status).toBe(200);
    expect(found.data).toEqual({ exercises: [{ name: "Chest Press machine", photo: "/api/muscu/photos/mx/chest-press.jpg" }] });
    expect((await t.api("GET", "/api/muscu/exercises?q=")).status).toBe(400);
    expect((await t.api("GET", "/api/muscu/exercises")).status).toBe(400);
    expect((await t.api("GET", `/api/muscu/exercises?q=${"a".repeat(61)}`)).status).toBe(400);

    const day = await t.api("GET", "/api/muscu/workouts?day=2026-09-08");
    expect(day.status).toBe(200);
    expect(day.data).toEqual({ workouts: [{ id: 1, title: "Séance salle", createdAt: "2026-09-08 12:30:00" }] });
    expect((await t.api("GET", "/api/muscu/workouts?day=demain")).status).toBe(400);

    const done = await t.api("POST", "/api/muscu/sessions", { ...tuesday, into: 1 });
    expect(done.status).toBe(200);
    expect(done.data.title).toBe("Séance salle");
    expect((await t.api("POST", "/api/muscu/sessions", { ...tuesday, runId: "run-2026-09-08-2000", into: 42 })).status).toBe(400);
  });

  test("the coach saves a WOD with the local token and the app sends its score", async () => {
    const f = fitnessDir();
    cleanups.push(() => f.db.close(), () => rmSync(f.dir, { recursive: true, force: true }));
    t = await startTestApp({ muscu: f.options, localToken: "local-secret" });
    const saved = await t.api("POST", "/api/muscu/tools/timed_wod_save", ENGINE, "local-secret");
    expect(saved.status).toBe(200);
    expect(saved.data.text).toStartWith('Saved timed WOD #1 "Moteur 12"');
    expect((await t.api("POST", "/api/muscu/tools/timed_wod_save", { ...ENGINE, format: "chipper" }, "local-secret")).status).toBe(400);
    expect((await t.api("POST", "/api/muscu/tools/save_wod", ENGINE, "local-secret")).status).toBe(404);
    // The paired app neither reaches the coach's tools nor the local token the app's routes.
    expect((await t.api("POST", "/api/muscu/tools/timed_wod_save", ENGINE)).status).toBe(404);
    expect((await t.api("POST", "/api/muscu/wods/results", engineResult(1), "local-secret")).status).toBe(401);

    const list = await t.api("GET", "/api/muscu");
    expect(list.data.wods.map((w: { name: string }) => w.name)).toEqual(["Moteur 12"]);
    const done = await t.api("POST", "/api/muscu/wods/results", engineResult(1));
    expect(done.status).toBe(200);
    expect(done.data.title).toBe("WOD: Moteur 12");
    expect((await t.api("GET", "/api/muscu")).data.wods[0].last.rounds).toBe(4);
    expect((await t.api("POST", "/api/muscu/wods/results", { ...engineResult(1), wodId: 5 })).status).toBe(400);
  });

  test("the coach's agent starts with the WOD tools and saves one through the nuo server", async () => {
    const f = fitnessDir();
    cleanups.push(() => f.db.close(), () => rmSync(f.dir, { recursive: true, force: true }));
    const fitness = { id: "fitness", name: "Fitness", description: "Repas, séances et WHOOP", tools: ["save_wod"], command: "node", args: ["server.js"], cwd: "/opt/fitness", env: {} };
    t = await startTestApp({ muscu: f.options, localToken: "local-secret", tools: [fitness] });
    const coach = (await t.api("POST", "/api/bots", { name: "Coach" })).data;
    await t.api("PUT", `/api/bots/${coach.id}/draft`, botConfig({ name: "Coach", toolServers: ["fitness"] }));
    const conv = (await t.api("POST", "/api/conversations", { botId: coach.id, useDraft: true })).data;
    const sock = await Socket.open(t);
    cleanups.push(() => sock.close());
    sock.send({ type: "prompt", conversationId: conv.id, text: "repeat: Prépare-moi un AMRAP" });
    expect((await sock.next("message.end")).stopReason).toBe("end_turn");
    // Public in the server's env: a sealed variable would still reach it, but this one names no secret.
    expect(t.runtime.starts[0]!.mcpServers.find((m) => m.name === "nuo")?.env.NUO_MUSCU).toBe("1");

    const tools = new NuoTools({ url: t.base, token: "local-secret", botId: coach.id, conversationId: conv.id, muscu: true });
    expect(await tools.call("timed_wod_save", ENGINE)).toStartWith('Saved timed WOD #1 "Moteur 12"');
    await expect(tools.call("timed_wod_delete", { id: 8 })).rejects.toThrow("WOD not found");
  });

  test("needs a paired device", async () => {
    const f = fitnessDir();
    cleanups.push(() => f.db.close(), () => rmSync(f.dir, { recursive: true, force: true }));
    t = await startTestApp({ muscu: f.options });
    const res = await fetch(t.base + "/api/muscu");
    expect(res.status).toBe(401);
  });

  test("without the fitness coach the routes do not exist", async () => {
    t = await startTestApp();
    expect((await t.api("GET", "/api/muscu")).status).toBe(404);
  });
});
