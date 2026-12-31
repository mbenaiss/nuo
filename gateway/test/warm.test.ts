import { afterEach, expect, test } from "bun:test";
import { botConfig, startTestApp, type TestApp } from "./helpers";
import type { Conversation } from "../src/protocol";

let t: TestApp;
afterEach(async () => t?.close());

async function conversation(o: { secret?: boolean } = {}) {
  t = await startTestApp();
  const { store } = t.app;
  const bot = store.createBot(undefined, "Voyages");
  store.publish(bot, botConfig({ name: "Voyages" }) as never, undefined, true);
  return (await t.api("POST", "/api/conversations", { botId: bot, ...o })).data as Conversation;
}
const warm = (id: string) => t.api("POST", `/api/conversations/${id}/warm`);
const say = async (id: string, text: string) => (await t.app.runner.prompt({ conversationId: id, text })).done;
const until = async (ok: () => boolean) => {
  for (let i = 0; i < 200 && !ok(); i++) await Bun.sleep(5);
  expect(ok()).toBe(true);
};

test("a session started while the user writes answers the message, and only one is started", async () => {
  const c = await conversation();
  expect((await warm(c.id)).status).toBe(202);
  await warm(c.id);
  await until(() => t.app.runner.liveCount === 1);
  expect(t.runtime.prompts).toEqual([]);
  await say(c.id, "Trouve un hôtel à Lisbonne");
  expect(t.runtime.starts.length).toBe(1);
  expect(t.runtime.prompts.length).toBe(1);
  await warm(c.id);
  expect(t.runtime.starts.length).toBe(1);
});

test("a message sent before the session is ready waits for it instead of starting another", async () => {
  const c = await conversation();
  t.runtime.startDelayMs = 80;
  await warm(c.id);
  await say(c.id, "Trouve un hôtel à Lisbonne");
  expect(t.runtime.starts.length).toBe(1);
  expect(t.app.store.messages(c.id).map((m) => m.role)).toEqual(["user", "assistant"]);
});

test("resuming ahead of the message does not move the conversation in the lists", async () => {
  const c = await conversation();
  await say(c.id, "Trouve un hôtel à Lisbonne");
  await t.app.runner.closeConversation(c.id);
  const before = t.app.store.conversation(c.id)!.updatedAt;
  await Bun.sleep(5);
  await warm(c.id);
  await until(() => t.app.runner.liveCount === 1);
  expect(t.runtime.starts[1]!.resumeId).toBe("s1");
  expect(t.app.store.conversation(c.id)!.updatedAt).toBe(before);
});

test("a deleted conversation leaves no session behind", async () => {
  const c = await conversation();
  t.runtime.startDelayMs = 50;
  await warm(c.id);
  expect((await t.api("DELETE", `/api/conversations/${c.id}`)).status).toBeLessThan(300);
  await Bun.sleep(80);
  expect(t.app.runner.liveCount).toBe(0);
});

test("a secret conversation is never started ahead, an unknown one is a 404", async () => {
  const c = await conversation({ secret: true });
  expect((await warm(c.id)).status).toBe(202);
  await Bun.sleep(20);
  expect(t.runtime.starts).toEqual([]);
  expect((await warm("inconnue")).status).toBe(404);
});
