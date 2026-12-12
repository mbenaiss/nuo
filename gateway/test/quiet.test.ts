import { afterEach, describe, expect, test } from "bun:test";
import { DEFAULT_QUIET, isQuietAt, mergeQuiet, QuietHours, type QuietSettings } from "../src/push/quiet";
import { botConfig, startTestApp, type TestApp } from "./helpers";

const LOCAL = "local-secret";
const NIGHT: QuietSettings = { enabled: true, start: "22:00", end: "07:30", timezone: "Europe/Paris" };
const EVENING = "2026-10-17T21:40:05Z"; // 23:40 in Paris (UTC+2)
const MORNING = "2026-10-18T05:31:00Z"; // 07:31 in Paris

let t: TestApp;
let clock = Date.parse(EVENING);

afterEach(async () => {
  await t?.app.scheduler.idle();
  await t?.close();
});

async function setup() {
  clock = Date.parse("2026-10-17T21:30:00Z");
  t = await startTestApp({ localToken: LOCAL, scheduler: { now: () => clock } });
  await t.api("POST", "/api/devices", { apnsToken: "ab".repeat(32), environment: "production" });
  t.pusher.sent = [];
}

const owner = () => t.app.profiles.owner;
const iphone = () => t.app.store.devices()[0]!;
const at = (iso: string) => {
  clock = Date.parse(iso);
};

describe("quiet hours window", () => {
  test("a window across midnight covers the evening and the early morning", () => {
    const at = (iso: string) => isQuietAt(NIGHT, Date.parse(iso));
    expect(at("2026-10-17T19:59:00Z")).toBe(false); // 21:59 Paris
    expect(at("2026-10-17T20:00:00Z")).toBe(true);
    expect(at("2026-10-18T00:30:00Z")).toBe(true);
    expect(at("2026-10-18T05:29:00Z")).toBe(true);
    expect(at("2026-10-18T05:30:00Z")).toBe(false); // 07:30 Paris
  });

  test("a window inside one day, and the time zone of the profile, not the gateway's", () => {
    const nap = { ...NIGHT, start: "13:00", end: "14:30" };
    expect(isQuietAt(nap, Date.parse("2026-10-17T11:00:00Z"))).toBe(true);
    expect(isQuietAt(nap, Date.parse("2026-10-17T12:30:00Z"))).toBe(false);
    expect(isQuietAt({ ...NIGHT, timezone: "America/Montreal" }, Date.parse("2026-10-17T21:40:00Z"))).toBe(false); // 17:40 there
  });

  test("off means never quiet, and the winter offset is honoured", () => {
    expect(isQuietAt({ ...NIGHT, enabled: false }, Date.parse(EVENING))).toBe(false);
    expect(isQuietAt(NIGHT, Date.parse("2026-12-05T21:10:00Z"))).toBe(true); // 22:10 Paris (UTC+1)
    expect(isQuietAt(NIGHT, Date.parse("2026-12-05T20:50:00Z"))).toBe(false);
  });

  test("a patch is validated", () => {
    expect(mergeQuiet(DEFAULT_QUIET, { enabled: true, start: "23:00" })).toEqual({ ...DEFAULT_QUIET, enabled: true, start: "23:00" });
    expect(() => mergeQuiet(DEFAULT_QUIET, { start: "25:00" })).toThrow("HH:mm");
    expect(() => mergeQuiet(DEFAULT_QUIET, { timezone: "Mars/Olympus" })).toThrow("time zone");
    expect(() => mergeQuiet(DEFAULT_QUIET, { enabled: "oui" })).toThrow("boolean");
    expect(() => mergeQuiet(DEFAULT_QUIET, { start: "07:30" })).toThrow("differ");
  });
});

describe("quiet hours setting", () => {
  test("off by default, saved through the API", async () => {
    await setup();
    expect((await t.api("GET", "/api/quiet-hours")).data).toEqual({ ...DEFAULT_QUIET, held: 0 });
    const saved = await t.api("PUT", "/api/quiet-hours", { enabled: true, timezone: "Europe/Paris" });
    expect(saved.data).toEqual({ ...NIGHT, held: 0 });
    expect((await t.api("GET", "/api/quiet-hours")).data).toEqual({ ...NIGHT, held: 0 });
    expect((await t.api("PUT", "/api/quiet-hours", { start: "99:99" })).status).toBe(400);
  });
});

