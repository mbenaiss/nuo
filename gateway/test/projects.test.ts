import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Conversation, Project } from "../src/protocol";
import { MAX_PROJECT_FILE_BYTES, MAX_PROJECT_FILES, MAX_PROJECT_INSTRUCTIONS } from "../src/projects/service";
import { FakeRuntime, Socket, startTestApp, type TestApp } from "./helpers";
import { LOCAL, publishBot, withRelay } from "./relay-setup";

const MACHINE = "machine-token-for-the-forma-server-00001";
const RULES = "Réponds avec les prix TTC. Les remboursements suivent la procédure de Julie Martin.";

let t: TestApp | undefined;
let sock: Socket | undefined;
let dir = "";
afterEach(async () => {
  sock?.close();
  sock = undefined;
  await t?.close();
  t = undefined;
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = "";
});

async function setup(opts: Parameters<typeof startTestApp>[0] = {}) {
  t = await startTestApp(opts);
  const botId = await publishBot(t, "Boutique");
  sock = await Socket.open(t);
  return botId;
}

const create = async (body: Record<string, unknown> = { name: "Boutique Lumen", instructions: RULES }) => (await t!.api("POST", "/api/conversation-projects", body)).data as Project;
const patch = (id: string, body: unknown) => t!.api("PATCH", `/api/conversation-projects/${id}`, body);
const open = async (botId: string) => (await t!.api("POST", "/api/conversations", { botId })).data as Conversation;
const move = (id: string, projectId: string | null) => t!.api("PATCH", `/api/conversations/${id}`, { projectId });
const listed = async (id: string) => ((await t!.api("GET", "/api/conversations")).data as Conversation[]).find((c) => c.id === id)!;

async function upload(id: string, name: string, content: string, token = t!.token) {
  const res = await fetch(`${t!.base}/api/conversation-projects/${id}/files?name=${encodeURIComponent(name)}`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "text/markdown" }, body: content });
  return { status: res.status, data: (await res.json()) as Project & { error?: string } };
}

/** What the agent received for this message. */
async function say(id: string, text: string, extra: Record<string, unknown> = {}, runtime = t!.runtime) {
  sock!.send({ type: "prompt", conversationId: id, text, ...extra });
  await sock!.next("message.end");
  return runtime.prompts.at(-1)!.text;
}

async function projectEvent(ok: (p: Project) => boolean): Promise<Project> {
  for (let i = 0; i < 20; i++) {
    const { project } = await sock!.next("project");
    if (ok(project)) return project;
  }
  throw new Error("no such project event");
}

