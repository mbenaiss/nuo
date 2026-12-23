import { afterEach, describe, expect, test } from "bun:test";
import { chmodSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { actionMessage } from "../src/auth/service";
import { connectCard } from "../src/google/accounts";
import { trackerFromEnv } from "../src/scan/tracking";
import { liveTranscriptionFromEnv } from "../src/transcription/service";
import { stepUp, startTestApp, type TestApp } from "./helpers";

const ENV = `# Nuo gateway
NUO_PORT=8790
NUO_BOOKING_OWNER="Alex Morgan"
# NUO_SNCF_API_KEY=
NUO_LAPOSTE_OKAPI_KEY=okapi_fixture_7Hq2
`;

let t: TestApp | undefined;
let dir: string | undefined;
afterEach(async () => {
  await t?.close();
  t = undefined;
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = undefined;
});

async function newActionKey() {
  const keys = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const spki = Buffer.from(await crypto.subtle.exportKey("spki", keys.publicKey)).toString("base64");
  const sign = async (message: string) => Buffer.from(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, keys.privateKey, new TextEncoder().encode(message))).toString("base64");
  return { spki, sign };
}

/** The env file as installed: ~/nuo/config/env, a link to ~/.secrets/nuo.env (mode 600). */
async function withConnectors(o: { envFile?: boolean; google?: boolean } = {}) {
  dir = mkdtempSync(join(tmpdir(), "nuo-connectors-"));
  mkdirSync(join(dir, ".secrets"), { mode: 0o700 });
  const real = join(dir, ".secrets", "nuo.env");
  writeFileSync(real, ENV);
  chmodSync(real, 0o600);
  const link = join(dir, "env");
  symlinkSync(real, link);
  const env: Record<string, string | undefined> = { NUO_LAPOSTE_OKAPI_KEY: "okapi_fixture_7Hq2", ...(o.google ? { NUO_BOOKING_BASE_URL: "https://rdv.example.com" } : {}) };
  const changed: string[][] = [];
  t = await startTestApp({
    connectors: { envFile: o.envFile === false ? undefined : link, env, onChange: (keys) => changed.push(keys) },
    ...(o.google ? { google: { redirectUri: "https://rdv.example.com/oauth/google/callback" } } : {}),
  });
  const app = t;
  const key = await newActionKey();
  expect((await app.api("POST", "/api/auth/action-key", { publicKey: key.spki }, await stepUp(app.api, app.device))).status).toBe(200);
  /** As the app sends it: a nonce, then the Face ID key's signature of that exact request. */
  const call = async (method: string, path: string, body?: unknown, x: { noSignature?: boolean } = {}) => {
    const text = body === undefined ? "" : JSON.stringify(body);
    const { data: c } = await app.api("GET", "/api/auth/challenge", undefined, "");
    const signature = await key.sign(actionMessage(app.device.id, c.nonce, method, path, text));
    const res = await fetch(app.base + path, {
      method,
      headers: {
        "content-type": "application/json",
        "accept-language": "fr-FR",
        authorization: `Bearer ${app.device.accessToken}`,
        ...(x.noSignature ? {} : { "x-nuo-action-nonce": c.nonce, "x-nuo-action-signature": signature }),
      },
      body: method === "DELETE" ? undefined : text,
    });
    const out = await res.text();
    return { status: res.status, data: out ? JSON.parse(out) : undefined };
  };
  const list = async () => (await app.api("GET", "/api/connectors", undefined, app.device.accessToken)).data;
  return { t: app, env, changed, call, list, read: () => readFileSync(real, "utf8"), real };
}

