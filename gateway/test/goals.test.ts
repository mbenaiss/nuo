import { afterEach, describe, expect, test } from "bun:test";
import type { Database } from "bun:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDataDb } from "../src/data/db";
import { Goals } from "../src/goals/service";
import { countGoal, freeSlots, parseHours, periodRange, progressOf, slotLabel, type Goal } from "../src/goals/progress";
import { GOAL_FOLLOWUP_PROMPT } from "../src/goals/followup";
import { NuoTools, toolDefinitions } from "../src/mcp/nuo-server";
import { NUO_TOOL_RULES } from "../src/relay/whitelist";
import { botConfig, startTestApp, TEST_SCHEMA_DIRS, type TestApp } from "./helpers";

const dirs: string[] = [];
const dbs: Database[] = [];
let t: TestApp | undefined;

afterEach(async () => {
  for (const db of dbs.splice(0)) db.close();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  if (t) {
    await t.app.scheduler.idle();
    await t.close();
    t = undefined;
  }
});

function dataDb(): Database {
  const dir = mkdtempSync(join(tmpdir(), "nuo-goals-"));
  dirs.push(dir);
  const db = openDataDb(join(dir, "data.db"), TEST_SCHEMA_DIRS);
  dbs.push(db);
  return db;
}

const goal = (over: Partial<Goal> = {}): Goal => ({ id: "g", title: "Sport", measure: "workouts", target: 3, period: "week", types: [], sources: [], ...over });

// Thursday 17 December 2026, 18:00 in Paris.
const THURSDAY_EVENING = Date.parse("2026-12-17T17:00:00Z");
const WEEK = periodRange("week", "2026-12-17");