describe("held pushes", () => {
  async function nightlyTask() {
    const bot = (await t.api("POST", "/api/bots", { name: "Cobot" })).data;
    await t.api("PUT", `/api/bots/${bot.id}/draft`, botConfig({ name: "Cobot", emoji: "🤖" }));
    await t.api("POST", `/api/bots/${bot.id}/publish`, {});
    const task = (await t.api("POST", "/api/schedules", { botId: bot.id, title: "Relevé des factures EDF", prompt: "repeat: Facture EDF d'octobre : 84,20 €.", schedule: { kind: "cron", expr: "40 23 * * *", timezone: "Europe/Paris" } })).data;
    return { bot, task };
  }

  test("background pushes wait for the end of the night and come as one digest per device", async () => {
    await setup();
    await t.api("PUT", "/api/quiet-hours", { enabled: true });
    const { bot, task } = await nightlyTask();
    at(EVENING);
    t.app.scheduler.tick();
    await t.app.scheduler.idle();
    const dev = iphone();
    const conv = { kind: "conversation", id: "conv-julie", botId: bot.id } as const;
    await owner().pusher.send(dev, { title: "📬 julie.martin@lumen.example", body: "Devis de la cuisine", defer: "mail", destination: conv });
    await owner().pusher.send(dev, { title: "🤖 cobot attend", body: "Supprimer 12 brouillons ?", defer: "approval", destination: { kind: "conversation", id: "conv-clean", botId: bot.id } });
    await owner().pusher.send(dev, { title: "📦 Colis", body: "Livré", defer: "parcel", destination: { kind: "link", url: "nuo://data/colis/1" } });

    expect(t.pusher.sent).toEqual([]);
    expect((await t.api("GET", "/api/quiet-hours")).data.held).toBe(4);
    // The run itself stays in the app.
    expect(t.app.store.taskRuns(task.id)).toHaveLength(1);

    at("2026-10-18T05:00:00Z");
    await owner().quiet.release();
    expect(t.pusher.sent).toEqual([]);

    at(MORNING);
    await owner().quiet.release();
    await owner().quiet.release();
    expect(t.pusher.sent).toHaveLength(1);
    expect(t.pusher.sent[0]!.device.id).toBe(dev.id);
    expect(t.pusher.sent[0]!.payload).toEqual({
      title: "🌙 While you slept",
      body: "1 approval waiting, 1 email, 1 task, 1 parcel update",
      destination: { kind: "conversation", id: "conv-clean", botId: bot.id },
    });
    expect((await t.api("GET", "/api/quiet-hours")).data.held).toBe(0);
  });

  test("several items without an approval open the home screen, in the user's language", async () => {
    await setup();
    t.app.store.setDeviceLanguages(iphone().id, ["fr-FR"]);
    await t.api("PUT", "/api/quiet-hours", { enabled: true });
    at(EVENING);
    for (const body of ["Relevé EDF", "Relevé eau", "Relevé gaz"]) await owner().pusher.send(iphone(), { title: "Cobot", body, defer: "task", destination: { kind: "bot", id: "cobot" } });
    await owner().pusher.send(iphone(), { title: "Julie", body: "Devis", defer: "mail", destination: { kind: "bot", id: "cobot" } });
    at(MORNING);
    await owner().quiet.release();
    expect(t.pusher.sent.map((s) => s.payload)).toEqual([{ title: "🌙 Pendant ton sommeil", body: "1 email, 3 tâches", destination: { kind: "home" } }]);
  });

  test("security alerts, live replies, Live Activities and silent pushes are never held", async () => {
    await setup();
    await t.api("PUT", "/api/quiet-hours", { enabled: true });
    at(EVENING);
    owner().alert("Nouvel appareil", "Un MacBook Air a été appairé.");
    await owner().pusher.send(iphone(), { title: "🤖 Cobot", body: "Voici le devis.", conversationId: "conv-julie", messageId: "m1", destination: { kind: "conversation", id: "conv-julie", botId: "cobot" } });
    await owner().pusher.sendLiveActivity({ pushToken: "aa", environment: "production" }, { event: "update", contentState: {} });
    await owner().pusher.sendBackground(iphone(), { deviceRequest: "r1" });
    await owner().pusher.send(iphone(), { title: "Alerte", body: "Sécurité", category: "nuo.security", defer: "other", destination: { kind: "settings" } });
    await Bun.sleep(10);
    expect(t.pusher.sent.map((s) => s.payload.title)).toEqual(["Nouvel appareil", "🤖 Cobot", "Alerte"]);
    expect(t.pusher.live).toHaveLength(1);
    expect(t.pusher.background).toHaveLength(1);
    expect((await t.api("GET", "/api/quiet-hours")).data.held).toBe(0);
  });

  test("with the setting off, deferrable pushes go out at once and without the hint", async () => {
    await setup();
    await owner().pusher.send(iphone(), { title: "Julie", body: "Devis", defer: "mail", destination: { kind: "bot", id: "cobot" } });
    expect(t.pusher.sent.map((s) => s.payload)).toEqual([{ title: "Julie", body: "Devis", destination: { kind: "bot", id: "cobot" }, alertId: expect.any(String) }]);
  });

  test("a bot push through /api/notify is held at night", async () => {
    await setup();
    await t.api("PUT", "/api/quiet-hours", { enabled: true });
    at(EVENING);
    expect((await t.api("POST", "/api/notify", { title: "Prix en baisse", body: "Le Sony WH-1000XM6 passe sous 300 €." }, LOCAL)).status).toBe(204);
    expect(t.pusher.sent).toEqual([]);
    at(MORNING);
    await owner().quiet.release();
    expect(t.pusher.sent.map((s) => s.payload.body)).toEqual(["1 other notification"]);
  });

  test("switching the setting off releases what was held right away", async () => {
    await setup();
    await t.api("PUT", "/api/quiet-hours", { enabled: true });
    at(EVENING);
    await owner().pusher.send(iphone(), { title: "Julie", body: "Devis", defer: "mail", destination: { kind: "bot", id: "cobot" } });
    await t.api("PUT", "/api/quiet-hours", { enabled: false });
    expect(t.pusher.sent.map((s) => s.payload.body)).toEqual(["1 email"]);
  });

  test("what was held survives a restart of the gateway", async () => {
    await setup();
    await t.api("PUT", "/api/quiet-hours", { enabled: true });
    at(EVENING);
    await owner().pusher.send(iphone(), { title: "Julie", body: "Devis", defer: "mail", destination: { kind: "bot", id: "cobot" } });
    const afterRestart = new QuietHours(t.app.store, t.pusher, () => clock);
    expect(afterRestart.heldCount()).toBe(1);
    at(MORNING);
    await afterRestart.release();
    expect(t.pusher.sent.map((s) => s.payload.body)).toEqual(["1 email"]);
    expect(afterRestart.heldCount()).toBe(0);
  });
});
