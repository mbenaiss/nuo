import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { offeredRules, ruleFor, validateToolRules } from "../src/bots/tool-rules";
import { botConfig, Socket, startTestApp, type TestApp } from "./helpers";

let t: TestApp;
let sock: Socket | undefined;
afterEach(async () => {
  sock?.close();
  sock = undefined;
  await t?.close();
});

/** A published bot with a pending draft: a rule must land on both without publishing the draft. */
async function setup() {
  t = await startTestApp();
  const bot = (await t.api("POST", "/api/bots", { name: "Assistant" })).data;
  await t.api("PUT", `/api/bots/${bot.id}/draft`, botConfig({ name: "Assistant" }));
  await t.api("POST", `/api/bots/${bot.id}/publish`, {});
  await t.api("PUT", `/api/bots/${bot.id}/draft`, botConfig({ name: "Assistant", instructions: "Réponds en tutoyant." }));
  const conv = (await t.api("POST", "/api/conversations", { botId: bot.id })).data;
  sock = await Socket.open(t);
  return { botId: bot.id as string, conv, sock };
}

const rulesOf = async (botId: string) => {
  const bot = (await t.api("GET", `/api/bots/${botId}`)).data;
  return { published: bot.published?.config.toolRules, draft: bot.draft?.toolRules };
};