describe("connectors", () => {
  test("the list says what is connected, never a value", async () => {
    const c = await withConnectors();
    const out = await c.list();
    expect(out.editable).toBe(true);
    expect(out.connectors.map((x: { id: string }) => x.id)).toEqual(["google", "transcription", "flights", "trains", "parcels", "cosmetics", "vigie"]);
    const trains = out.connectors.find((x: { id: string }) => x.id === "trains");
    expect(trains).toMatchObject({ connected: false, keyUrl: expect.stringContaining("sncf"), fields: [{ key: "NUO_SNCF_API_KEY", secret: true, optional: false, set: false }] });
    expect(out.connectors.find((x: { id: string }) => x.id === "google").connected).toBe(false);
    expect(JSON.stringify(out)).not.toContain("okapi_fixture_7Hq2");
  });

  test("a key saved from the app lands in the env file and works at once", async () => {
    const c = await withConnectors();
    const saved = await c.call("PUT", "/api/connectors/trains", { values: { NUO_SNCF_API_KEY: "sncf_fixture_3e9b1c" } });
    expect(saved.status).toBe(200);
    expect(saved.data).toMatchObject({ id: "trains", connected: true, title: "Statut des trains (SNCF)" });
    expect(JSON.stringify(saved.data)).not.toContain("sncf_fixture_3e9b1c");
    // The commented line is taken over; every other line, comment and quote stays as it was.
    expect(c.read()).toBe(ENV.replace("# NUO_SNCF_API_KEY=\n", "# NUO_SNCF_API_KEY=\n") + "NUO_SNCF_API_KEY=sncf_fixture_3e9b1c\n");
    expect(statSync(c.real).mode & 0o777).toBe(0o600);
    expect(c.env.NUO_SNCF_API_KEY).toBe("sncf_fixture_3e9b1c");
    expect(c.changed).toEqual([["NUO_SNCF_API_KEY"]]);
    const events = c.t.app.auth.events().filter((e) => e.type === "connector_update");
    expect(events.map((e) => [e.ok, e.detail])).toEqual([[true, "trains: NUO_SNCF_API_KEY"]]);
    expect(JSON.stringify(c.t.app.auth.events(500))).not.toContain("sncf_fixture_3e9b1c");
    expect(c.t.pusher.sent.some((p) => JSON.stringify(p.payload).includes("Statut des trains (SNCF)"))).toBe(true);
  });

  test("a change needs the device's Face ID signature", async () => {
    const c = await withConnectors();
    const unsigned = await c.call("PUT", "/api/connectors/trains", { values: { NUO_SNCF_API_KEY: "sncf_fixture_3e9b1c" } }, { noSignature: true });
    expect(unsigned.status).toBe(403);
    expect(c.read()).toBe(ENV);
    expect(c.env.NUO_SNCF_API_KEY).toBeUndefined();
  });

  test("wrong values, unknown fields and other variables are refused as a whole", async () => {
    const c = await withConnectors();
    expect((await c.call("PUT", "/api/connectors/trains", { values: { NUO_SNCF_API_KEY: "abc def; rm -rf" } })).status).toBe(400);
    expect((await c.call("PUT", "/api/connectors/trains", { values: { NUO_SNCF_API_KEY: "sncf_fixture_3e9b1c", PATH: "/tmp" } })).status).toBe(400);
    expect((await c.call("PUT", "/api/connectors/trains", { values: { NUO_PUBLIC_URL: "https://evil.example.com" } })).status).toBe(400);
    expect((await c.call("PUT", "/api/connectors/trains", { values: { NUO_SNCF_API_KEY: "" } })).status).toBe(400);
    expect((await c.call("PUT", "/api/connectors/nuo-env", { values: { NUO_SNCF_API_KEY: "sncf_fixture_3e9b1c" } })).status).toBe(404);
    expect(c.read()).toBe(ENV);
    expect(c.changed).toEqual([]);
  });

  test("optional keys: one is enough, an empty one is removed, removing the connector clears them all", async () => {
    const c = await withConnectors();
    expect((await c.call("PUT", "/api/connectors/parcels", { values: { NUO_SHIP24_API_KEY: "ship24_fixture_A1b2" } })).data.connected).toBe(true);
    expect((await c.call("PUT", "/api/connectors/parcels", { values: { NUO_SEVENTEENTRACK_API_KEY: "track17_fixture_C3d4", NUO_SHIP24_API_KEY: "" } })).status).toBe(200);
    expect(c.read()).not.toContain("NUO_SHIP24_API_KEY");
    expect(c.read()).toContain("NUO_SEVENTEENTRACK_API_KEY=track17_fixture_C3d4");
    const cleared = await c.call("DELETE", "/api/connectors/parcels");
    expect(cleared.status).toBe(200);
    expect(cleared.data.connected).toBe(false);
    expect(c.read()).toBe(ENV);
    expect(c.env.NUO_SEVENTEENTRACK_API_KEY).toBeUndefined();
  });

  test("a Google client set from the app lets accounts connect without a restart", async () => {
    const c = await withConnectors({ google: true });
    expect((await c.t.api("GET", "/api/google/accounts", undefined, c.t.device.accessToken)).data.configured).toBe(false);
    const google = (await c.list()).connectors.find((x: { id: string }) => x.id === "google");
    expect(google.redirectUri).toBe("https://rdv.example.com/oauth/google/callback");
    const saved = await c.call("PUT", "/api/connectors/google", { values: { GOOGLE_OAUTH_CLIENT_ID: "1234-abc.apps.googleusercontent.com", GOOGLE_OAUTH_CLIENT_SECRET: "GOCSPX-fixture_9z" } });
    expect(saved.data.connected).toBe(true);
    expect((await c.t.api("GET", "/api/google/accounts", undefined, c.t.device.accessToken)).data.configured).toBe(true);
    const start = await c.t.api("POST", "/api/google/connect", { services: ["gmail"] }, c.t.device.accessToken);
    expect(start.status).toBe(200);
    expect(start.data.url).toContain("client_id=1234-abc.apps.googleusercontent.com");
  });

  test("without an env file the keys are read-only", async () => {
    const c = await withConnectors({ envFile: false });
    expect((await c.list()).editable).toBe(false);
    expect((await c.call("PUT", "/api/connectors/trains", { values: { NUO_SNCF_API_KEY: "sncf_fixture_3e9b1c" } })).status).toBe(409);
  });
});