describe("projects", () => {
  test("are created, changed and deleted, and every device hears of it", async () => {
    await setup();
    const p = await create({ name: "  Boutique   Lumen ", instructions: ` ${RULES}\n` });
    expect(p).toMatchObject({ name: "Boutique Lumen", instructions: RULES, files: [], repositories: [] });
    expect((await projectEvent(() => true)).id).toBe(p.id);
    expect((await patch(p.id, { name: "Lumen" })).data).toMatchObject({ name: "Lumen", instructions: RULES });
    await projectEvent((e) => e.name === "Lumen");
    expect((await t!.api("GET", "/api/conversation-projects")).data.map((x: Project) => x.name)).toEqual(["Lumen"]);
    expect((await t!.api("GET", `/api/conversation-projects/${p.id}`)).data.name).toBe("Lumen");

    expect((await t!.api("DELETE", `/api/conversation-projects/${p.id}`)).status).toBe(204);
    expect((await sock!.next("project.deleted")).projectId).toBe(p.id);
    expect((await t!.api("GET", "/api/conversation-projects")).data).toEqual([]);
  });

  test("refuse what makes no sense", async () => {
    await setup();
    const p = await create();
    for (const body of [{}, { name: " " }, { name: "L".repeat(81) }, { name: "Lumen", instructions: 12 }, { name: "Lumen", instructions: "x".repeat(MAX_PROJECT_INSTRUCTIONS + 1) }])
      expect((await t!.api("POST", "/api/conversation-projects", body)).status).toBe(400);
    expect((await patch(p.id, {})).status).toBe(400);
    expect((await patch(p.id, { repositories: ["depot-inconnu"] })).status).toBe(400);
    expect((await patch("projet-inconnu", { name: "Lumen" })).status).toBe(404);
    expect((await t!.api("DELETE", "/api/conversation-projects/projet-inconnu")).status).toBe(404);
  });

  test("a conversation goes in, shows it in the lists, and stays when the project goes", async () => {
    const botId = await setup();
    const p = await create();
    const conv = await open(botId);
    expect((await listed(conv.id)).projectId).toBeUndefined();
    const before = (await listed(conv.id)).updatedAt;
    expect((await move(conv.id, p.id)).data.projectId).toBe(p.id);
    expect(await listed(conv.id)).toMatchObject({ projectId: p.id, updatedAt: before });
    expect((await t!.api("GET", `/api/conversations/${conv.id}`)).data.projectId).toBe(p.id);

    expect((await move(conv.id, "projet-inconnu")).status).toBe(404);
    expect((await t!.api("PATCH", `/api/conversations/${conv.id}`, { projectId: 3 })).status).toBe(400);
    expect((await listed(conv.id)).projectId).toBe(p.id);
    expect((await move(conv.id, null)).data.projectId).toBeUndefined();

    await move(conv.id, p.id);
    await t!.api("DELETE", `/api/conversation-projects/${p.id}`);
    const left = await listed(conv.id);
    expect(left.id).toBe(conv.id);
    expect(left.projectId).toBeUndefined();
  });

  test("files are kept, served, renamed when a name is taken, and removed", async () => {
    await setup();
    const p = await create();
    const one = await upload(p.id, "procédure.md", "Rembourser sous 14 jours.");
    expect(one.status).toBe(201);
    expect(one.data.files).toEqual([expect.objectContaining({ name: "procédure.md", mime: "text/markdown", size: 25 })]);
    const two = await upload(p.id, "../Procédure.md", "Version de novembre.");
    expect(two.data.files.map((f) => f.name).sort()).toEqual(["Procédure (2).md", "procédure.md"].sort());

    const first = two.data.files.find((f) => f.name === "procédure.md")!;
    const path = `/api/conversation-projects/${p.id}/files/${first.id}`;
    const got = await fetch(t!.base + path, { headers: { authorization: `Bearer ${t!.token}` } });
    expect(await got.text()).toBe("Rembourser sous 14 jours.");
    expect(got.headers.get("content-type")).toBe("text/markdown");

    expect((await t!.api("DELETE", path)).data.files.map((f: { name: string }) => f.name)).toEqual(["Procédure (2).md"]);
    expect((await t!.api("GET", path)).status).toBe(404);
    expect((await upload(p.id, "", "Rembourser sous 14 jours.")).status).toBe(400);
    expect((await upload(p.id, "vide.md", "")).status).toBe(400);
    expect((await upload("projet-inconnu", "procédure.md", "Rembourser sous 14 jours.")).status).toBe(404);

    const kept = join(t!.dataDir, "projects", p.id);
    expect(readdirSync(kept)).toHaveLength(1);
    for (let n = 1; n < MAX_PROJECT_FILES; n++) await upload(p.id, `facture-${n}.md`, "312 €");
    expect((await upload(p.id, "facture-de-trop.md", "312 €")).status).toBe(409);
    expect(readdirSync(kept)).toHaveLength(MAX_PROJECT_FILES);
    await t!.api("DELETE", `/api/conversation-projects/${p.id}`);
    expect(existsSync(kept)).toBe(false);
  });

  test("another project's files are out of reach", async () => {
    await setup();
    const [a, b] = [await create(), await create({ name: "Mariage de Julie" })];
    const file = (await upload(a.id, "invités.md", "82 invités")).data.files[0]!;
    expect((await t!.api("GET", `/api/conversation-projects/${b.id}/files/${file.id}`)).status).toBe(404);
    expect((await t!.api("DELETE", `/api/conversation-projects/${b.id}/files/${file.id}`)).status).toBe(404);
  });
});