describe("tool rules", () => {
  test("a card offers to remember its tool, and « Toujours » spares the next card", async () => {
    const { botId, conv, sock } = await setup();
    sock.send({ type: "prompt", conversationId: conv.id, text: 'Trouve la facture EDF : call:nuo/gmail_search{"query":"from:edf.fr facture"}' });
    const req = await sock.next("permission.request");
    expect(req).toMatchObject({ tool: "nuo/gmail_search", rules: ["allow", "block"] });
    expect(t.app.runner.snapshots(conv.id)[0]?.permission).toMatchObject({ requestId: req.requestId, tool: "nuo/gmail_search", rules: ["allow", "block"] });
    sock.send({ type: "permission", requestId: req.requestId, optionId: "allow_always", rule: "allow" });
    await sock.next("message.end");
    // The agent's own « always » would only last its session: the call is allowed once, the rule does the rest.
    expect(sock.events.filter((e) => e.type === "message.delta").map((e) => (e as { text: string }).text).join("")).toBe("gmail_search:allow_once ");
    expect(await rulesOf(botId)).toEqual({ published: { "nuo/gmail_search": "allow" }, draft: { "nuo/gmail_search": "allow" } });
    expect((await t.api("GET", `/api/bots/${botId}`)).data.draft.instructions).toBe("Réponds en tutoyant.");

    sock.events.length = 0;
    sock.send({ type: "prompt", conversationId: conv.id, text: 'Et celle de Free : call:nuo/gmail_search{"query":"from:free.fr facture"}' });
    await sock.next("message.end");
    expect(sock.events.some((e) => e.type === "permission.request")).toBe(false);
    expect(sock.events.find((e) => e.type === "message.delta")).toMatchObject({ text: "gmail_search:allow_once " });
  });

  test("a blocked tool is refused without a card, in a goal turn too", async () => {
    const { botId, conv, sock } = await setup();
    sock.send({ type: "prompt", conversationId: conv.id, text: "Vide le dossier Téléchargements : call:nuo/mac_file_write" });
    const req = await sock.next("permission.request");
    sock.send({ type: "permission", requestId: req.requestId, optionId: "allow_once", rule: "block" });
    await sock.next("message.end");
    expect(sock.events.find((e) => e.type === "message.delta")).toMatchObject({ text: "mac_file_write:reject_once " });
    expect((await rulesOf(botId)).published).toEqual({ "nuo/mac_file_write": "block" });

    sock.events.length = 0;
    sock.send({ type: "prompt", conversationId: conv.id, text: "Range mon bureau : call:nuo/mac_file_write", goal: true });
    await sock.next("message.end");
    expect(sock.events.some((e) => e.type === "permission.request")).toBe(false);
    expect(sock.events.find((e) => e.type === "message.delta")).toMatchObject({ text: "mac_file_write:reject_once " });
  });

  test("what sends, invites or deletes is never allowed for good", async () => {
    const { botId, conv, sock } = await setup();
    sock.send({ type: "prompt", conversationId: conv.id, text: 'Envoie le devis à Julie : call:nuo/gmail_send{"draft_id":"r-4821"} hold' });
    const req = await sock.next("permission.request");
    expect(req).toMatchObject({ tool: "nuo/gmail_send", rules: ["block"] });
    sock.send({ type: "permission", requestId: req.requestId, optionId: "allow_once", rule: "allow" });
    expect((await sock.next("error")).message).toContain("does not offer");
    expect(await rulesOf(botId)).toEqual({ published: undefined, draft: undefined });
    sock.send({ type: "permission", requestId: req.requestId, optionId: "reject_once" });
    await sock.next("message.delta");
    sock.send({ type: "cancel", conversationId: conv.id });
    await sock.next("message.end");
    expect(offeredRules({ server: "nuo", name: "calendar_create", input: { title: "Point chantier", attendees: ["julie.martin@lumen.example"] } })).toEqual(["block"]);
    expect(offeredRules({ server: "nuo", name: "calendar_create", input: { title: "Bloc concentration" } })).toEqual(["allow", "block"]);
    // An allow kept for creating events never covers one that invites people.
    const rules = { "nuo/calendar_create": "allow" } as const;
    expect(ruleFor(rules, { server: "nuo", name: "calendar_create", input: { title: "Bloc concentration" } })).toBe("allow");
    expect(ruleFor(rules, { server: "nuo", name: "calendar_create", input: { title: "Point chantier", attendees: ["karim.haddad@lumen.example"] } })).toBeUndefined();
  });

  test("rules are listed and removed from the bot's settings, and a saved draft does not touch them", async () => {
    const { botId, conv, sock } = await setup();
    sock.send({ type: "prompt", conversationId: conv.id, text: "Cherche le billet Rome : call:nuo/gmail_search" });
    let req = await sock.next("permission.request");
    sock.send({ type: "permission", requestId: req.requestId, optionId: "allow_once", rule: "allow" });
    await sock.next("message.end");
    expect((await t.api("GET", `/api/bots/${botId}/tool-rules`)).data).toEqual({ toolRules: { "nuo/gmail_search": "allow" } });

    // An editor opened before the rule existed saves without it, or with a rule of its own: neither counts.
    const draft = botConfig({ name: "Assistant", toolRules: { "nuo/gmail_send": "allow", Bash: "allow" } });
    expect((await t.api("PUT", `/api/bots/${botId}/draft`, draft)).data.draft.toolRules).toEqual({ "nuo/gmail_search": "allow" });

    expect((await t.api("DELETE", `/api/bots/${botId}/tool-rules/nuo%2Fmac_folders!`)).status).toBe(400);
    const removed = (await t.api("DELETE", `/api/bots/${botId}/tool-rules/nuo/gmail_search`)).data;
    expect(removed.published.config.toolRules).toBeUndefined();
    expect(removed.draft.toolRules).toBeUndefined();
    expect(removed.published.note).toBe("Tool rule: nuo/gmail_search removed");

    sock.events.length = 0;
    sock.send({ type: "prompt", conversationId: conv.id, text: "Et le billet retour : call:nuo/gmail_search" });
    req = await sock.next("permission.request");
    expect(req.tool).toBe("nuo/gmail_search");
    sock.send({ type: "permission", requestId: req.requestId, optionId: "reject_once" });
    await sock.next("message.end");
  });

  test("a relay session ignores the rules and cannot keep one", async () => {
    const { botId, conv, sock } = await setup();
    sock.send({ type: "prompt", conversationId: conv.id, text: "Ajoute le dentiste : call:nuo/apple_event_create" });
    let req = await sock.next("permission.request");
    sock.send({ type: "permission", requestId: req.requestId, optionId: "allow_once", rule: "allow" });
    await sock.next("message.end");
    expect((await rulesOf(botId)).published).toEqual({ "nuo/apple_event_create": "allow" });

    sock.events.length = 0;
    const input = JSON.stringify({ title: "Dentiste", start: "2026-12-03T09:00", end: "2026-12-03T09:30" });
    await t.app.runner.prompt({ conversationId: conv.id, text: `Ajoute le dentiste jeudi : call:nuo/apple_event_create${input}` }, { relay: { deviceId: t.device.id, conversationId: conv.id } });
    req = await sock.next("permission.request");
    expect(req.tool).toBeUndefined();
    expect(req.rules).toBeUndefined();
    sock.send({ type: "permission", requestId: req.requestId, optionId: "reject_once", rule: "block" });
    expect((await sock.next("error")).message).toContain("does not offer");
    sock.send({ type: "permission", requestId: req.requestId, optionId: "reject_once" });
    await sock.next("message.end");
    expect((await rulesOf(botId)).published).toEqual({ "nuo/apple_event_create": "allow" });
  });

  describe("untrusted turns", () => {
    const DEPLOY = 'call:Bash{"command":"make deploy"}';
    const said = (s: Socket) => s.events.flatMap((e) => (e.type === "message.delta" ? [e.text] : [])).join("");
    const asked = (s: Socket) => s.events.filter((e) => e.type === "permission.request").length;

    /** A bot whose `Bash` is always allowed, asked through a prompt nobody typed in the app. */
    async function allowedBash() {
      const s = await setup();
      t.app.bots.setToolRule(s.botId, "Bash", "allow");
      const refuse = async () => {
        const req = await s.sock.next("permission.request");
        expect(req).toMatchObject({ tool: "Bash", rules: ["block"] });
        s.sock.send({ type: "permission", requestId: req.requestId, optionId: "reject_once" });
      };
      return { ...s, refuse, stranger: (text: string, steer = false) => t.app.runner.prompt({ conversationId: s.conv.id, text, steer }, { untrusted: true }) };
    }

    test("a turn of the app queued behind one gets its rules back, in the same session", async () => {
      const { conv, sock, refuse, stranger } = await allowedBash();
      const first = await stranger(`Le déploiement a échoué : ${DEPLOY}`);
      sock.send({ type: "prompt", conversationId: conv.id, text: `Relance-le : ${DEPLOY}` });
      await refuse();
      expect((await first.done).text).toBe("Bash:reject_once ");
      await sock.next("message.end");
      await sock.next("message.end");
      expect(said(sock)).toBe("Bash:reject_once Bash:allow_once ");
      expect(asked(sock)).toBe(1);
      expect(t.runtime.starts).toHaveLength(1);
      expect(t.runtime.starts[0]!.toolRule!({ name: "Bash" })).toBe("allow");
    });

    test("one queued behind a turn of the app does not take its rules away", async () => {
      const { conv, sock, refuse, stranger } = await allowedBash();
      sock.send({ type: "prompt", conversationId: conv.id, text: "slow: compare les trois devis" });
      await sock.next("message.delta");
      const second = await stranger(`Et celui-ci : ${DEPLOY}`);
      expect(t.runtime.starts[0]!.toolRule!({ name: "Bash" })).toBe("allow");
      sock.send({ type: "cancel", conversationId: conv.id });
      await refuse();
      expect((await second.done).text).toBe("Bash:reject_once ");
    });

    test("can keep a block from its card", async () => {
      const { botId, sock, stranger } = await allowedBash();
      const turn = await stranger(DEPLOY);
      const req = await sock.next("permission.request");
      sock.send({ type: "permission", requestId: req.requestId, optionId: "reject_once", rule: "block" });
      await turn.done;
      expect((await rulesOf(botId)).published).toEqual({ Bash: "block" });
    });

    test("an untrusted text passed into a running turn of the app takes its allow rules away", async () => {
      const { conv, sock, refuse, stranger } = await allowedBash();
      t.runtime.steerable = true;
      sock.send({ type: "prompt", conversationId: conv.id, text: `${DEPLOY} hold` });
      await sock.next("message.delta");
      expect(asked(sock)).toBe(0);
      await stranger(`Page partagée : ${DEPLOY}`, true);
      expect(t.runtime.steered).toHaveLength(1);
      await refuse();
      await sock.next("message.delta");
      sock.send({ type: "cancel", conversationId: conv.id });
      await sock.next("message.end");
      expect(said(sock)).toBe("Bash:allow_once Bash:reject_once ");
    });

    test("what the agent does by itself afterwards is held like the turn that started it", async () => {
      const { conv, sock, refuse, stranger } = await allowedBash();
      await (await stranger("Lance la compilation en arrière-plan")).done;
      t.runtime.comeBack(DEPLOY);
      await refuse();
      await sock.next("message.end");
      await sock.next("message.end");

      // Its background work outlives a turn of the app, which keeps its own rules.
      const session = t.runtime.sessions[0] as { awaitsBackground?: boolean };
      session.awaitsBackground = true;
      sock.events.length = 0;
      sock.send({ type: "prompt", conversationId: conv.id, text: DEPLOY });
      await sock.next("message.end");
      expect(asked(sock)).toBe(0);
      t.runtime.comeBack(DEPLOY);
      await refuse();
      await sock.next("message.end");

      session.awaitsBackground = false;
      sock.events.length = 0;
      sock.send({ type: "prompt", conversationId: conv.id, text: "Lance les tests en arrière-plan" });
      await sock.next("message.end");
      t.runtime.comeBack(DEPLOY);
      await sock.next("message.end");
      expect(asked(sock)).toBe(0);
    });

    test("one cut by a restart is started again as untrusted, a turn of the app is not", async () => {
      const { botId, conv, sock, stranger } = await allowedBash();
      const own = (await t.api("POST", "/api/conversations", { botId })).data;
      await stranger("slow: analyse l'alerte de production");
      sock.send({ type: "prompt", conversationId: own.id, text: "slow: résume les 40 factures" });
      await sock.next("message.delta");
      await sock.next("message.delta");
      await t.app.runner.shutdown();
      expect(JSON.parse(t.app.store.getMeta("runner.interrupted")!).sort()).toEqual([conv.id, own.id].sort());
      expect(JSON.parse(t.app.store.getMeta("runner.interruptedUntrusted")!)).toEqual([conv.id]);

      const prompt = spyOn(t.app.runner, "prompt");
      t.app.runner.resumeInterrupted();
      const resumed = Object.fromEntries(prompt.mock.calls.map(([input, o]) => [input.conversationId, o?.untrusted]));
      expect(resumed).toEqual({ [conv.id]: true, [own.id]: false });
      expect(JSON.parse(t.app.store.getMeta("runner.interruptedUntrusted")!)).toEqual([]);
    });
  });

  test("the validator keeps well-formed rules only", () => {
    const errors: string[] = [];
    expect(validateToolRules({ "nuo/gmail_search": "allow", Bash: "block", "notion/pages_search": "allow" }, errors)).toEqual({
      "nuo/gmail_search": "allow",
      Bash: "block",
      "notion/pages_search": "allow",
    });
    expect(errors).toEqual([]);
    validateToolRules({ "nuo/apple_event_delete": "allow", "rm -rf": "block", Edit: "always" }, errors);
    expect(errors).toEqual([
      "nuo/apple_event_delete sends, invites or deletes: it is always confirmed",
      'invalid tool rule key "rm -rf"',
      "tool rule for Edit must be one of allow, block",
    ]);
    const many = Object.fromEntries(Array.from({ length: 150 }, (_, i) => [`notion/outil_${i}`, "block"]));
    const none: string[] = [];
    expect(Object.keys(validateToolRules(many, none) ?? {})).toHaveLength(150);
    expect(none).toEqual([]);
    expect(validateToolRules(["Bash"], errors)).toBeUndefined();
  });
});