describe("goal progress", () => {
  test("a week runs Monday to Sunday, a month over its days", () => {
    expect(periodRange("week", "2026-12-17")).toEqual({ start: "2026-12-14", end: "2026-12-20", days: 7 });
    expect(periodRange("week", "2026-12-20")).toEqual({ start: "2026-12-14", end: "2026-12-20", days: 7 });
    expect(periodRange("month", "2027-02-10")).toEqual({ start: "2027-02-01", end: "2027-02-28", days: 28 });
  });

  test("a gym session the watch and Muscu both recorded counts once, a short or other workout not at all", () => {
    const data = {
      workouts: [
        { day: "2026-12-14", activity: "strength", minutes: 55 },
        { day: "2026-12-15", activity: "running", minutes: 42 },
        { day: "2026-12-15", activity: "walking", minutes: 8 },
        { day: "2026-12-13", activity: "running", minutes: 60 },
      ],
      muscu: [
        { day: "2026-12-14", title: "Haut du corps" },
        { day: "2026-12-16", title: "Jambes" },
      ],
    };
    const all = countGoal(goal(), data, WEEK);
    expect(all.done).toBe(3);
    expect(all.days.map((d) => [d.day, d.count, d.what])).toEqual([
      ["2026-12-14", 1, ["strength 55 min"]],
      ["2026-12-15", 1, ["running 42 min"]],
      ["2026-12-16", 1, ["Muscu : Jambes"]],
    ]);
    // A running goal leaves Muscu out unless asked.
    expect(countGoal(goal({ types: ["running"] }), data, WEEK).done).toBe(1);
    expect(countGoal(goal({ types: ["running"], sources: ["muscu"] }), data, WEEK).done).toBe(2);
    expect(countGoal(goal(), { muscu: [] }, WEEK).missing).toEqual(["health"]);
  });

  test("steps, exercise and sleep count the days over their threshold; manual habits their ticks", () => {
    const activity = [
      { day: "2026-12-14", steps: 12_000, exerciseMinutes: 45 },
      { day: "2026-12-15", steps: 6_000, exerciseMinutes: 31 },
      { day: "2026-12-16", steps: 10_000 },
    ];
    expect(countGoal(goal({ measure: "steps", target: 5 }), { activity }, WEEK).done).toBe(2);
    expect(countGoal(goal({ measure: "steps", target: 5, threshold: 5_000 }), { activity }, WEEK).done).toBe(3);
    expect(countGoal(goal({ measure: "exercise", target: 7 }), { activity }, WEEK).days[0]!.what).toEqual(["45 min d'exercice"]);
    const sleep = [{ day: "2026-12-15", asleepMinutes: 7 * 60 + 12 }, { day: "2026-12-16", asleepMinutes: 6 * 60 }];
    expect(countGoal(goal({ measure: "sleep", target: 5 }), { sleep }, WEEK).days).toEqual([{ day: "2026-12-15", count: 1, what: ["7 h 12"] }]);
    expect(countGoal(goal({ measure: "manual", target: 4 }), { checks: ["2026-12-14", "2026-12-21"] }, WEEK).done).toBe(1);
  });

  test("status: reached, on track, behind the pace, or out of reach", () => {
    const g = goal();
    expect(progressOf(g, 3, WEEK, "2026-12-17").status).toBe("done");
    expect(progressOf(g, 1, WEEK, "2026-12-17")).toMatchObject({ status: "on_track", remaining: 2, daysLeft: 4, expected: 1 });
    expect(progressOf(g, 0, WEEK, "2026-12-17").status).toBe("behind");
    expect(progressOf(goal({ target: 5 }), 0, WEEK, "2026-12-17").status).toBe("missed");
    expect(progressOf(g, 0, WEEK, "2026-12-17", true).status).toBe("unknown");
  });

  test("hours in the user's words", () => {
    expect(parseHours("lun-ven 07:00-08:30 18h30-21h; sam,dim 9h-12h")).toEqual({
      mon: [["07:00", "08:30"], ["18:30", "21:00"]],
      tue: [["07:00", "08:30"], ["18:30", "21:00"]],
      wed: [["07:00", "08:30"], ["18:30", "21:00"]],
      thu: [["07:00", "08:30"], ["18:30", "21:00"]],
      fri: [["07:00", "08:30"], ["18:30", "21:00"]],
      sat: [["09:00", "12:00"]],
      sun: [["09:00", "12:00"]],
    });
    expect(Object.keys(parseHours("19:00-20:00"))).toHaveLength(7);
    expect(() => parseHours("lun 21:00-19:00")).toThrow("illisible");
    expect(() => parseHours("demain 9h-10h")).toThrow("jour illisible");
  });

  test("one free slot a day, around busy time, skipping days already done", () => {
    const busy = [{ start: Date.parse("2026-12-17T17:00:00Z"), end: Date.parse("2026-12-17T19:30:00Z") }];
    const slots = freeSlots(goal({ hours: "lun-ven 18:00-21:00; sam-dim 09:00-12:00" }), { now: THURSDAY_EVENING - 3600_000, until: WEEK.end, busy, skip: new Set(["2026-12-19"]) });
    expect(slots.map((s) => slotLabel(s))).toEqual(["ven. 18 déc. 18:00–19:00", "dim. 20 déc. 09:00–10:00"]);
  });
});

