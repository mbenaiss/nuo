import { afterEach, describe, expect, test } from "bun:test";
import { BRIEFING_PROMPT, isBriefingTask, withToday } from "../src/scheduler/briefing";
import { botConfig, startTestApp, type TestApp } from "./helpers";

let t: TestApp;
let clock = Date.parse("2026-10-17T10:00:00Z"); // Saturday, 12:00 in Paris

afterEach(async () => {
  await t?.app.scheduler.idle();
  await t?.close();
});

async function setup() {
  clock = Date.parse("2026-10-17T10:00:00Z");
  t = await startTestApp({ scheduler: { now: () => clock } });
}

async function publish(botId: string, over: Record<string, unknown>) {
  expect((await t.api("PUT", `/api/bots/${botId}/draft`, botConfig({ name: "Assistant", emoji: "☀️", ...over }))).status).toBe(200);
  expect((await t.api("POST", `/api/bots/${botId}/publish`, {})).status).toBe(200);
}

async function makeBot(over: Record<string, unknown>) {
  const bot = (await t.api("POST", "/api/bots", { name: "Assistant" })).data;
  await publish(bot.id, over);
  return bot;
}

const gatewayTasks = async (botId: string) => (await t.api("GET", `/api/schedules?botId=${botId}`)).data.filter((x: any) => x.createdBy === "gateway");
const briefs = async (botId: string) => (await gatewayTasks(botId)).filter((x: any) => isBriefingTask(t.app.store, x));

async function advance(to: string) {
  clock = Date.parse(to);
  t.app.scheduler.tick();
  await t.app.scheduler.idle();
}

