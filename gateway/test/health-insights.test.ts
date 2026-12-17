import { afterEach, describe, expect, test } from "bun:test";
import { addDays, analyze, baseline, type EventIn, type HeartDayIn, type InsightInput, type NightIn, type WorkoutIn } from "../src/health/insights";
import { HealthInsights } from "../src/health/service";
import { HEALTH_WATCH_PROMPT, healthWatchGate, healthWatchNudge, isHealthWatchTask } from "../src/scheduler/health-watch";
import { botConfig, startTestApp, type TestApp } from "./helpers";

const TODAY = "2026-12-17";
const DAYS = 60;

/** A small, repeatable wobble, so the days do not all read the same. */
const wobble = (i: number, size: number) => Math.round(Math.sin(i * 12.9898) * 43758.5453 % 1 * size);

interface Alex {
  heart: HeartDayIn[];
  nights: NightIn[];
  workouts: WorkoutIn[];
  events: EventIn[];
}

/**
 * Two months of Alex: resting heart rate around 52, HRV around 55, 7 h 20 of sleep from 23:10. Every fourth day a
 * run that ends at 20:45; the night after, Alex falls asleep past midnight, and the morning after, HRV drops by
 * 12 ms and the resting heart rate climbs by 3. Yesterday was such a day, and a busy one at the office.
 */
function alex(o: { lastMorning?: { restingBpm: number; hrvMs: number } } = {}): Alex {
  const out: Alex = { heart: [], nights: [], workouts: [], events: [] };
  const start = addDays(TODAY, -(DAYS - 1));
  for (let i = 0; i < DAYS; i++) {
    const day = addDays(start, i);
    const yesterday = addDays(day, -1);
    const lateRunBefore = (i - 1) % 4 === 0 || yesterday === addDays(TODAY, -1);
    let restingBpm = 52 + wobble(i, 1);
    let hrvMs = 55 + wobble(i + 100, 4);
    let asleep = 440 + wobble(i + 200, 15);
    let bed = `${yesterday}T23:${String(10 + wobble(i + 300, 8)).padStart(2, "0")}:00+01:00`;
    if (lateRunBefore) {
      restingBpm += 3;
      hrvMs -= 12;
      asleep -= 60;
      bed = `${day}T00:${String(20 + wobble(i + 400, 8)).padStart(2, "0")}:00+01:00`;
    }
    if (day === TODAY && o.lastMorning) ({ restingBpm, hrvMs } = o.lastMorning);
    out.heart.push({ day, restingBpm, hrvMs });
    out.nights.push({ day, asleepMinutes: asleep, fellAsleep: bed });
    if (i % 4 === 0 || day === addDays(TODAY, -1)) {
      out.workouts.push({ start: `${day}T19:30:00+01:00`, activity: "running", durationMinutes: 75, activeEnergyKcal: 820 });
    } else if (i % 4 === 2) {
      out.workouts.push({ start: `${day}T07:00:00+01:00`, activity: "strength", durationMinutes: 45, activeEnergyKcal: 300 });
    }
    // Office days: a stand-up and a few meetings; yesterday ran until 19:00 with a dinner after.
    out.events.push({ start: `${day}T08:30:00Z`, end: `${day}T09:00:00Z`, availability: "busy" });
    if (day === addDays(TODAY, -1)) {
      out.events.push({ start: `${day}T09:00:00Z`, end: `${day}T17:00:00Z`, availability: "busy" });
      out.events.push({ start: `${day}T19:30:00Z`, end: `${day}T21:30:00Z`, availability: "busy" });
    }
    out.events.push({ start: `${day}T00:00:00Z`, end: `${addDays(day, 1)}T00:00:00Z`, allDay: true });
  }
  return out;
}

const input = (data: Alex, over: Partial<InsightInput> = {}): InsightInput => ({ ...data, today: TODAY, timeZone: "Europe/Paris", ...over });