describe("goals service", () => {
  function service(over: Partial<ConstructorParameters<typeof Goals>[0]> = {}) {
    const db = dataDb();
    const calls: { tool: string; args: Record<string, unknown> }[] = [];
    const events: Record<string, unknown>[] = [];
    const pushes: string[] = [];
    const bots: string[][] = [];
    let workouts: unknown[] = [{ id: "w1", activity: "running", start: "2026-12-15T07:10:00+01:00", durationMinutes: 41 }];
    const goals = new Goals({
      db,
      clock: () => THURSDAY_EVENING,
      health: async (tool, args) => {
        calls.push({ tool, args });
        if (tool === "health_workouts") return { count: workouts.length, workouts };
        throw new Error("no device");
      },
      muscu: () => ({ logged: () => [{ day: "2026-12-14", title: "Haut du corps" }] }),
      busy: () => [],
      createEvent: async (args) => {
        events.push(args);
        return { id: "EV1", title: args.title };
      },
      notify: (title, body) => pushes.push(`${title} | ${body}`),
      followUps: (b) => bots.push([...b]),
      healthTtlMs: 0,
      ...over,
    });
    return { db, goals, calls, events, pushes, bots, setWorkouts: (w: unknown[]) => (workouts = w) };
  }

  test("a goal is counted from Health and Muscu, kept in the Objectifs collection, and read by widgets", async () => {
    const { db, goals, calls, bots } = service();
    const text = await goals.call("coach", "goal_save", { title: "Sport 3 fois", measure: "workouts", target: 3 });
    expect(text).toContain("2 / 3, En bonne voie");
    expect(text).toContain("lun. 14 déc. Muscu : Haut du corps ; mar. 15 déc. running 41 min");
    expect(text).toContain("v_objectifs");
    expect(calls[0]).toEqual({ tool: "health_workouts", args: { start: "2026-12-14", end: "2026-12-17", max: 200 } });
    expect(bots.at(-1)).toEqual(["coach"]);
    const row = db.query("SELECT titre, mesure, cible, periode, sources, progression, statut, debut_periode, bot_id FROM v_objectifs").get();
    expect(row).toEqual({ titre: "Sport 3 fois", mesure: "Séances", cible: 3, periode: "Semaine", sources: "[]", progression: "2 / 3", statut: "En bonne voie", debut_periode: "2026-12-14", bot_id: "coach" });
    // The app lists it with the other collections.
    expect(db.query("SELECT label FROM _collections WHERE id = 'objectifs'").get()).toEqual({ label: "Objectifs" });
  });

  test("Health out of reach: nothing is guessed, and what was counted stays", async () => {
    const { goals } = service({ health: async () => Promise.reject(new Error("timeout")) });
    const g = goals.save("coach", { title: "Pas", measure: "steps", target: 5 });
    const [r] = await goals.refresh();
    expect(r!.progress.status).toBe("unknown");
    expect(r!.error).toContain("Santé n'a pas répondu");
    expect(goals.needsProposal(r!, goals.slots(r!))).toBe(false);
    expect(g.measure).toBe("steps");
  });

  test("reaching a goal rings once", async () => {
    const { goals, pushes, setWorkouts } = service();
    goals.save("coach", { title: "Sport", target: 3 });
    await goals.refresh();
    expect(pushes).toEqual([]);
    setWorkouts([
      { activity: "running", start: "2026-12-15T07:10:00+01:00", durationMinutes: 41 },
      { activity: "cycling", start: "2026-12-17T12:10:00+01:00", durationMinutes: 50 },
    ]);
    await goals.refresh();
    await goals.refresh();
    expect(pushes).toEqual(["🎯 Goal reached | Sport: 3 / 3. Well done!"]);
  });

  test("the evening follow-up proposes slots only when the goal needs planning, then blocks the chosen one", async () => {
    const { goals, events, db } = service();
    const g = goals.save("coach", { title: "Courir", target: 4, types: ["course"], hours: "lun-ven 18:00-21:00; sam-dim 09:00-12:00" });
    expect(g.types).toEqual(["running"]);
    // 1 done, 3 to go in 4 free evenings and mornings: one day to spare, time to plan.
    const text = await goals.call("coach", "goals_list", { check: true });
    expect(text).toContain("1 / 4, En bonne voie");
    expect(text).toContain("jeu. 17 déc. 19:00–20:00 = 2026-12-17T18:00:00.000Z");
    expect(text).toContain("To propose");
    expect(text).toContain("ven. 18 déc. 18:00–19:00 = 2026-12-18T17:00:00.000Z");
    // Proposed today: not again tomorrow while days are to spare, and another bot's check leaves it out.
    expect(await goals.call("other", "goals_list", { check: true })).toContain("Answer exactly NOTHING");

    const blocked = await goals.call("coach", "goal_block", { id: g.id, start: "2026-12-18T17:00:00.000Z" });
    expect(blocked).toContain("ven. 18 déc. 18:00–19:00");
    expect(events[0]).toMatchObject({ title: "🎯 Courir", start: "2026-12-18T17:00:00.000Z", end: "2026-12-18T18:00:00.000Z", alarms: [30] });
    expect(db.query("SELECT event_id FROM objectifs_creneaux").get()).toEqual({ event_id: "EV1" });
    const after = await goals.call("coach", "goals_list", {});
    expect(after).toContain("Créneaux déjà bloqués : ven. 18 déc. 18:00–19:00");
    expect(after).not.toContain("ven. 18 déc. 18:00–19:00 = ");
    await expect(goals.call("coach", "goal_block", { id: g.id, start: "2026-12-10T17:00" })).rejects.toThrow("passed");
  });

  test("a goal on track is not proposed, nor one already reached", async () => {
    const { goals } = service();
    goals.save("coach", { title: "Sport", target: 2 });
    expect(await goals.call("coach", "goals_list", { check: true })).toContain("NOTHING");
    expect(await goals.followUpNeeded("coach")).toBe(false);
  });

  test("manual habits are ticked, the others refuse it; archiving stops the follow-up", async () => {
    const { goals, bots } = service();
    const g = goals.save("coach", { title: "Méditer", measure: "manual", target: 4 });
    expect(await goals.call("coach", "goal_check", { id: g.id })).toContain("1 / 4");
    expect(await goals.call("coach", "goal_check", { id: g.id, day: "2026-12-14" })).toContain("2 / 4");
    expect(await goals.call("coach", "goal_check", { id: g.id, day: "2026-12-14", undo: true })).toContain("1 / 4");
    expect(() => goals.check(g.id, "2026-12-25")).toThrow("to come");
    const sport = goals.save("coach", { title: "Sport", target: 2 });
    expect(() => goals.check(sport.id, undefined)).toThrow("only manual goals");
    goals.archive(g.id);
    goals.archive(sport.id);
    expect(bots.at(-1)).toEqual([]);
    expect(() => goals.save("coach", { title: "x", target: 0 })).toThrow("target");
    expect(() => goals.save("coach", { title: "x", target: 2, hours: "n'importe quand" })).toThrow("hours");
  });
});