describe("morning brief", () => {
  test("publishing turns it on: one daily 7:30 Paris task, never duplicated, kept as the user tuned it", async () => {
    await setup();
    const bot = await makeBot({ briefing: true });
    expect((await t.api("GET", `/api/bots/${bot.id}`)).data.published.config.briefing).toBe(true);
    const [task, ...more] = await gatewayTasks(bot.id);
    expect(more).toEqual([]);
    expect(task).toMatchObject({
      title: "Morning brief",
      prompt: BRIEFING_PROMPT,
      schedule: { kind: "cron", expr: "30 7 * * *", timezone: "Europe/Paris" },
      conversation: "dedicated",
      notify: true,
      enabled: true,
      createdBy: "gateway",
      nextRunAt: "2026-10-18T05:30:00.000Z",
    });

    await t.api("PATCH", `/api/schedules/${task.id}`, { schedule: { kind: "cron", expr: "0 7 * * 1-5" } });
    await publish(bot.id, { briefing: true, instructions: "Tu m'aides au quotidien." });
    await t.app.scheduler.stop();
    t.app.scheduler.start();
    expect((await briefs(bot.id)).map((x: any) => [x.id, x.schedule.expr])).toEqual([[task.id, "0 7 * * 1-5"]]);
  });

  test("it lives beside the proposals and the memory review, and each setting removes only its own task", async () => {
    await setup();
    const bot = await makeBot({ briefing: true, proactive: true });
    const titles = async () => (await gatewayTasks(bot.id)).map((x: any) => x.title).sort();
    expect(await titles()).toEqual(["Morning brief", "Today's proposals"]);

    // Publishing again does not take the brief for a second proposals task, nor the reverse.
    await publish(bot.id, { briefing: true, proactive: true, description: "Au quotidien" });
    expect(await titles()).toEqual(["Morning brief", "Today's proposals"]);

    await publish(bot.id, { briefing: false, proactive: true });
    expect(await titles()).toEqual(["Today's proposals"]);
    await publish(bot.id, { briefing: true, proactive: false });
    expect(await titles()).toEqual(["Morning brief"]);
    await t.api("POST", `/api/bots/${bot.id}/rollback`, { version: 1 });
    expect(await titles()).toEqual(["Morning brief", "Today's proposals"]);

    expect((await t.api("DELETE", `/api/bots/${bot.id}`)).status).toBe(204);
    expect((await t.api("GET", "/api/schedules")).data).toEqual([]);
  });

  test("a draft does not create it, and a publish that bypassed the bot service is caught up at start", async () => {
    await setup();
    const drafted = (await t.api("POST", "/api/bots", { name: "Jardin" })).data;
    await t.api("PUT", `/api/bots/${drafted.id}/draft`, botConfig({ name: "Jardin", briefing: true }));
    expect(await briefs(drafted.id)).toEqual([]);

    const bot = await makeBot({});
    expect((await t.api("GET", `/api/bots/${bot.id}`)).data.published.config.briefing).toBeUndefined();
    t.app.store.publish(bot.id, { ...(botConfig({ name: "Assistant" }) as any), briefing: true }, "Import", true);
    expect(await briefs(bot.id)).toEqual([]);
    await t.app.scheduler.stop();
    t.app.scheduler.start();
    expect(await briefs(bot.id)).toHaveLength(1);
  });

  test("briefing must be a boolean", async () => {
    await setup();
    const bot = (await t.api("POST", "/api/bots", { name: "Assistant" })).data;
    const bad = await t.api("PUT", `/api/bots/${bot.id}/draft`, botConfig({ name: "Assistant", briefing: "oui" }));
    expect(bad.status).toBe(400);
    expect(bad.data.error).toContain("briefing must be a boolean");
  });

  test("each run starts with the day in Paris, so Mondays add the week", async () => {
    expect(withToday("Morning brief: …", Date.parse("2026-10-19T05:30:00Z"))).toBe("[Today is Monday, 19 October 2026.]\nMorning brief: …");
    // 23:30 UTC on Sunday is already Monday in Paris.
    expect(withToday("x", Date.parse("2026-10-18T22:30:00Z"))).toStartWith("[Today is Monday, 19 October 2026.]");

    await setup();
    const bot = await makeBot({ briefing: true });
    const [task] = await briefs(bot.id);
    t.runtime.script = async (_text, on) => {
      on({ type: "text", text: "Journée calme." });
      return "end_turn";
    };
    await advance("2026-10-18T05:30:05Z");
    expect(t.runtime.prompts.at(-1)?.text).toBe(`[Today is Sunday, 18 October 2026.]\n${BRIEFING_PROMPT}`);
    const [run] = (await t.api("GET", `/api/schedules/${task.id}/runs`)).data;
    expect(run.status).toBe("ok");
  });

  test("a brief is pushed with its first line; NOTHING is silent and reads as « Nothing new »", async () => {
    await setup();
    await t.api("POST", "/api/devices", { apnsToken: "ab".repeat(32), environment: "development" });
    const bot = await makeBot({ briefing: true });
    const [task] = await briefs(bot.id);
    let answer = "NOTHING";
    t.runtime.script = async (text, on) => {
      if (!text.includes("Morning brief:")) return undefined;
      on({ type: "text", text: answer });
      return "end_turn";
    };

    await advance("2026-10-18T05:30:05Z");
    const [quiet] = (await t.api("GET", `/api/schedules/${task.id}/runs`)).data;
    expect(quiet).toMatchObject({ status: "ok", preview: "Nothing new" });
    expect(t.pusher.sent).toEqual([]);
    expect((await t.api("GET", `/api/conversations/${quiet.conversationId}/messages`)).data).toEqual([]);

    answer = "Nuit courte (6 h 05) avant une matinée chargée : réunion à 9 h, 25 min de trajet.\nPluie à partir de 17 h.";
    await advance("2026-10-19T05:30:05Z");
    expect(t.pusher.sent.map((s) => s.payload)).toEqual([
      expect.objectContaining({ title: "☀️ Morning brief", body: expect.stringMatching(/^Nuit courte \(6 h 05\)/), taskId: task.id }),
    ]);
    const msgs = (await t.api("GET", `/api/conversations/${quiet.conversationId}/messages`)).data;
    expect(msgs.at(-1)).toMatchObject({ role: "assistant", text: answer });
  });
});