describe("health insights: the user's own usual", () => {
  test("the usual is the median and one fever does not move it", () => {
    const spec = { unit: "bpm", worse: "high" as const, minSpread: 1.5, minDifference: 1 };
    const base = baseline([51, 52, 52, 53, 52, 51, 53, 52, 52, 74], spec)!;
    expect(base.usual).toBe(52);
    expect(base.spread).toBe(1.5);
    expect(baseline([52, 53, 51], spec)).toBeUndefined();
  });

  test("a low HRV after a late run is named, with what came before and how often it happened", () => {
    const r = analyze(input(alex({ lastMorning: { restingBpm: 57, hrvMs: 41 } })));
    const hrv = r.metrics.hrv as any;
    expect(hrv.usual).toBe(54);
    expect(hrv.latest).toMatchObject({ day: TODAY, value: 41, change: "-13 ms (-24 %)", status: "worse" });
    expect(r.metrics.restingHeartRate as any).toMatchObject({ usual: 52, latest: { value: 57, change: "+5 bpm", status: "worse" } });
    expect((r.metrics.bedtime as any).usual).toMatch(/^23:/);

    const notable = r.notable as any[];
    expect(notable.map((n) => n.metric).sort()).toEqual(["hrv", "restingHeartRate", "sleep"]);
    const low = notable.find((n) => n.metric === "hrv");
    expect(low).toMatchObject({ kind: "today", value: 41, usual: 54 });
    const before = low.dayBefore.map((f: any) => f.factor);
    expect(before).toEqual(expect.arrayContaining(["lateWorkout", "hardWorkout", "lateBedtime", "busyDay", "lateEvent"]));
    expect(low.dayBefore.find((f: any) => f.factor === "lateWorkout").seenBefore).toMatch(/^-1\d ms \(-2\d %\) on 1\d such mornings$/);

    expect(r.dayBefore).toMatchObject({
      day: "2026-12-16",
      workouts: [{ activity: "running", start: "19:30", end: "20:45", minutes: 75, energyKcal: 820, hard: true }],
      calendar: { busy: "10 h 30", events: 3, lastEventEnded: "22:30" },
    });
    expect((r.dayBefore as any).night.fellAsleep).toMatch(/^00:/);
    expect((r.dayBefore as any).night.asleep).toMatch(/^6 h/);
    expect(r.calendar).toBe("read");
  });

  test("patterns rest on enough mornings, and the experiments follow the strongest ones", () => {
    const r = analyze(input(alex({ lastMorning: { restingBpm: 57, hrvMs: 41 } })));
    const late = r.patterns.find((p) => p.factor === "lateWorkout" && p.metric === "hrv")!;
    expect(late).toMatchObject({ with: { average: 43, mornings: 16 }, without: { average: 55, mornings: 43 }, });
    expect(late.difference).toMatch(/^-12 ms \(-2\d %\)$/);
    expect(late.strength).toBe("clear");
    expect(r.patterns.length).toBeLessThanOrEqual(6);
    // Nothing comes before a worse morning on office days alone: the stand-up is no pattern.
    expect(r.patterns.some((p) => p.factor === "busyDay")).toBe(false);

    expect(r.experiments.length).toBeGreaterThan(0);
    expect(r.experiments.length).toBeLessThanOrEqual(3);
    for (const e of r.experiments) expect(e.basis).toContain("in your data");
    const lateRun = r.experiments.find((e) => e.factor === "lateWorkout")!;
    expect(lateRun).toMatchObject({ idea: "Finish every session before 19:00 for two weeks.", days: 14 });
    expect(lateRun.watch).toContain("hrv");
    const bed = r.experiments.find((e) => e.factor === "lateBedtime");
    if (bed) expect(bed.idea).toContain("Be asleep by 23:");
  });

  test("an ordinary morning is not notable", () => {
    const r = analyze(input(alex(), { today: "2026-12-16" }));
    expect(r.notable).toEqual([]);
    expect((r.metrics.hrv as any).latest.status).toBe("normal");
  });

  test("three worse mornings in a row count even when none stands out alone", () => {
    const data = alex();
    for (const [i, day] of ["2026-12-15", "2026-12-16", "2026-12-17"].entries()) {
      const h = data.heart.find((x) => x.day === day)!;
      h.hrvMs = 48 + (i % 2);
      h.restingBpm = 52;
    }
    const r = analyze(input(data));
    const hrv = (r.notable as any[]).find((n) => n.metric === "hrv");
    expect(hrv).toMatchObject({ kind: "streak", daysInARow: 3 });
  });

  test("without a calendar the busy-day factors are left out, not counted as quiet days", () => {
    const r = analyze(input(alex(), { events: undefined }));
    expect(r.calendar).toBe("not available");
    expect(r.patterns.some((p) => p.factor === "busyDay" || p.factor === "lateEvent")).toBe(false);
    expect((r.dayBefore as any).calendar).toBeUndefined();
  });

  test("with too little history there is no usual, and nothing is called notable", () => {
    const data = alex();
    const recent = (d: { day: string }) => d.day >= addDays(TODAY, -6);
    const r = analyze(input({ ...data, heart: data.heart.filter(recent), nights: data.nights.filter(recent) }));
    expect(r.notable).toEqual([]);
    expect((r.metrics.hrv as any).note).toContain("not enough days");
  });

  test("an experiment is read against the four weeks before it", () => {
    const data = alex();
    // From 10 December Alex runs in the morning: no more drops after the late runs.
    for (const h of data.heart) if (h.day >= "2026-12-10" && h.day < TODAY) h.hrvMs = 60;
    const r = analyze(input(data, { since: "2026-12-10" }));
    expect(r.since).toMatchObject({ from: "2026-12-10", days: 8, hrv: { days: 8, before: 54, verdict: "better" } });
    expect(analyze(input(data, { since: TODAY })).since).toMatchObject({ hrv: { days: 1, verdict: "too early" } });
  });

  test("a short nap is no night", () => {
    const data = alex();
    data.nights.push({ day: "2026-12-18", asleepMinutes: 400 });
    data.nights.find((n) => n.day === TODAY)!.asleepMinutes = 35;
    const r = analyze(input(data));
    expect((r.metrics.sleep as any).latest.day).toBe("2026-12-16");
  });
});