describe("goals in the gateway", () => {
  test("goal_save gives the bot a follow-up task, which runs it only when a goal needs a slot", async () => {
    let clock = THURSDAY_EVENING - 2 * 3600_000;
    t = await startTestApp({ localToken: "local-goals", scheduler: { now: () => clock } });
    const bot = (await t.api("POST", "/api/bots", { name: "Coach" })).data;
    await t.api("PUT", `/api/bots/${bot.id}/draft`, botConfig({ name: "Coach" }));
    await t.api("POST", `/api/bots/${bot.id}/publish`, {});

    const tools = new NuoTools({ url: t.base, token: "local-goals", botId: bot.id });
    const saved = await tools.call("goal_save", { title: "Courir 3 fois", measure: "workouts", target: 3, types: ["running"] });
    // No iPhone in the test: said, and no status made up.
    expect(saved).toContain("Santé n'a pas répondu");
    expect(saved).toContain("À vérifier");

    const tasks = (await t.api("GET", `/api/schedules?botId=${bot.id}`)).data.filter((x: any) => x.createdBy === "gateway");
    expect(tasks).toHaveLength(1);
    expect(tasks[0]).toMatchObject({ title: "Goal follow-up", prompt: GOAL_FOLLOWUP_PROMPT, schedule: { expr: "0 18 * * *" }, notify: true });

    // 18:00: the gateway checks first; with nothing it can propose, the bot is not run.
    clock = THURSDAY_EVENING + 1000;
    t.app.scheduler.tick();
    await t.app.scheduler.idle();
    expect((await t.api("GET", `/api/schedules/${tasks[0].id}/runs`)).data).toEqual([]);
    expect(t.runtime.prompts).toEqual([]);
    // Its schedule moved on to tomorrow evening.
    const moved = (await t.api("GET", `/api/schedules?botId=${bot.id}`)).data.find((x: any) => x.id === tasks[0].id);
    expect(moved.nextRunAt).toBe("2026-12-18T17:00:00.000Z");

    // Archiving the last goal removes the task.
    const id = /id ([0-9a-f]{32})/.exec(saved)![1];
    await tools.call("goal_delete", { id });
    expect((await t.api("GET", `/api/schedules?botId=${bot.id}`)).data.filter((x: any) => x.createdBy === "gateway")).toEqual([]);
  });

  test("the bots get the tools, and a relay turn none of them", () => {
    const names = toolDefinitions().map((d) => d.name);
    for (const n of ["goals_list", "goal_save", "goal_check", "goal_block", "goal_delete"]) {
      expect(names).toContain(n);
      expect(NUO_TOOL_RULES[n]).toBe("refused");
    }
  });
});