describe("connect card", () => {
  test("a missing Google service gives the bot the card to answer with", async () => {
    expect(connectCard("gmail")).toContain('`::connect {"service":"gmail"}`');
    expect(connectCard("calendar", "alex@example.com")).toContain('::connect {"service":"calendar","account":"alex@example.com"}');
    t = await startTestApp({ localToken: "local-secret" });
    const res = await fetch(`${t.base}/api/google/tools/gmail_search`, { method: "POST", headers: { authorization: "Bearer local-secret", "content-type": "application/json" }, body: JSON.stringify({ query: "is:unread" }) });
    expect(res.status).toBe(404);
    expect((await res.json()).error).toContain('::connect {"service":"gmail"}');
  });
});

describe("keys applied without a restart", () => {
  test("dictation starts working once its key is set", () => {
    const env: Record<string, string | undefined> = {};
    const live = liveTranscriptionFromEnv(env);
    expect(live.service.available).toBe(false);
    env.NUO_ELEVENLABS_API_KEY = "el_fixture_5Tg8";
    live.reload();
    expect(live.service.available).toBe(true);
    expect(live.service.info().provider).toBe("elevenlabs");
  });

  test("the parcel chain takes the trackers of the new keys", () => {
    const chain = trackerFromEnv({}, fetch);
    expect(chain.configured).toBe(true);
    const before = (chain as unknown as { trackers: unknown[] }).trackers.length;
    chain.adopt(trackerFromEnv({ NUO_SHIP24_API_KEY: "ship24_fixture_A1b2" }, fetch));
    expect((chain as unknown as { trackers: unknown[] }).trackers.length).toBe(before + 1);
  });
});
