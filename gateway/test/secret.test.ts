import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { NuoTools, toolDefinitions } from "../src/mcp/nuo-server";
import { mediaIds, nativeSessions } from "../src/runner/secret";
import { claudeSessionPaths } from "../src/agents/claude";
import type { Conversation, Message } from "../src/protocol";
import { FakeRuntime, startTestApp, type TestApp } from "./helpers";
import { publishBot, until } from "./relay-setup";

const LOCAL = "local-secret";
let t: TestApp | undefined;
afterEach(async () => {
  await t?.close();
  t = undefined;
});

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64").toString("base64");

async function setup(over: Record<string, unknown> = {}) {
  t = await startTestApp({ localToken: LOCAL, extraRuntimes: [new FakeRuntime("codex", "Fake Codex")] });
  const botId = await publishBot(t, "Confident", over);
  await t.api("PUT", `/api/bots/${botId}/memory`, { content: "- 2026-11-02 Julie Martin préfère les vols du matin" });
  return botId;
}

const openSecret = async (botId: string) => (await t!.api("POST", "/api/conversations", { botId, secret: true })).data as Conversation;
const messages = async (id: string) => (await t!.api("GET", `/api/conversations/${id}/messages`)).data as Message[];

async function ask(id: string, text: string, attachments?: unknown[]) {
  const before = (await messages(id)).length;
  expect((await t!.api("POST", `/api/conversations/${id}/prompt`, { text, attachments })).status).toBe(202);
  await until(async () => (await messages(id)).length >= before + 2 && !t!.app.runner.activeTurn(id), "answer");
}

function dbBytes(dataDir: string): string {
  return readdirSync(dataDir)
    .filter((f) => f.startsWith("nuo.db"))
    .map((f) => readFileSync(join(dataDir, f)).toString("latin1"))
    .join("");
}

