import { afterEach, describe, expect, test } from "bun:test";
import { createPusher, pushRelaySettingFromEnv, RelayTransport, TransportPusher, type PushRequest, type PushResult, type PushTransport } from "../src/push/apns";
import { PushRelaySite, relayHostsFromEnv } from "../src/push/relay";
import type { Device } from "../src/store/store";
import { startTestApp, type TestApp } from "./helpers";

const IPHONE_TOKEN = "7c1f3b9a2e4d6f8091a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f7081";
const ACTIVITY_TOKEN = "80f2a4c6e8b0d1f3a5c7e9b1d3f5a7c9e1b3d5f7a9c1e3b5d7f9a1c3e5b7d9f1a3c5e7b9d1";
const julieIphone: Device = { id: "dev-julie-iphone", name: "iPhone de Julie", apnsToken: IPHONE_TOKEN, apnsEnv: "production" };

class FakeApns implements PushTransport {
  sent: PushRequest[] = [];
  constructor(private verdict: PushResult = { ok: true, invalid: false, status: 200, reason: "" }) {}
  async deliver(r: PushRequest): Promise<PushResult> {
    this.sent.push(r);
    return this.verdict;
  }
  close() {}
}

function relayRequest(body: unknown, path = "/v1/push"): Request {
  return new Request(`https://nuo-push.example.com${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
}

const answer: PushRequest = { environment: "production", token: IPHONE_TOKEN, type: "alert", priority: "10", body: { aps: { alert: { title: "Coach", body: "Ta séance de demain est prête." } } } };

describe("relay settings", () => {
  test("empty follows each app's relay, a URL replaces it, off turns it off", () => {
    expect(pushRelaySettingFromEnv({})).toBeUndefined();
    expect(pushRelaySettingFromEnv({ NUO_PUSH_RELAY_URL: "https://push.lumenstudio.fr/" })).toBe("https://push.lumenstudio.fr");
    expect(pushRelaySettingFromEnv({ NUO_PUSH_RELAY_URL: "off" })).toBe("off");
  });

  test("relay hostnames are read as a lower-case list", () => {
    expect([...relayHostsFromEnv({ NUO_PUSH_RELAY_HOSTS: " Push.Lumenstudio.fr , " })]).toEqual(["push.lumenstudio.fr"]);
  });
});

describe("createPusher without an APNs key", () => {
  const recorder = () => {
    const urls: string[] = [];
    const fetchFn = (async (input: RequestInfo | URL) => {
      urls.push(String(input));
      return new Response(JSON.stringify({ ok: true, invalid: false, status: 200, reason: "" }));
    }) as unknown as typeof fetch;
    return { urls, fetchFn };
  };
  const storeApp: Device = { ...julieIphone, pushRelay: "https://push.lumenstudio.fr" };
  const ownBuild: Device = { ...julieIphone, id: "dev-julie-ipad", name: "iPad de Julie" };

  test("uses the relay each app names, and sends nothing for an app that names none", async () => {
    const { urls, fetchFn } = recorder();
    const pusher = createPusher(undefined, () => {}, undefined, fetchFn);
    expect(await pusher.sendBackground(storeApp, {})).toBe(true);
    expect(await pusher.sendBackground(ownBuild, {})).toBe(false);
    expect(await pusher.sendLiveActivity({ pushToken: ACTIVITY_TOKEN, environment: "production", relay: "https://push.lumenstudio.fr" }, { event: "end", contentState: {} })).toBe(true);
    expect(urls).toEqual(["https://push.lumenstudio.fr/v1/push", "https://push.lumenstudio.fr/v1/push"]);
  });

  test("NUO_PUSH_RELAY_URL replaces the app's relay, and off sends nothing", async () => {
    const custom = recorder();
    await createPusher(undefined, () => {}, "https://relais.atelier-martin.fr", custom.fetchFn).sendBackground(storeApp, {});
    expect(custom.urls).toEqual(["https://relais.atelier-martin.fr/v1/push"]);
    const off = recorder();
    expect(await createPusher(undefined, () => {}, "off", off.fetchFn).sendBackground(storeApp, {})).toBe(false);
    expect(off.urls).toEqual([]);
  });
});

describe("POST /api/devices", () => {
  let t: TestApp | undefined;
  afterEach(async () => {
    await t?.close();
    t = undefined;
  });

  test("keeps the relay the app names with its token, and refuses anything but an https URL", async () => {
    t = await startTestApp();
    const ok = await t.api("POST", "/api/devices", { apnsToken: IPHONE_TOKEN, environment: "production", pushRelay: "https://push.lumenstudio.fr/" });
    expect(ok.status).toBe(204);
    expect(t.app.store.devices().find((d) => d.id === t!.device.id)?.pushRelay).toBe("https://push.lumenstudio.fr");
    for (const pushRelay of ["http://push.lumenstudio.fr", "https://user:secret@push.lumenstudio.fr", "push.lumenstudio.fr", 42]) {
      expect((await t.api("POST", "/api/devices", { apnsToken: IPHONE_TOKEN, environment: "production", pushRelay })).status).toBe(400);
    }
    await t.api("POST", "/api/devices", { apnsToken: IPHONE_TOKEN, environment: "development" });
    expect(t.app.store.devices().find((d) => d.id === t!.device.id)?.pushRelay).toBeUndefined();
  });
});

describe("TransportPusher", () => {
  test("an answer is an alert at priority 10, collapsed with the app's local notification", async () => {
    const apns = new FakeApns();
    await new TransportPusher(() => apns, () => {}).send(julieIphone, {
      title: "Coach",
      body: "Ta séance de demain est prête.",
      destination: { kind: "conversation", id: "c-coach-run", botId: "coach" },
      botId: "coach",
      conversationId: "c-coach-run",
      messageId: "msg-2026-11-28-0915",
    });
    expect(apns.sent).toHaveLength(1);
    expect(apns.sent[0]).toMatchObject({ environment: "production", token: IPHONE_TOKEN, type: "alert", priority: "10", collapseId: "msg-2026-11-28-0915" });
    expect(apns.sent[0]!.body).toMatchObject({ conversationId: "c-coach-run", aps: { alert: { title: "Coach" } } });
  });

  test("a background wake goes at priority 5 and a dead token is forgotten", async () => {
    const apns = new FakeApns({ ok: false, invalid: true, status: 410, reason: "Unregistered" });
    const forgotten: string[] = [];
    const ok = await new TransportPusher(() => apns, (id) => forgotten.push(id)).sendBackground(julieIphone, { deviceRequest: "health.steps" });
    expect(ok).toBe(false);
    expect(apns.sent[0]).toMatchObject({ type: "background", priority: "5", body: { aps: { "content-available": 1 }, deviceRequest: "health.steps" } });
    expect(forgotten).toEqual(["dev-julie-iphone"]);
  });

  test("a Live Activity update is its own push type", async () => {
    const apns = new FakeApns();
    await new TransportPusher(() => apns, () => {}).sendLiveActivity({ pushToken: ACTIVITY_TOKEN, environment: "development" }, { event: "update", contentState: { status: "Rédige la réponse" } });
    expect(apns.sent[0]).toMatchObject({ environment: "development", token: ACTIVITY_TOKEN, type: "liveactivity", priority: "5" });
  });

  test("without a key nor a relay, nothing is sent", async () => {
    const pusher = createPusher(undefined, () => {});
    expect(await pusher.sendBackground(julieIphone, {})).toBe(false);
  });
});

describe("PushRelaySite", () => {
  const site = (apns = new FakeApns(), limits = {}) => ({ apns, site: new PushRelaySite(apns, { hosts: new Set(["nuo-push.example.com"]), limits }) });

  test("forwards a valid push and answers with APNs' verdict", async () => {
    const { apns, site: relay } = site(new FakeApns({ ok: false, invalid: true, status: 400, reason: "BadDeviceToken" }));
    const res = await relay.handle(relayRequest(answer), "/v1/push", "203.0.113.7");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: false, invalid: true, status: 400, reason: "BadDeviceToken" });
    expect(apns.sent).toEqual([answer]);
  });

  test("the caller cannot choose the topic: only the fields of a push are kept", async () => {
    const { apns, site: relay } = site();
    await relay.handle(relayRequest({ ...answer, topic: "com.example.other", "apns-topic": "com.example.other" }), "/v1/push", "203.0.113.7");
    expect(Object.keys(apns.sent[0]!).sort()).toEqual(["body", "environment", "priority", "token", "type"]);
  });

  test("refuses anything that is not a push of the apps", async () => {
    const { apns, site: relay } = site();
    const refused = [
      { ...answer, token: "not-a-device-token" },
      { ...answer, environment: "staging" },
      { ...answer, type: "voip" },
      { ...answer, type: "background", priority: "10" },
      { ...answer, body: "Ta séance est prête" },
      { ...answer, collapseId: "x".repeat(65) },
    ];
    for (const body of refused) expect((await relay.handle(relayRequest(body), "/v1/push", "203.0.113.7")).status).toBe(400);
    expect((await relay.handle(relayRequest(answer, "/api/bots"), "/api/bots", "203.0.113.7")).status).toBe(404);
    expect((await relay.handle(new Request("https://nuo-push.example.com/v1/push"), "/v1/push", "203.0.113.7")).status).toBe(404);
    expect(apns.sent).toEqual([]);
  });

  test("a payload over the 4 KB APNs accepts is refused", async () => {
    const { apns, site: relay } = site();
    const big = { ...answer, body: { aps: { alert: { title: "Compte rendu", body: "Point client Julie Martin. ".repeat(200) } } } };
    expect((await relay.handle(relayRequest(big), "/v1/push", "203.0.113.7")).status).toBe(413);
    expect(apns.sent).toEqual([]);
  });

  test("each device token and each address is rate limited", async () => {
    const { apns, site: relay } = site(new FakeApns(), { perToken: 2, perIp: 3 });
    const statuses: number[] = [];
    for (let i = 0; i < 3; i++) statuses.push((await relay.handle(relayRequest(answer), "/v1/push", "203.0.113.7")).status);
    expect(statuses).toEqual([200, 200, 429]);
    const other = { ...answer, token: IPHONE_TOKEN.replace(/^7c/, "7d") };
    expect((await relay.handle(relayRequest(other), "/v1/push", "203.0.113.7")).status).toBe(429);
    expect((await relay.handle(relayRequest(other), "/v1/push", "198.51.100.23")).status).toBe(200);
    expect(apns.sent).toHaveLength(3);
  });

  test("a gateway without an APNs key relays nothing", () => {
    expect(new PushRelaySite(undefined, { hosts: new Set(["nuo-push.example.com"]) }).hosts.size).toBe(0);
  });
});

describe("RelayTransport", () => {
  test("a gateway's push reaches APNs through the relay and comes back with the verdict", async () => {
    const apns = new FakeApns({ ok: false, invalid: true, status: 410, reason: "Unregistered" });
    const relay = new PushRelaySite(apns, { hosts: new Set(["nuo-push.example.com"]) });
    const calls: string[] = [];
    const transport = new RelayTransport("https://nuo-push.example.com", (async (input: RequestInfo | URL, init?: RequestInit) => {
      const req = new Request(input, init);
      calls.push(req.url);
      return relay.handle(req, new URL(req.url).pathname, "203.0.113.7");
    }) as typeof fetch);
    const forgotten: string[] = [];
    await new TransportPusher(() => transport, (id) => forgotten.push(id)).send(julieIphone, { title: "Rappel", body: "Déposer le colis ORD-2026-104857", destination: { kind: "reminder", id: "rem-colis" } });
    expect(calls).toEqual(["https://nuo-push.example.com/v1/push"]);
    expect(apns.sent[0]).toMatchObject({ token: IPHONE_TOKEN, type: "alert" });
    expect(forgotten).toEqual(["dev-julie-iphone"]);
  });

  test("an unreachable or refusing relay never makes a token look dead", async () => {
    const down = new RelayTransport("https://nuo-push.example.com", (async () => {
      throw new Error("connect ECONNREFUSED");
    }) as unknown as typeof fetch);
    expect(await down.deliver(answer, "iPhone de Julie")).toEqual({ ok: false, invalid: false, status: 0, reason: "relay unreachable" });
    const limited = new RelayTransport("https://nuo-push.example.com", (async () => new Response(JSON.stringify({ ok: false, invalid: true, reason: "too many requests" }), { status: 429 })) as unknown as typeof fetch);
    expect(await limited.deliver(answer, "iPhone de Julie")).toMatchObject({ ok: false, invalid: false });
  });
});
