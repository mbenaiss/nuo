import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { INJECTED_MEMORY_BYTES, INJECTED_SUMMARY_CHARS, MAX_TOPIC_BYTES, MAX_TOPICS, memoryExcerpt, MemoryStore } from "../src/bots/memory";
import { memorySection } from "../src/bots/instructions";
import { NuoTools, toolDefinitions } from "../src/mcp/nuo-server";
import { MEMORY_REVIEW_PROMPT, isMemoryReviewTask } from "../src/scheduler/memory-review";
import { newId } from "../src/store/store";
import type { ScheduledTask } from "../src/protocol";
import { botConfig, startTestApp, type TestApp } from "./helpers";

const LOCAL = "local-secret";
let t: TestApp;
let clock = Date.parse("2026-10-17T10:00:00Z"); // Saturday, 12:00 in Paris

afterEach(async () => {
  await t?.app.scheduler.idle();
  await t?.close();
});

async function setup() {
  clock = Date.parse("2026-10-17T10:00:00Z");
  t = await startTestApp({ localToken: LOCAL, scheduler: { now: () => clock } });
}

async function makeBot(over: Record<string, unknown> = {}) {
  const bot = (await t.api("POST", "/api/bots", { name: "Assistant perso" })).data;
  expect((await t.api("PUT", `/api/bots/${bot.id}/draft`, botConfig({ name: "Assistant perso", ...over }))).status).toBe(200);
  expect((await t.api("POST", `/api/bots/${bot.id}/publish`, {})).status).toBe(200);
  return bot;
}

const topic = (bot: { id: string }, name: string) => `/api/bots/${bot.id}/memory/topics/${name}`;
const reviews = async (botId: string) => (await t.api("GET", `/api/schedules?botId=${botId}`)).data.filter((task: ScheduledTask) => isMemoryReviewTask(t.app.store, task));

test("a fact kept after midnight carries the Paris day", async () => {
  await setup();
  const memory = new MemoryStore(join(t.profileHome, "memory"));
  expect(memory.add("coach", "Court le mardi", new Date("2026-10-17T22:30:00Z")).content).toBe("- 2026-10-18 Court le mardi\n");
});