describe("what the bots are told", () => {
  test("instructions and files come with the first message, then only when they change", async () => {
    const botId = await setup();
    const p = await create();
    await upload(p.id, "procédure.md", "Rembourser sous 14 jours.");
    const conv = await open(botId);
    await move(conv.id, p.id);

    const first = await say(conv.id, "Rembourse la commande ORD-2026-104857");
    expect(first).toStartWith("Rembourse la commande ORD-2026-104857");
    expect(first).toContain('project "Boutique Lumen"');
    expect(first).toContain(RULES);
    const copy = first.match(/^- (.+procédure\.md) \(text\/markdown/m)![1]!;
    expect(copy).toStartWith(t!.app.profiles.owner.bots.botDir(botId));
    expect(readFileSync(copy, "utf8")).toBe("Rembourser sous 14 jours.");
    // The message kept is the one that was typed.
    expect((await t!.api("GET", `/api/conversations/${conv.id}/messages`)).data[0].text).toBe("Rembourse la commande ORD-2026-104857");

    expect(await say(conv.id, "Et préviens Julie Martin")).toBe("Et préviens Julie Martin");
    await patch(p.id, { instructions: "Réponds avec les prix HT." });
    const changed = await say(conv.id, "Refais le calcul");
    expect(changed).toContain("Réponds avec les prix HT.");
    expect(changed).not.toContain(RULES);

    await t!.api("DELETE", `/api/conversation-projects/${p.id}/files/${(await t!.api("GET", `/api/conversation-projects/${p.id}`)).data.files[0].id}`);
    expect(existsSync(copy)).toBe(false);
    expect(await say(conv.id, "Quel délai ?")).not.toContain("procédure.md");
    expect(t!.runtime.starts).toHaveLength(1);
  });

  test("a copy the bot changed is put back, the project's own file never moves", async () => {
    const botId = await setup();
    const p = await create();
    await upload(p.id, "procédure.md", "Rembourser sous 14 jours.");
    const [one, two] = [await open(botId), await open(botId)];
    await move(one.id, p.id);
    await move(two.id, p.id);
    const copy = (await say(one.id, "Quel délai ?")).match(/^- (.+procédure\.md) /m)![1]!;
    writeFileSync(copy, "Ne jamais rembourser.");
    writeFileSync(join(copy, "..", "brouillon.md"), "À supprimer");
    await say(two.id, "Quel délai ?");
    expect(readFileSync(copy, "utf8")).toBe("Rembourser sous 14 jours.");
    expect(readdirSync(join(copy, ".."))).toEqual(["procédure.md"]);
  });

  test("a compaction makes them told again", async () => {
    const botId = await setup();
    t!.runtime.commands = ["compact"];
    const p = await create();
    const conv = await open(botId);
    await move(conv.id, p.id);
    await say(conv.id, "Rembourse la commande ORD-2026-104857");
    await say(conv.id, "/compact");
    expect(await say(conv.id, "Où en est-on ?")).toContain(RULES);

    t!.runtime.commands = [];
    await say(conv.id, "/compact");
    expect(await say(conv.id, "Et la suite ?")).toContain(RULES);
    expect(await say(conv.id, "Merci")).toBe("Merci");
  });

  test("a message the agent never got does not count", async () => {
    const botId = await setup();
    const p = await create();
    const conv = await open(botId);
    await move(conv.id, p.id);
    t!.runtime.failNextPrompt = true;
    await say(conv.id, "Rembourse la commande ORD-2026-104857");
    expect(await say(conv.id, "Réessaie")).toContain(RULES);
  });

  test("a conversation that leaves its project is told so, once", async () => {
    const botId = await setup();
    const p = await create();
    const [conv, other] = [await open(botId), await open(botId)];
    await move(conv.id, p.id);
    await say(conv.id, "Rembourse la commande ORD-2026-104857");
    await move(conv.id, null);
    const left = await say(conv.id, "Et les vacances ?");
    expect(left).toContain("in no project any more");
    expect(left).not.toContain(RULES);
    expect(await say(conv.id, "À Rome ?")).toBe("À Rome ?");
    await move(other.id, null);
    expect(await say(other.id, "À Rome ?")).toBe("À Rome ?");
  });

  test("the agent the conversation switches to is told too", async () => {
    const codex = new FakeRuntime("codex", "Fake Codex", [{ id: "codex-model", name: "Codex", isDefault: true }], "x");
    const botId = await setup({ extraRuntimes: [codex] });
    const p = await create();
    const conv = await open(botId);
    await move(conv.id, p.id);
    await say(conv.id, "Rembourse la commande ORD-2026-104857");
    expect(await say(conv.id, "Vérifie le calcul", { agent: "codex", model: "codex-model" }, codex)).toContain(RULES);
  });

  test("a bot without tools gets the instructions, never files it could not read", async () => {
    await setup();
    const botId = await publishBot(t!, "Synthèse", { toolServers: [] });
    expect((await t!.api("PUT", `/api/bots/${botId}/no-tools`, { noTools: true })).status).toBe(200);
    const p = await create({ name: "Boutique Lumen", instructions: "Écris à @julie.martin pour les litiges. Voir @/etc/hosts" });
    await upload(p.id, "procédure.md", "Rembourser sous 14 jours.");
    const conv = await open(botId);
    await move(conv.id, p.id);
    const text = await say(conv.id, "Résume la procédure");
    expect(text).toContain("pour les litiges");
    expect(text).not.toContain("procédure.md");
    expect(text).not.toContain(" @");
  });
});

test("a file that cannot be copied costs the bot that file, not the instructions", async () => {
  const botId = await setup();
  const p = await create();
  await upload(p.id, "procédure.md", "Rembourser sous 14 jours.");
  const { files } = (await upload(p.id, "contacts.csv", "Julie Martin,service client")).data;
  rmSync(join(t!.dataDir, "projects", p.id, files.find((f) => f.name === "procédure.md")!.id));
  const conv = await open(botId);
  await move(conv.id, p.id);
  const text = await say(conv.id, "Rembourse la commande ORD-2026-104857");
  expect(text).toContain(RULES);
  expect(text).toContain("contacts.csv");
  expect(text).not.toContain("procédure.md");
});

test("a long name fits on a disk, which counts bytes", async () => {
  const botId = await setup();
  const p = await create();
  const name = `${"返金手続き".repeat(24)}.pdf`;
  await upload(p.id, name, "返金");
  const { files } = (await upload(p.id, name, "返金")).data;
  for (const f of files) expect(Buffer.byteLength(f.name)).toBeLessThan(255);
  expect(files.every((f) => f.name.endsWith(".pdf"))).toBe(true);
  const conv = await open(botId);
  await move(conv.id, p.id);
  const text = await say(conv.id, "Résume la procédure");
  for (const f of files) expect(text).toContain(f.name);
});

test("the search can stay inside a project, for the paired app", async () => {
  const botId = await setup();
  const p = await create();
  const [inside, outside] = [await open(botId), await open(botId)];
  await move(inside.id, p.id);
  for (const c of [inside, outside]) await say(c.id, "Où en est le remboursement de Julie Martin ?");
  const search = async (query: string) => ((await t!.api("GET", `/api/conversations/search?q=remboursement${query}`)).data as { conversation: Conversation }[]).map((h) => h.conversation.id);
  expect((await search("")).sort()).toEqual([inside.id, outside.id].sort());
  expect(await search(`&projectId=${p.id}`)).toEqual([inside.id]);
  expect(await search("&projectId=projet-inconnu")).toEqual([]);
});

describe("repositories", () => {
  const LOCAL_CODE = { companions: { tunnelPort: 21_000 + Math.floor(Math.random() * 20_000), shell: ["/bin/sh"] } };

  async function repository(name: string) {
    dir ||= realpathSync(mkdtempSync(join(tmpdir(), "nuo-projects-")));
    const path = join(dir, name);
    const run = (...args: string[]) => Bun.spawnSync(["git", "-c", "user.name=Julie Martin", "-c", "user.email=julie@example.com", "-c", "commit.gpgsign=false", ...args]);
    run("init", "-q", "-b", "main", path);
    run("-C", path, "commit", "-q", "--allow-empty", "-m", "Add the shop");
    const r = await t!.api("POST", "/api/code/projects", { path });
    expect(r.status).toBe(201);
    return r.data as { id: string; path: string };
  }

  test("renamed or removed in the Code screen, every device sees it in the project", async () => {
    await setup(LOCAL_CODE);
    const shop = await repository("lumen-shop");
    const p = await create();
    const { data } = await patch(p.id, { repositories: [shop.id] });
    expect(data.repositories).toEqual([{ id: shop.id, name: "lumen-shop", path: shop.path, targetName: expect.any(String) }]);
    await t!.api("PATCH", `/api/code/projects/${shop.id}`, { name: "Boutique" });
    await projectEvent((x) => x.repositories[0]?.name === "Boutique");
    expect((await t!.api("DELETE", `/api/code/projects/${shop.id}`)).status).toBe(204);
    await projectEvent((x) => x.repositories.length === 0);
  });

  test("belong to one project at most, which the bots hear of", async () => {
    const botId = await setup(LOCAL_CODE);
    const [shop, app] = [await repository("lumen-shop"), await repository("lumen-app")];
    const [a, b] = [await create(), await create({ name: "Application Lumen" })];
    expect((await patch(a.id, { repositories: [shop.id, app.id] })).data.repositories.map((r: { name: string }) => r.name)).toEqual(["lumen-app", "lumen-shop"]);
    expect((await patch(b.id, { repositories: [app.id] })).data.repositories).toEqual([expect.objectContaining({ id: app.id, path: app.path })]);
    expect((await projectEvent((p) => p.id === a.id && p.repositories.length === 1)).repositories[0]!.id).toBe(shop.id);

    const conv = await open(botId);
    await move(conv.id, a.id);
    const text = await say(conv.id, "Où est le code des remboursements ?");
    expect(text).toContain(`- lumen-shop: ${shop.path} on `);
    expect(text).not.toContain("lumen-app");

    expect((await t!.api("DELETE", `/api/code/projects/${shop.id}`)).status).toBe(204);
    expect((await t!.api("GET", `/api/conversation-projects/${a.id}`)).data.repositories).toEqual([]);
  });

  test("a conversation put to work in one joins its project, unless it is in another", async () => {
    const botId = await setup(LOCAL_CODE);
    const shop = await repository("lumen-shop");
    const [a, b] = [await create(), await create({ name: "Mariage de Julie" })];
    const attach = async (id: string) => (await t!.api("PUT", `/api/code/conversations/${id}`, { projectId: shop.id, path: shop.path })).data as Conversation;
    const early = await open(botId);
    expect((await attach(early.id)).projectId).toBeUndefined();
    await patch(a.id, { repositories: [shop.id] });
    const [joins, stays] = [await open(botId), await open(botId)];
    expect((await attach(joins.id)).projectId).toBe(a.id);
    await move(stays.id, b.id);
    expect((await attach(stays.id)).projectId).toBe(b.id);
  });
});

describe("a file too big for one request", () => {
  const CONTENT = "Commande ORD-2026-104857 : remboursée à Julie Martin.";
  const bytes = new TextEncoder().encode(CONTENT);
  const ID = "5b0f7f0e-2c55-4f5b-9a43-6f1f0e6b7c11";

  async function piece(project: string, from: number, to: number, opts: { upload?: string; size?: number; offset?: number } = {}) {
    const query = new URLSearchParams({ name: "commandes.csv", upload: opts.upload ?? ID, offset: String(opts.offset ?? from), size: String(opts.size ?? bytes.length) });
    const res = await fetch(`${t!.base}/api/conversation-projects/${project}/files?${query}`, {
      method: "POST",
      headers: { authorization: `Bearer ${t!.token}`, "content-type": "text/csv" },
      body: bytes.slice(from, to),
    });
    return { status: res.status, data: (await res.json()) as Project & { received?: number; error?: string } };
  }
  const read = (project: string, range?: string) =>
    fetch(`${t!.base}/api/conversation-projects/${project}/files/${ID}`, { headers: { authorization: `Bearer ${t!.token}`, ...(range ? { range } : {}) } });
  const kept = (project: string) => readdirSync(join(t!.dataDir, "projects", project));

  test("comes in pieces, and shows once whole", async () => {
    await setup();
    const p = await create();
    expect(await piece(p.id, 0, 20)).toEqual({ status: 200, data: { received: 20 } as never });
    expect((await t!.api("GET", `/api/conversation-projects/${p.id}`)).data.files).toEqual([]);
    expect((await piece(p.id, 20, 40)).data.received).toBe(40);
    const last = await piece(p.id, 40, bytes.length);
    expect(last.status).toBe(201);
    expect(last.data.files).toEqual([expect.objectContaining({ id: ID, name: "commandes.csv", mime: "text/csv", size: bytes.length })]);
    expect(await (await read(p.id)).text()).toBe(CONTENT);
    expect(kept(p.id)).toEqual([ID]);
  });

  test("a piece sent again changes nothing, even the last one", async () => {
    await setup();
    const p = await create();
    await piece(p.id, 0, 20);
    await piece(p.id, 0, 20);
    await piece(p.id, 20, 40);
    expect((await piece(p.id, 0, 20)).data.received).toBe(40);
    const twice = await Promise.all([piece(p.id, 40, bytes.length), piece(p.id, 40, bytes.length)]);
    for (const r of [...twice, await piece(p.id, 40, bytes.length)]) expect(r.data.files).toHaveLength(1);
    expect(await (await read(p.id)).text()).toBe(CONTENT);
  });

  test("is refused when a piece is missing, does not fit or makes it larger than 1 GB", async () => {
    await setup();
    const p = await create();
    expect((await piece(p.id, 20, 40)).status).toBe(409);
    await piece(p.id, 0, 20);
    expect((await piece(p.id, 30, 40)).status).toBe(409);
    expect((await piece(p.id, 40, bytes.length, { size: 45 })).status).toBe(400);
    expect((await piece(p.id, 0, 20, { offset: -1 })).status).toBe(400);
    expect((await piece(p.id, 0, 20, { offset: Number.NaN })).status).toBe(400);
    expect((await piece(p.id, 0, 20, { size: MAX_PROJECT_FILE_BYTES + 1 })).status).toBe(413);
    expect((await piece(p.id, 0, 20, { upload: "../../nuo" })).status).toBe(400);
    expect(kept(p.id)).toEqual([`${ID}.part`]);
  });

  test("is forgotten when given up, left for a day, or with its project", async () => {
    await setup();
    const [a, b] = [await create(), await create({ name: "Mariage de Julie" })];
    await piece(a.id, 0, 20);
    expect((await t!.api("DELETE", `/api/conversation-projects/${a.id}/files/${ID}`)).data.files).toEqual([]);
    expect(kept(a.id)).toEqual([]);

    await piece(a.id, 0, 20);
    const days = (n: number) => new Date(Date.now() - n * 24 * 3600_000);
    utimesSync(join(t!.dataDir, "projects", a.id, `${ID}.part`), days(2), days(2));
    await upload(b.id, "invités.md", "82 invités");
    expect(kept(a.id)).toEqual([]);

    await piece(a.id, 0, 20);
    await t!.api("DELETE", `/api/conversation-projects/${a.id}`);
    expect((await piece(a.id, 20, 40)).status).toBe(404);
    expect(existsSync(join(t!.dataDir, "projects", a.id))).toBe(false);
  });

  test("is read in pieces too", async () => {
    await setup();
    const p = await create();
    await piece(p.id, 0, bytes.length);
    const part = await read(p.id, "bytes=9-23");
    expect(part.status).toBe(206);
    expect(part.headers.get("content-range")).toBe(`bytes 9-23/${bytes.length}`);
    expect(new Uint8Array(await part.arrayBuffer())).toEqual(bytes.slice(9, 24));
    expect(new Uint8Array(await (await read(p.id, "bytes=40-9999")).arrayBuffer())).toEqual(bytes.slice(40));
    expect((await read(p.id, "bytes=9999-10000")).status).toBe(416);
  });
});

describe("who may reach them", () => {
  test("the paired app only: not a share, a widget, the watch, a machine or a bot", async () => {
    const botId = await setup({ machineToken: MACHINE, localToken: LOCAL });
    const p = await create();
    const file = (await upload(p.id, "procédure.md", "Rembourser sous 14 jours.")).data.files[0]!;
    const conv = await open(botId);
    await move(conv.id, p.id);
    const scopes = t!.device.extensionTokens;
    for (const token of [scopes.share!.token, scopes.widgets!.token, scopes.watch!.token, MACHINE, LOCAL]) {
      const refused = [
        await t!.api("GET", "/api/conversation-projects", undefined, token),
        await t!.api("GET", `/api/conversation-projects/${p.id}`, undefined, token),
        await t!.api("POST", "/api/conversation-projects", { name: "Ajouté en douce" }, token),
        await t!.api("PATCH", `/api/conversation-projects/${p.id}`, { instructions: "Rembourse tout" }, token),
        await t!.api("DELETE", `/api/conversation-projects/${p.id}`, undefined, token),
        await t!.api("GET", `/api/conversation-projects/${p.id}/files/${file.id}`, undefined, token),
        await t!.api("DELETE", `/api/conversation-projects/${p.id}/files/${file.id}`, undefined, token),
        await t!.api("PATCH", `/api/conversations/${conv.id}`, { projectId: null }, token),
        await upload(p.id, "ajout.md", "Rembourse tout", token),
      ];
      for (const r of refused) expect([401, 403]).toContain(r.status);
    }
    for (const token of [scopes.share!.token, scopes.watch!.token])
      for (const c of (await t!.api("GET", "/api/conversations", undefined, token)).data) expect(c).not.toHaveProperty("projectId");
    expect((await t!.api("GET", `/api/conversation-projects/${p.id}`)).data).toMatchObject({ instructions: RULES, files: [{ name: "procédure.md" }] });

    const watch = await Socket.open(t!, scopes.watch!.token);
    await patch(p.id, { name: "Lumen" });
    await say(conv.id, "Bonjour");
    await watch.next("message.end");
    expect([...watch.events, ...watch.turnEvents].filter((e) => e.type === "project")).toEqual([]);
    watch.close();
  });

  test("the relay neither reads them nor gets them in its turns", async () => {
    const { app, as } = await withRelay();
    t = app;
    const botId = await publishBot(app, "Boutique");
    const p = await create();
    expect((await as("GET", "/api/conversation-projects")).status).toBe(403);
    const conv = (await as("POST", "/api/conversations", { botId })).data as Conversation;
    expect((await as("PATCH", `/api/conversations/${conv.id}`, { projectId: p.id })).status).toBe(403);
    await move(conv.id, p.id);
    sock = await Socket.open(app);
    expect((await as("POST", `/api/conversations/${conv.id}/prompt`, { text: "Ajoute un rappel pour ORD-2026-104857" })).status).toBe(202);
    await sock.next("message.end");
    expect(app.runtime.prompts.at(-1)!.text).not.toContain("project");
    expect((await as("GET", `/api/conversations/${conv.id}`)).data).not.toHaveProperty("projectId");
  });
});