describe("health insights: reading the iPhone", () => {
  function phone(data: Alex) {
    const calls: { tool: string; args: Record<string, unknown> }[] = [];
    return {
      calls,
      candidates: (tool: string) => (tool === "health_heart" ? [{}] : []) as any,
      call: async (tool: string, args: Record<string, unknown>) => {
        calls.push({ tool, args });
        const inRange = (day: string) => day >= String(args.start) && day <= String(args.end);
        if (tool === "health_heart") return { heart: data.heart.filter((d) => inRange(d.day)) };
        if (tool === "health_sleep") return { nights: data.nights.filter((n) => inRange(n.day)) };
        if (tool === "health_workouts") return { workouts: data.workouts.filter((w) => inRange(w.start.slice(0, 10))) };
        throw new Error(`unexpected ${tool}`);
      },
    };
  }
  const morning = Date.parse("2026-12-17T07:30:00Z");

  test("reads the heart, the sessions and the nights in month-long parts, then serves the same read again", async () => {
    const data = alex();
    const device = phone(data);
    const events = data.events.map((e) => ({ kind: "event", id: e.start, title: "Point équipe", allDay: !!e.allDay, ...e }));
    let asked: { from: string; to: string } | undefined;
    const insights = new HealthInsights({ device, calendar: () => ({ events: (o: any) => ((asked = o), events) as any }), now: () => morning });
    const r = await insights.read();
    expect(device.calls.find((c) => c.tool === "health_heart")!.args).toEqual({ start: "2026-10-19", end: TODAY });
    expect(device.calls.find((c) => c.tool === "health_workouts")!.args).toEqual({ start: "2026-10-19", end: TODAY, max: 200 });
    expect(device.calls.filter((c) => c.tool === "health_sleep").map((c) => c.args)).toEqual([
      { start: "2026-10-19", end: "2026-11-18" },
      { start: "2026-11-19", end: "2026-12-17" },
    ]);
    expect(asked).toMatchObject({ from: "2026-10-18T22:00:00.000Z", to: "2026-12-17T23:00:00.000Z" });
    expect(r.calendar).toBe("read");
    expect(HealthInsights.hasLastNight(r)).toBe(true);
    expect(JSON.stringify(r)).not.toContain("Point équipe");

    await insights.read();
    expect(device.calls).toHaveLength(4);
  });

  test("an experiment that started long ago brings its four weeks before into the read", async () => {
    const device = phone(alex());
    const insights = new HealthInsights({ device, now: () => morning });
    await insights.read({ days: 35, since: "2026-11-01" });
    expect(device.calls.find((c) => c.tool === "health_heart")!.args.start).toBe("2026-10-04");
    await expect(insights.read({ since: "17/12" })).rejects.toThrow("since must be a day");
    await expect(insights.read({ since: "2026-12-24" })).rejects.toThrow("since must not be after today");
  });
});