describe("memory topic files", () => {
  test("write, list, read and delete a topic next to the index", async () => {
    await setup();
    const bot = await makeBot();
    const base = `/api/bots/${bot.id}/memory/topics`;
    expect((await t.api("GET", base, undefined, LOCAL)).data).toEqual({ topics: [] });

    const voyages = "# Voyages\n\n- Prefers TGV in first class, seat by the window\n- Lisbon trip booked for 2027-03-14\n";
    const saved = await t.api("PUT", topic(bot, "voyages"), { content: voyages }, LOCAL);
    expect(saved.status).toBe(200);
    expect(saved.data).toMatchObject({ name: "voyages", content: voyages });
    await t.api("PUT", topic(bot, "sante.md"), { content: "# Santé\n\nAllergie à la pénicilline\n" }, LOCAL);

    const { topics } = (await t.api("GET", base, undefined, LOCAL)).data;
    expect(topics.map((x: any) => [x.name, x.summary])).toEqual([
      ["sante", "Santé"],
      ["voyages", "Voyages"],
    ]);
    expect(readFileSync(join(t.profileHome, "memory", "assistant-perso", "topics", "voyages.md"), "utf8")).toBe(voyages);
    expect((await t.api("GET", topic(bot, "voyages"), undefined, LOCAL)).data.content).toBe(voyages);

    // The index is untouched by topic writes.
    expect((await t.api("GET", `/api/bots/${bot.id}/memory`, undefined, LOCAL)).data).toEqual({ content: "" });

    expect((await t.api("DELETE", topic(bot, "voyages"), undefined, LOCAL)).status).toBe(204);
    expect((await t.api("GET", topic(bot, "voyages"), undefined, LOCAL)).status).toBe(404);
    expect((await t.api("DELETE", topic(bot, "voyages"), undefined, LOCAL)).status).toBe(404);
    expect(existsSync(join(t.profileHome, "memory", "assistant-perso", "topics", "voyages.md"))).toBe(false);
  });

  test("names stay safe and sizes capped", async () => {
    await setup();
    const bot = await makeBot();
    for (const name of ["..%2Fsecret", "Santé", "voyages%2F2027", "a b", ".hidden", "x".repeat(49), "MEMORY.md.md"]) {
      const res = await t.api("PUT", `/api/bots/${bot.id}/memory/topics/${name}`, { content: "- a" }, LOCAL);
      expect([res.status, name]).toEqual([400, name]);
    }
    expect((await t.api("PUT", topic(bot, "sante"), { content: "  \n" }, LOCAL)).status).toBe(400);
    expect((await t.api("PUT", topic(bot, "sante"), {}, LOCAL)).status).toBe(400);
    const big = await t.api("PUT", topic(bot, "sante"), { content: "x".repeat(MAX_TOPIC_BYTES + 1) }, LOCAL);
    expect(big.status).toBe(400);
    expect(big.data.error).toContain("32 KB");
    expect((await t.api("PUT", topic(bot, "sante"), { content: "x".repeat(MAX_TOPIC_BYTES - 1) }, LOCAL)).status).toBe(200);
  });

  test("a bot keeps at most MAX_TOPICS files, and can still rewrite one", async () => {
    await setup();
    const bot = await makeBot();
    for (let i = 0; i < MAX_TOPICS; i++) expect((await t.api("PUT", topic(bot, `sujet-${i}`), { content: `- fait ${i}` }, LOCAL)).status).toBe(200);
    const over = await t.api("PUT", topic(bot, "un-de-trop"), { content: "- fait" }, LOCAL);
    expect(over.status).toBe(400);
    expect(over.data.error).toContain("at most 40 topics");
    expect((await t.api("PUT", topic(bot, "sujet-3"), { content: "- fait corrigé" }, LOCAL)).status).toBe(200);
  });

  test("topics need a token and go away with the bot", async () => {
    await setup();
    const bot = await makeBot();
    await t.api("PUT", topic(bot, "sante"), { content: "# Santé\n" }, LOCAL);
    expect((await t.api("GET", topic(bot, "sante"), undefined, "wrong")).status).toBe(401);
    expect((await t.api("GET", `/api/bots/nope/memory/topics`, undefined, LOCAL)).status).toBe(404);
    expect((await t.api("DELETE", `/api/bots/${bot.id}`)).status).toBe(204);
    expect(existsSync(join(t.profileHome, "memory", "assistant-perso"))).toBe(false);
  });

  test("the nuo tools list, read, write and delete topics", async () => {
    await setup();
    const bot = await makeBot();
    const tools = new NuoTools({ url: t.base, token: LOCAL, botId: bot.id });
    expect(toolDefinitions().map((x) => x.name)).toEqual(expect.arrayContaining(["memory_topics", "memory_topic_read", "memory_topic_write", "memory_topic_delete", "memory_recent_conversations"]));
    expect(await tools.call("memory_topics", {})).toBe("No topic files.");
    expect(await tools.call("memory_topic_write", { name: "voyages", content: "# Voyages\n- Prefers TGV in first class, seat by the window" })).toBe('Topic "voyages" saved.');
    expect(await tools.call("memory_topics", {})).toMatch(/^- voyages \(0\.1 KB, \d{4}-\d{2}-\d{2}\): Voyages$/);
    expect(await tools.call("memory_topic_read", { name: "voyages" })).toContain("seat by the window");
    await expect(tools.call("memory_topic_write", { name: "../etc", content: "- a" })).rejects.toThrow();
    await expect(tools.call("memory_topic_read", { name: "inconnu" })).rejects.toThrow();
    expect(await tools.call("memory_topic_delete", { name: "voyages" })).toBe("Topic deleted.");
  });

  test("writing to an index past 6 KB tells the bot to condense it", async () => {
    await setup();
    const bot = await makeBot();
    const tools = new NuoTools({ url: t.base, token: LOCAL, botId: bot.id });
    expect(await tools.call("memory_add", { fact: "Préfère les vols du matin" })).toBe("Fact added to the memory.");
    const long = Array.from({ length: 90 }, (_, i) => `- 2026-10-${String((i % 28) + 1).padStart(2, "0")} Rendez-vous chez le kinésithérapeute, séance numéro ${i}`).join("\n");
    const rewritten = await tools.call("memory_write", { content: long });
    expect(rewritten).toStartWith("Memory rewritten. The index is now ");
    expect(rewritten).toContain("over the 6 KB it should stay under");
    expect(await tools.call("memory_add", { fact: "Kiné le mardi à 18 h" })).toContain("condense it with memory_write");
    expect(await tools.call("memory_write", { content: "" })).toBe("Memory emptied.");
  });

  test("a bot with an old single-file memory keeps working", async () => {
    await setup();
    const bot = await makeBot();
    await t.api("POST", `/api/bots/${bot.id}/memory`, { fact: "Vols du matin uniquement" }, LOCAL);
    expect((await t.api("GET", `/api/bots/${bot.id}/memory/topics`, undefined, LOCAL)).data).toEqual({ topics: [] });
    expect(readFileSync(join(t.profileHome, "memory", "assistant-perso", "MEMORY.md"), "utf8")).toContain("Vols du matin uniquement");
  });
});