describe("secret conversation", () => {
  test("is on no list and in no search, but opens by its id", async () => {
    const botId = await setup();
    const normal = (await t!.api("POST", "/api/conversations", { botId })).data as Conversation;
    await ask(normal.id, "repeat: Vol AF1234 confirmé");
    const secret = await openSecret(botId);
    expect(secret).toMatchObject({ secret: true, title: "Conversation secrète" });
    await ask(secret.id, "repeat: Rendez-vous chez le cardiologue jeudi");

    const listed = (await t!.api("GET", "/api/conversations")).data as Conversation[];
    expect(listed.map((c) => c.id)).toEqual([normal.id]);
    expect((await t!.api("GET", "/api/conversations/search?q=cardiologue")).data).toEqual([]);
    expect((await t!.api("GET", `/api/conversations/${secret.id}`)).data).toMatchObject({ id: secret.id, secret: true, title: "Conversation secrète" });
    const bot = (await t!.api("GET", `/api/bots/${botId}`)).data;
    expect(bot.lastMessagePreview).toContain("AF1234");
  });

  test("runs without the memory, in a folder of its own, with no memory tool", async () => {
    const botId = await setup();
    const secret = await openSecret(botId);
    await ask(secret.id, "repeat: ok");
    const start = t!.runtime.starts.at(-1)!;
    expect(start.workdir).toBe(join(t!.profileHome, "instructions", "secret", secret.id));
    expect(start.instructions).toContain("## Secret conversation");
    expect(start.instructions).not.toContain("vols du matin");
    expect(start.instructions).not.toContain("## Memory");
    expect(readdirSync(start.workdir)).toEqual([]);
    expect(start.mcpServers.find((s) => s.name === "nuo")?.env.NUO_SECRET).toBe("1");

    const names = toolDefinitions(Date.now(), { secret: true }).map((d) => d.name);
    expect(names.some((n) => n.startsWith("memory_"))).toBe(false);
    expect(names).toContain("schedule_create");
    const tools = new NuoTools({ url: t!.base, token: LOCAL, botId, conversationId: secret.id, secret: true });
    await expect(tools.call("memory_add", { fact: "Julie Martin est malade" })).rejects.toThrow(/secret/);
  });

  test("the gateway refuses the memory to a secret conversation's session, whatever it calls", async () => {
    const botId = await setup();
    const secret = await openSecret(botId);
    const normal = (await t!.api("POST", "/api/conversations", { botId })).data as Conversation;
    const call = (caller: string) =>
      fetch(`${t!.base}/api/bots/${botId}/memory`, {
        method: "POST",
        headers: { authorization: `Bearer ${LOCAL}`, "content-type": "application/json", "x-nuo-conversation": caller },
        body: JSON.stringify({ fact: "Julie Martin a un rendez-vous chez le cardiologue" }),
      });
    expect((await call(secret.id)).status).toBe(403);
    expect((await call(normal.id)).status).toBe(200);
    const review = await fetch(`${t!.base}/api/bots/${botId}/memory/recent`, { headers: { authorization: `Bearer ${LOCAL}`, "x-nuo-conversation": normal.id } });
    expect(JSON.stringify(await review.json())).not.toContain(secret.id);
  });

  test("leaving it erases the messages, the files, the media and the agent's session", async () => {
    const botId = await setup();
    const secret = await openSecret(botId);
    await ask(secret.id, "repeat: Résultats de la prise de sang de Julie Martin", [
      { kind: "image", mime: "image/png", dataBase64: PNG },
      { kind: "file", mime: "application/pdf", name: "ordonnance.pdf", dataBase64: Buffer.from("%PDF-1.4 ordonnance").toString("base64") },
    ]);
    const sent = (await messages(secret.id))[0]!;
    const media = sent.attachments!.map((a) => a.url!.split("/").pop()!);
    expect(media.every((id) => existsSync(join(t!.dataDir, "media", id)))).toBe(true);
    const files = join(t!.profileHome, "bots", "confident", ".nuo", "attachments", `secret-${secret.id}`);
    expect(readdirSync(files)).toEqual(["ordonnance.pdf"]);
    const dir = t!.runtime.starts.at(-1)!.workdir;

    expect((await t!.api("DELETE", `/api/conversations/${secret.id}`)).status).toBe(204);
    expect((await t!.api("GET", `/api/conversations/${secret.id}`)).status).toBe(404);
    expect(t!.app.store.messages(secret.id)).toEqual([]);
    expect(t!.runtime.forgotten).toEqual([{ cwd: dir, sessionIds: ["s1"] }]);
    expect(existsSync(dir)).toBe(false);
    expect(existsSync(files)).toBe(false);
    expect(media.some((id) => existsSync(join(t!.dataDir, "media", id)))).toBe(false);
    // Neither the rows nor the full-text index keep the words in the database file.
    expect(dbBytes(t!.dataDir)).not.toContain("prise de sang");
    expect(dbBytes(t!.dataDir)).not.toContain("ordonnance");
  });

  test("its answer shows no words in a push", async () => {
    const botId = await setup();
    await t!.api("POST", "/api/devices", { apnsToken: "ab".repeat(32), environment: "production" });
    const secret = await openSecret(botId);
    await ask(secret.id, "repeat: Ton test est négatif");
    await until(() => t!.pusher.sent.length > 0, "push");
    expect(t!.pusher.sent[0]!.payload.body).not.toContain("négatif");
  });

  test("an agent that keeps its own history cannot run one", async () => {
    const botId = await setup({ agent: "codex" });
    const r = await t!.api("POST", "/api/conversations", { botId, secret: true });
    expect(r.status).toBe(400);
    expect(r.data.error).toMatch(/Claude Code/);
  });

  test("goes in no project and is read by no other bot", async () => {
    const botId = await setup();
    const secret = await openSecret(botId);
    const project = (await t!.api("POST", "/api/projects", { name: "Santé" })).data;
    expect((await t!.api("PATCH", `/api/conversations/${secret.id}`, { projectId: project.id })).status).toBe(400);
    const overview = await publishBot(t!, "Vue d'ensemble", { overview: true });
    const caller = (await t!.api("POST", "/api/conversations", { botId: overview })).data as Conversation;
    const read = await fetch(`${t!.base}/api/conversations/${secret.id}/messages`, { headers: { authorization: `Bearer ${LOCAL}`, "x-nuo-conversation": caller.id } });
    expect(read.status).toBe(404);
  });

  test("an hour without a message erases it, and so does the next start", async () => {
    const botId = await setup();
    const idle = await openSecret(botId);
    const recent = await openSecret(botId);
    t!.app.store.db.query("UPDATE conversations SET updated_at = ? WHERE id = ?").run(new Date(Date.now() - 61 * 60_000).toISOString(), idle.id);
    (t!.app.runner as unknown as { eraseIdleSecrets(): void }).eraseIdleSecrets();
    await until(() => !t!.app.store.conversation(idle.id), "idle erase");
    expect(t!.app.store.conversation(recent.id)).toBeDefined();

    // A folder an earlier run could not erase, and a conversation the last run left.
    const left = join(t!.profileHome, "instructions", "secret", "c-left-by-a-crash");
    mkdirSync(left, { recursive: true });
    writeFileSync(join(left, "notes.md"), "brouillon");
    expect(await t!.app.runner.eraseSecrets()).toBe(1);
    expect(t!.app.store.conversation(recent.id)).toBeUndefined();
    expect(existsSync(left)).toBe(false);
    expect(t!.runtime.forgotten.map((f) => f.cwd)).toContain(left);
  });

  test("a folder the agent could not erase stays for the next start to try again", async () => {
    const botId = await setup();
    const secret = await openSecret(botId);
    await ask(secret.id, "repeat: ok");
    const dir = t!.runtime.starts.at(-1)!.workdir;
    t!.runtime.failNextForget = true;
    expect((await t!.api("DELETE", `/api/conversations/${secret.id}`)).status).toBe(204);
    expect(t!.app.store.conversation(secret.id)).toBeUndefined();
    expect(existsSync(dir)).toBe(true);
    await t!.app.runner.eraseSecrets();
    expect(existsSync(dir)).toBe(false);
  });
});