describe("health trends every morning", () => {
  let t: TestApp;
  const LOCAL = "local-health-test-token";
  let clock = Date.parse("2026-12-17T05:00:00Z");

  afterEach(async () => {
    await t?.app.scheduler.idle();
    await t?.close();
  });

  async function setup() {
    clock = Date.parse("2026-12-17T05:00:00Z"); // 6:00 in Paris
    t = await startTestApp({ localToken: LOCAL, scheduler: { now: () => clock } });
    await t.api("POST", "/api/devices", { apnsToken: "ab".repeat(32), environment: "development" });
  }

  async function publish(botId: string, over: Record<string, unknown>) {
    expect((await t.api("PUT", `/api/bots/${botId}/draft`, botConfig({ name: "Coach", emoji: "💪", ...over }))).status).toBe(200);
    expect((await t.api("POST", `/api/bots/${botId}/publish`, {})).status).toBe(200);
  }

  const watchTasks = async (botId: string) => (await t.api("GET", `/api/schedules?botId=${botId}`)).data.filter((x: any) => isHealthWatchTask(t.app.store, x));

  async function advance(to: string) {
    clock = Date.parse(to);
    t.app.scheduler.tick();
    await t.app.scheduler.idle();
  }

  /** What the iPhone answers this morning: locked, last night not synced yet, or the figures. */
  function iphone() {
    const state = { reads: 0, locked: false, lastNight: true, notable: [] as unknown[] };
    const insights = {
      available: () => true,
      read: async () => {
        state.reads++;
        if (state.locked) throw new Error("Santé est verrouillé sur iPhone d'Alex");
        return { today: "2026-12-17", metrics: { sleep: { latest: { day: state.lastNight ? "2026-12-17" : "2026-12-16" } } }, notable: state.notable } as any;
      },
    };
    return { state, insights };
  }

  test("publishing turns it on: one task every half hour of the morning, kept across publishes and removed with the setting", async () => {
    await setup();
    const bot = (await t.api("POST", "/api/bots", { name: "Coach" })).data;
    await publish(bot.id, { healthWatch: true, proactive: true });
    const [task, ...more] = await watchTasks(bot.id);
    expect(more).toEqual([]);
    expect(task).toMatchObject({
      title: "Health trends",
      prompt: HEALTH_WATCH_PROMPT,
      schedule: { kind: "cron", expr: "0,30 7-11 * * *", timezone: "Europe/Paris" },
      conversation: "dedicated",
      notify: true,
      createdBy: "gateway",
      nextRunAt: "2026-12-17T06:00:00.000Z",
    });
    // The proposals task of the same bot lives beside it: neither sync removes the other.
    await publish(bot.id, { healthWatch: true, proactive: true, instructions: "Tu suis mes séances." });
    const all = (await t.api("GET", `/api/schedules?botId=${bot.id}`)).data;
    expect(all.map((x: any) => x.title).sort()).toEqual(["Health trends", "Today's proposals"]);
    await t.app.scheduler.stop();
    t.app.scheduler.start();
    expect((await watchTasks(bot.id)).map((x: any) => x.id)).toEqual([task.id]);

    await publish(bot.id, { proactive: true });
    expect(await watchTasks(bot.id)).toEqual([]);
    expect((await t.api("GET", `/api/schedules?botId=${bot.id}`)).data).toHaveLength(1);
  });

  test("healthWatch must be a boolean, and a bot without tools cannot have it", async () => {
    await setup();
    const bot = (await t.api("POST", "/api/bots", { name: "Coach" })).data;
    const bad = await t.api("PUT", `/api/bots/${bot.id}/draft`, botConfig({ name: "Coach", healthWatch: "oui" }));
    expect(bad.data.error).toContain("healthWatch must be a boolean");
    expect((await t.api("PUT", `/api/bots/${bot.id}/draft`, botConfig({ name: "Coach", healthWatch: true }))).status).toBe(200);
    const toolless = await t.api("PUT", `/api/bots/${bot.id}/no-tools`, { noTools: true });
    expect(toolless.status).toBe(400);
    expect(toolless.data.error).toContain("a bot without tools cannot read the health trends");
  });

  test("a locked iPhone and a night not synced yet are tried again; a quiet morning leaves no trace; a notable one wakes the bot once", async () => {
    await setup();
    const bot = (await t.api("POST", "/api/bots", { name: "Coach" })).data;
    await publish(bot.id, { healthWatch: true });
    const [task] = await watchTasks(bot.id);
    const { state, insights } = iphone();
    t.app.scheduler.gate = healthWatchGate(t.app.store, insights, () => clock);
    await t.api("PATCH", `/api/schedules/${task.id}`, { prompt: "repeat: Ta VFC est à 43 ms ce matin, contre 55 d'habitude : peut-être la course finie à 20 h 45." });
    const runs = async () => (await t.api("GET", `/api/schedules/${task.id}/runs`)).data;

    state.locked = true;
    await advance("2026-12-17T06:00:05Z");
    expect(state.reads).toBe(1);
    expect(await runs()).toEqual([]);
    expect((await watchTasks(bot.id))[0].nextRunAt).toBe("2026-12-17T06:30:00.000Z");

    state.locked = false;
    state.lastNight = false;
    state.notable = [{ metric: "hrv" }];
    await advance("2026-12-17T06:30:05Z");
    expect(state.reads).toBe(2);
    expect(await runs()).toEqual([]);

    state.lastNight = true;
    await advance("2026-12-17T07:00:05Z");
    const [run, ...others] = await runs();
    expect(others).toEqual([]);
    expect(run.status).toBe("ok");
    expect(t.pusher.sent.map((s) => s.payload.title)).toEqual(["💪 Health trends"]);

    // Done for the day: the next half hours do not read the iPhone again.
    await advance("2026-12-17T07:30:05Z");
    expect(state.reads).toBe(3);
    expect(await runs()).toHaveLength(1);

    // The next morning is quiet: read once, no run, no push.
    state.notable = [];
    await advance("2026-12-18T06:00:05Z");
    await advance("2026-12-18T06:30:05Z");
    expect(state.reads).toBe(4);
    expect(await runs()).toHaveLength(1);
    expect(t.pusher.sent).toHaveLength(1);
  });

  test("the last try of the morning goes ahead without last night", async () => {
    await setup();
    const bot = (await t.api("POST", "/api/bots", { name: "Coach" })).data;
    await publish(bot.id, { healthWatch: true });
    const [task] = await watchTasks(bot.id);
    const { state, insights } = iphone();
    t.app.scheduler.gate = healthWatchGate(t.app.store, insights, () => clock);
    await t.api("PATCH", `/api/schedules/${task.id}`, { prompt: "repeat: Ta fréquence cardiaque au repos est à 58, contre 52 d'habitude." });
    state.lastNight = false;
    state.notable = [{ metric: "restingHeartRate" }];
    await advance("2026-12-17T10:30:05Z");
    expect((await t.api("GET", `/api/schedules/${task.id}/runs`)).data).toHaveLength(1);
  });

  test("opening Nuo on the iPhone in the morning runs the check at once, at most every 20 minutes", async () => {
    await setup();
    const bot = (await t.api("POST", "/api/bots", { name: "Coach" })).data;
    await publish(bot.id, { healthWatch: true });
    const { state, insights } = iphone();
    t.app.scheduler.gate = healthWatchGate(t.app.store, insights, () => clock);
    const nudge = healthWatchNudge(t.app.store, (id) => t.app.scheduler.checkNow(id), () => clock);

    clock = Date.parse("2026-12-17T04:30:00Z"); // 5:30 in Paris: too early
    nudge();
    await t.app.scheduler.idle();
    expect(state.reads).toBe(0);

    state.locked = true;
    clock = Date.parse("2026-12-17T05:40:00Z");
    nudge();
    await t.app.scheduler.idle();
    expect(state.reads).toBe(1);
    clock += 5 * 60_000;
    nudge();
    await t.app.scheduler.idle();
    expect(state.reads).toBe(1);

    state.locked = false;
    clock += 20 * 60_000;
    nudge();
    await t.app.scheduler.idle();
    expect(state.reads).toBe(2);
    clock += 30 * 60_000;
    nudge();
    await t.app.scheduler.idle();
    expect(state.reads).toBe(2);
  });

  test("the bot's tool reaches the iPhone through the gateway, and says so when no iPhone allows Santé", async () => {
    await setup();
    const r = await t.api("POST", "/api/device/health/insights", {}, LOCAL);
    expect(r.status).toBe(503);
    expect(r.data.error).toContain("Settings › Bot access");
  });
});