describe("the index", () => {
  test("is injected whole when it fits, without any note", () => {
    const section = memorySection("- 2026-10-18 Préfère les vols du matin\n- 2026-11-02 Allergie à la pénicilline");
    expect(section).toContain("- 2026-10-18 Préfère les vols du matin");
    expect(section).not.toContain("too long to load whole");
    expect(section).toContain("memory_topic_read");
    expect(section).toContain("pointer");
    expect(section).toContain("corrects you");
  });

  test("past 8 KB, keeps the newest lines and tells the bot how many of the first ones are left out", () => {
    const lines = Array.from({ length: 400 }, (_, i) => `- 2026-10-${String((i % 28) + 1).padStart(2, "0")} Rendez-vous médical numéro ${i}`);
    const section = memorySection(lines.join("\n"));
    const excerpt = memoryExcerpt(lines.join("\n"));
    expect(excerpt.omitted).toBeGreaterThan(0);
    expect(excerpt.omitted + excerpt.text.split("\n").length).toBe(400);
    expect(Buffer.byteLength(excerpt.text)).toBeLessThanOrEqual(INJECTED_MEMORY_BYTES);
    expect(section).toContain(`its first ${excerpt.omitted} lines are left out`);
    expect(section).toContain("memory_read");
    expect(section).toContain("Rendez-vous médical numéro 399");
    expect(section).not.toContain("Rendez-vous médical numéro 0\n");
  });

  test("a single line too long to load still gets the note, never an index shown as empty", () => {
    const section = memorySection(`- 2026-11-02 Notes de voyage ${"Lisbonne, Porto, Coimbra. ".repeat(400)}`);
    expect(section).toContain("its first line is left out");
    expect(section).not.toContain("Current content: (empty)");
  });

  test("a summary is cut between characters, never inside an emoji", () => {
    const summary = `${"é".repeat(INJECTED_SUMMARY_CHARS - 2)}🏔️ Randonnées`;
    const section = memorySection({ index: "", topics: [{ name: "montagne", summary }] });
    expect(section).not.toContain("\uFFFD");
    expect(section).toContain(`- montagne: ${Array.from(summary).slice(0, INJECTED_SUMMARY_CHARS - 1).join("")}…`);
  });

  test("lists the topic files from the files themselves, even when the index says nothing of them", () => {
    const long = "Voyages : trains de nuit, sièges côté fenêtre, cartes de réduction SNCF, hôtels préférés à Lisbonne et Porto, numéros de réservation";
    const section = memorySection({ index: "- 2026-10-18 Préfère les vols du matin", topics: [{ name: "sante", summary: "Santé : allergies, traitements, rendez-vous" }, { name: "voyages", summary: long }, { name: "vrac", summary: "" }] });
    expect(section).toContain("- sante: Santé : allergies, traitements, rendez-vous");
    expect(section).toContain(`- voyages: ${long.slice(0, INJECTED_SUMMARY_CHARS - 1)}…`);
    expect(section).not.toContain(long);
    expect(section).toContain("\n- vrac");
    expect(section.indexOf("Topic files")).toBeGreaterThan(section.indexOf("Préfère les vols du matin"));
  });

  test("a new session starts with the index and the list of topic files", async () => {
    await setup();
    const bot = await makeBot();
    await t.api("PUT", `/api/bots/${bot.id}/memory`, { content: "- 2026-10-18 Préfère les vols du matin\n" }, LOCAL);
    await t.api("PUT", topic(bot, "sante"), { content: "# Santé : allergies, traitements, rendez-vous\n\nAllergie à la pénicilline\n" }, LOCAL);
    await t.app.bots.refreshInstructions();
    const instructions = readFileSync(join(t.profileHome, "instructions", "assistant-perso.md"), "utf8");
    expect(instructions).toContain("- 2026-10-18 Préfère les vols du matin");
    expect(instructions).toContain("- sante: Santé : allergies, traitements, rendez-vous");
    expect(instructions).not.toContain("Allergie à la pénicilline");
  });
});