describe("what a secret conversation leaves", () => {
  test("the media its messages point to, wherever they are", () => {
    const at = "2026-12-17T09:00:00.000Z";
    const list: Message[] = [
      { id: "m1", conversationId: "c", role: "user", text: "Voici", attachments: [{ kind: "image", mime: "image/png", url: "/api/media/3f2a-b1.png" }], createdAt: at },
      { id: "m2", conversationId: "c", role: "assistant", text: "::artifact {\"url\":\"/api/media/rapport_2026.pdf\"}\n![](/api/media/3f2a-b1.png)", createdAt: at },
    ];
    expect(mediaIds(list).sort()).toEqual(["3f2a-b1.png", "rapport_2026.pdf"]);
  });

  test("every native session, the relay's with its agent", () => {
    const sessions = nativeSessions({
      id: "c", botId: "b", title: "", useDraft: false, createdAt: "", updatedAt: "",
      agentId: "claude", agentSessionId: "a1b2c3d4-old",
      agentSessions: { claude: { sessionId: "a1b2c3d4-new" }, "claude:relay": { sessionId: "e5f6a7b8-relay" } },
    });
    expect(sessions.get("claude")).toEqual(["a1b2c3d4-new", "e5f6a7b8-relay", "a1b2c3d4-old"]);
  });

  test("Claude Code's files of those sessions, and nothing for a made-up id", () => {
    const paths = claudeSessionPaths("/srv/nuo/instructions/secret/c-42", ["0b1e5c2e-7d1a-4f7e-9c55-3a8d2f1e6b90", "../../etc"], "/home/nuo/.claude");
    expect(paths).toEqual([
      "/home/nuo/.claude/projects/-srv-nuo-instructions-secret-c-42",
      "/home/nuo/.claude/file-history/0b1e5c2e-7d1a-4f7e-9c55-3a8d2f1e6b90",
      "/home/nuo/.claude/session-env/0b1e5c2e-7d1a-4f7e-9c55-3a8d2f1e6b90",
      "/home/nuo/.claude/tasks/0b1e5c2e-7d1a-4f7e-9c55-3a8d2f1e6b90",
      "/home/nuo/.claude/todos/0b1e5c2e-7d1a-4f7e-9c55-3a8d2f1e6b90-agent-0b1e5c2e-7d1a-4f7e-9c55-3a8d2f1e6b90.json",
      "/home/nuo/.claude/debug/0b1e5c2e-7d1a-4f7e-9c55-3a8d2f1e6b90.txt",
    ]);
  });
});