describe("recent conversations", () => {
  test("a bot reads only its own, without the background ones", async () => {
    await setup();
    const bot = await makeBot();
    const other = await makeBot({ name: "Autre" });
    const conv = (await t.api("POST", "/api/conversations", { botId: bot.id })).data;
    const alien = (await t.api("POST", "/api/conversations", { botId: other.id })).data;
    const say = (conversationId: string, role: "user" | "assistant", text: string) => t.app.store.addMessage({ id: newId(), conversationId, role, text, createdAt: new Date().toISOString() });
    say(conv.id, "user", "Finalement je préfère le train de nuit pour Lisbonne");
    say(conv.id, "assistant", "Noté, train de nuit.");
    say(alien.id, "user", "Mon code du portail est 4821B");

    const ask = (botId: string, caller: string) =>
      fetch(`${t.base}/api/bots/${botId}/memory/recent`, { headers: { authorization: `Bearer ${LOCAL}`, "x-nuo-conversation": caller } }).then(async (r) => ({ status: r.status, data: await r.json().catch(() => undefined) }));
    const mine = await ask(bot.id, conv.id);
    expect(mine.status).toBe(200);
    expect(mine.data.conversations).toHaveLength(1);
    expect(mine.data.conversations[0].messages.map((m: any) => m.text)).toEqual(["Finalement je préfère le train de nuit pour Lisbonne", "Noté, train de nuit."]);
    expect((await ask(other.id, conv.id)).status).toBe(403);
    expect((await ask(bot.id, "")).status).toBe(403);

    const tools = new NuoTools({ url: t.base, token: LOCAL, botId: bot.id, conversationId: conv.id });
    expect(await tools.call("memory_recent_conversations", {})).toContain("User: Finalement je préfère le train de nuit");
  });
});

describe("the weekly memory review", () => {
  test("is created like the proactive task once the bot has a memory, and left as the user tuned it", async () => {
    await setup();
    const bot = await makeBot({ memoryReview: true });
    expect((await t.api("GET", `/api/bots/${bot.id}`)).data.published.config.memoryReview).toBe(true);
    // Nothing remembered yet: nothing to review.
    expect(await reviews(bot.id)).toEqual([]);

    await t.api("PUT", topic(bot, "sante"), { content: "# Santé\n- Allergie à la pénicilline\n" }, LOCAL);
    const [task, ...more] = await reviews(bot.id);
    expect(more).toEqual([]);
    expect(task).toMatchObject({
      title: "Memory review",
      prompt: MEMORY_REVIEW_PROMPT,
      schedule: { kind: "cron", expr: "0 4 * * 0", timezone: "Europe/Paris" },
      conversation: "dedicated",
      notify: false,
      enabled: true,
      createdBy: "gateway",
      nextRunAt: "2026-10-18T02:00:00.000Z",
    });
    expect(MEMORY_REVIEW_PROMPT).toContain("answer exactly NOTHING");

    await t.api("PATCH", `/api/schedules/${task.id}`, { schedule: { kind: "cron", expr: "0 5 * * 6" } });
    await t.api("POST", `/api/bots/${bot.id}/memory`, { fact: "Vols du matin uniquement" }, LOCAL);
    await t.app.scheduler.stop();
    t.app.scheduler.start();
    expect((await reviews(bot.id)).map((x: any) => [x.id, x.schedule.expr])).toEqual([[task.id, "0 5 * * 6"]]);
  });

  test("does not touch the proactive task, and is removed when the setting is turned off", async () => {
    await setup();
    const bot = await makeBot({ proactive: true, memoryReview: true });
    await t.api("POST", `/api/bots/${bot.id}/memory`, { fact: "Prefers TGV in first class, seat by the window" }, LOCAL);
    const all = (await t.api("GET", `/api/schedules?botId=${bot.id}`)).data;
    expect(all.map((x: any) => x.title).sort()).toEqual(["Memory review", "Today's proposals"]);

    await t.api("PUT", `/api/bots/${bot.id}/draft`, botConfig({ name: "Assistant perso", proactive: true }));
    await t.api("POST", `/api/bots/${bot.id}/publish`, {});
    expect((await t.api("GET", `/api/schedules?botId=${bot.id}`)).data.map((x: any) => x.title)).toEqual(["Today's proposals"]);

    await t.api("PUT", `/api/bots/${bot.id}/draft`, botConfig({ name: "Assistant perso", memoryReview: true }));
    await t.api("POST", `/api/bots/${bot.id}/publish`, {});
    expect((await t.api("GET", `/api/schedules?botId=${bot.id}`)).data.map((x: any) => x.title)).toEqual(["Memory review"]);
  });

  test("a review whose prompt the user rewrote is still the review, apart from the proposals", async () => {
    await setup();
    const bot = await makeBot({ proactive: true, memoryReview: true });
    await t.api("POST", `/api/bots/${bot.id}/memory`, { fact: "Prefers TGV in first class, seat by the window" }, LOCAL);
    const [review] = await reviews(bot.id);
    const rewritten = "Range ma mémoire : regroupe les doublons et garde mes préférences de voyage.";
    expect((await t.api("PATCH", `/api/schedules/${review.id}`, { prompt: rewritten })).status).toBe(200);

    await t.api("PUT", `/api/bots/${bot.id}/draft`, botConfig({ name: "Assistant perso", memoryReview: true }));
    await t.api("POST", `/api/bots/${bot.id}/publish`, {});
    const left = (await t.api("GET", `/api/schedules?botId=${bot.id}`)).data;
    expect(left.map((x: any) => [x.id, x.prompt])).toEqual([[review.id, rewritten]]);
  });

  test("a bot without the setting gets none, and the setting must be a boolean", async () => {
    await setup();
    const bot = await makeBot();
    await t.api("POST", `/api/bots/${bot.id}/memory`, { fact: "Prefers TGV in first class, seat by the window" }, LOCAL);
    expect(await reviews(bot.id)).toEqual([]);
    const bad = await t.api("PUT", `/api/bots/${bot.id}/draft`, botConfig({ name: "Assistant perso", memoryReview: "oui" }));
    expect(bad.status).toBe(400);
    expect(bad.data.error).toContain("memoryReview must be a boolean");
  });

  test("a review that changes nothing stays silent", async () => {
    await setup();
    await t.api("POST", "/api/devices", { apnsToken: "ab".repeat(32), environment: "development" });
    const bot = await makeBot({ memoryReview: true });
    await t.api("POST", `/api/bots/${bot.id}/memory`, { fact: "Prefers TGV in first class, seat by the window" }, LOCAL);
    const [task] = await reviews(bot.id);
    await t.api("PATCH", `/api/schedules/${task.id}`, { prompt: "repeat: NOTHING", notify: true });
    clock = Date.parse("2026-10-18T02:00:05Z");
    t.app.scheduler.tick();
    await t.app.scheduler.idle();
    const [run] = (await t.api("GET", `/api/schedules/${task.id}/runs`)).data;
    expect(run.status).toBe("ok");
    expect(t.pusher.sent).toEqual([]);
    expect((await t.api("GET", `/api/conversations/${run.conversationId}/messages`)).data).toEqual([]);
  });
});
