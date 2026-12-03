import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { botConfig, pairDevice, startTestApp, stepUp, type TestApp } from "./helpers";

let t: TestApp | undefined;
afterEach(async () => {
  await t?.close();
  t = undefined;
});

const LOCAL = "local-secret";

/** A real 1 x 1 PNG. */
const PNG = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));

/** Headers of a 512 px picture: all the gateway reads besides the first bytes. */
const jpeg = (side = 512) => Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x4a, 0x46, 0xff, 0xc0, 0x00, 0x11, 0x08, side >> 8, side & 255, side >> 8, side & 255, 0x03, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]);
const webp = (side = 512) => {
  const b = new Uint8Array(30);
  b.set(new TextEncoder().encode("RIFF"), 0);
  b.set(new TextEncoder().encode("WEBPVP8X"), 8);
  b[16] = 10;
  const w = side - 1;
  b.set([w & 255, (w >> 8) & 255, 0, w & 255, (w >> 8) & 255, 0], 24);
  return b;
};
const pngOfSide = (side: number) => {
  const b = new Uint8Array(PNG);
  new DataView(b.buffer).setUint32(16, side);
  new DataView(b.buffer).setUint32(20, side);
  return b;
};

async function upload(app: TestApp, bytes: Uint8Array | string, token = app.token, type = "image/png") {
  const res = await fetch(`${app.base}/api/bot-logos`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": type }, body: bytes });
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : undefined };
}

const mediaFiles = (app: TestApp) => readdirSync(join(app.dataDir, "media")).sort();

async function publishedBot(app: TestApp, over: Record<string, unknown> = {}) {
  const b = (await app.api("POST", "/api/bots", { name: "Voyages" })).data;
  expect((await app.api("PUT", `/api/bots/${b.id}/draft`, botConfig(over))).status).toBe(200);
  expect((await app.api("POST", `/api/bots/${b.id}/publish`, {})).status).toBe(200);
  return b as { id: string; slug: string };
}

describe("uploading a bot logo", () => {
  test("a PNG, a JPEG and a WebP are kept and served to the paired app only", async () => {
    t = await startTestApp();
    for (const [bytes, ext, type] of [
      [PNG, "png", "image/png"],
      [jpeg(), "jpg", "image/jpeg"],
      [webp(), "webp", "image/webp"],
    ] as const) {
      const r = await upload(t, bytes, t.token, type);
      expect(r.status).toBe(201);
      expect(r.data.logo).toMatch(new RegExp(`^logo-[0-9a-f-]{36}\\.${ext}$`));
      const res = await fetch(`${t.base}/api/media/${r.data.logo}`, { headers: { authorization: `Bearer ${t.token}` } });
      expect(res.status).toBe(200);
      expect(new Uint8Array(await res.arrayBuffer())).toEqual(bytes);
      expect((await fetch(`${t.base}/api/media/${r.data.logo}`)).status).toBe(401);
    }
    expect((await upload(t, PNG, "")).status).toBe(401);
  });

  test("the real content decides: SVG, GIF, a renamed file and an empty body are refused", async () => {
    t = await startTestApp();
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><script>alert(1)</script></svg>';
    expect(await upload(t, svg, t.token, "image/png")).toMatchObject({ status: 415 });
    expect(await upload(t, svg, t.token, "image/svg+xml")).toMatchObject({ status: 415 });
    expect(await upload(t, new TextEncoder().encode("GIF89a\x01\x00\x01\x00"), t.token, "image/png")).toMatchObject({ status: 415 });
    expect(await upload(t, new TextEncoder().encode("%PDF-1.7 facture ORD-2026-104857"), t.token, "image/jpeg")).toMatchObject({ status: 415 });
    expect(await upload(t, new Uint8Array(), t.token)).toMatchObject({ status: 400 });
    expect(mediaFiles(t)).toEqual([]);
  });

  test("a file over 1 MB and a picture over 2048 px are refused with a message", async () => {
    t = await startTestApp();
    const big = new Uint8Array(1024 * 1024 + 1);
    big.set(PNG);
    const tooBig = await upload(t, big);
    expect(tooBig.status).toBe(413);
    expect(tooBig.data.error).toContain("1024 KB");
    const wide = await upload(t, pngOfSide(5000));
    expect(wide.status).toBe(413);
    expect(wide.data.error).toContain("5000 x 5000");
    expect((await upload(t, pngOfSide(2048))).status).toBe(201);
    expect(mediaFiles(t)).toHaveLength(1);
  });

  test("a body far over the limit is refused before it is read", async () => {
    t = await startTestApp();
    expect((await upload(t, new Uint8Array(3 * 1024 * 1024))).status).toBe(413);
  });
});

describe("a bot config pointing to its logo", () => {
  test("only an image uploaded as a logo for this profile is accepted", async () => {
    t = await startTestApp();
    const b = (await t.api("POST", "/api/bots", { name: "Voyages" })).data;
    const draft = (logo: unknown) => t!.api("PUT", `/api/bots/${b.id}/draft`, botConfig({ logo }));
    const { logo } = (await upload(t, PNG)).data;
    expect((await draft(logo)).data.draft.logo).toBe(logo);

    for (const bad of ["../../etc/passwd", "logo-../x.png", "/api/media/" + logo, "9b2f3c1e-7d5a-4c8e-9a41-0c2f6e8d1b73.png", "logo-9b2f3c1e-7d5a-4c8e-9a41-0c2f6e8d1b73.png", "https://example.com/avatar.png", 12]) {
      expect((await draft(bad)).status).toBe(400);
    }
    // A picture of a conversation lives in the same folder but is not a logo.
    writeFileSync(join(t.dataDir, "media", "e0c1a3f4-5b6d-4e7f-8a9b-1c2d3e4f5a6b.png"), PNG);
    expect((await draft("e0c1a3f4-5b6d-4e7f-8a9b-1c2d3e4f5a6b.png")).status).toBe(400);
    // A logo file whose content was swapped for something else is not one any more.
    const fake = "logo-6f1e2d3c-4b5a-4968-8776-655443322110.png";
    writeFileSync(join(t.dataDir, "media", fake), "<svg xmlns='http://www.w3.org/2000/svg'/>");
    expect((await draft(fake)).status).toBe(400);
  });

  test("another profile's logo is refused, and not reachable", async () => {
    t = await startTestApp({ data: { autoStart: false } });
    t.app.profiles.registry.create("alice", "Alice");
    await t.app.profiles.sync();
    const stack = t.app.profiles.stack("alice")!;
    const totpSecret = stack.auth.enrollTotp("Alice").secret;
    const device = await pairDevice({ base: t.base, api: t.api, store: stack.store, totpSecret, now: Date.now(), name: "Alice iPhone", profile: "Alice" });
    const aliceToken = await stepUp(t.api, device);

    const mine = (await upload(t, PNG)).data.logo;
    const hers = (await upload(t, jpeg(), aliceToken, "image/jpeg")).data.logo;
    expect(hers).toBeString();

    const bot = (await t.api("POST", "/api/bots", { name: "Voyages" })).data;
    expect((await t.api("PUT", `/api/bots/${bot.id}/draft`, botConfig({ logo: hers }))).status).toBe(400);
    expect((await t.api("PUT", `/api/bots/${bot.id}/draft`, botConfig({ logo: mine }))).status).toBe(200);
    expect((await fetch(`${t.base}/api/media/${hers}`, { headers: { authorization: `Bearer ${t.token}` } })).status).toBe(404);
    expect((await fetch(`${t.base}/api/media/${mine}`, { headers: { authorization: `Bearer ${aliceToken}` } })).status).toBe(404);
  });

  test("draft, publish and rollback carry the image like any other field, an older version keeps its own", async () => {
    t = await startTestApp();
    const first = (await upload(t, PNG)).data.logo;
    const second = (await upload(t, jpeg(), t.token, "image/jpeg")).data.logo;
    const b = await publishedBot(t, { logo: first });
    expect((await t.api("GET", `/api/bots/${b.id}`)).data.published.config.logo).toBe(first);

    await t.api("PUT", `/api/bots/${b.id}/draft`, botConfig({ logo: second }));
    const mid = (await t.api("GET", `/api/bots/${b.id}`)).data;
    expect(mid.published.config.logo).toBe(first);
    expect(mid.draft.logo).toBe(second);
    expect((await t.api("POST", `/api/bots/${b.id}/publish`, {})).data.published.config.logo).toBe(second);

    await t.api("PUT", `/api/bots/${b.id}/draft`, botConfig({ logo: "" }));
    expect((await t.api("POST", `/api/bots/${b.id}/publish`, {})).data.published.config).not.toHaveProperty("logo");

    const back = await t.api("POST", `/api/bots/${b.id}/rollback`, { version: 1 });
    expect(back.status).toBe(200);
    expect(back.data.published.config.logo).toBe(first);
    expect(mediaFiles(t)).toEqual([first, second].sort());
  });

  test("an app that does not know the field keeps the image; an empty one takes it off", async () => {
    t = await startTestApp();
    const logo = (await upload(t, PNG)).data.logo;
    const b = await publishedBot(t, { logo });
    expect((await t.api("PUT", `/api/bots/${b.id}/draft`, botConfig({ description: "Vols et hôtels" }))).data.draft.logo).toBe(logo);
    expect((await t.api("PUT", `/api/bots/${b.id}/draft`, botConfig({ logo: null }))).data.draft).not.toHaveProperty("logo");
    expect((await t.api("PUT", `/api/bots/${b.id}/draft`, botConfig({ logo }))).data.draft.logo).toBe(logo);
  });

  test("an image the draft dropped is deleted, unless a published version still names it", async () => {
    t = await startTestApp();
    const [one, two, three] = [(await upload(t, PNG)).data.logo, (await upload(t, jpeg(), t.token, "image/jpeg")).data.logo, (await upload(t, webp(), t.token, "image/webp")).data.logo];
    const b = await publishedBot(t, { logo: one });
    // Swapped before publishing: `two` is gone, `one` stays for the published version.
    await t.api("PUT", `/api/bots/${b.id}/draft`, botConfig({ logo: two }));
    await t.api("PUT", `/api/bots/${b.id}/draft`, botConfig({ logo: three }));
    expect(mediaFiles(t)).toEqual([one, three].sort());
    expect((await t.api("DELETE", `/api/bots/${b.id}/draft`)).status).toBe(200);
    expect(mediaFiles(t)).toEqual([one]);
    const set = await upload(t, jpeg(), t.token, "image/jpeg");
    await t.api("PUT", `/api/bots/${b.id}/draft`, botConfig({ logo: set.data.logo }));
    await t.api("PUT", `/api/bots/${b.id}/logo`, { logo: null }, t.token);
    expect(mediaFiles(t)).toEqual([one]);
  });

  test("a clone gets a copy of the image, so deleting one bot leaves the other's", async () => {
    t = await startTestApp();
    const logo = (await upload(t, PNG)).data.logo;
    const b = await publishedBot(t, { logo });
    const clone = (await t.api("POST", "/api/bots", { name: "Voyages pro", fromBotId: b.id })).data;
    expect(clone.draft.logo).toMatch(/^logo-/);
    expect(clone.draft.logo).not.toBe(logo);
    expect(mediaFiles(t)).toHaveLength(2);
    expect((await t.api("DELETE", `/api/bots/${b.id}`)).status).toBe(204);
    expect(mediaFiles(t)).toEqual([clone.draft.logo]);
  });

  test("deleting a bot removes the images of all its versions and its draft, never one another bot uses", async () => {
    t = await startTestApp();
    const [one, two, three] = [(await upload(t, PNG)).data.logo, (await upload(t, jpeg(), t.token, "image/jpeg")).data.logo, (await upload(t, webp(), t.token, "image/webp")).data.logo];
    const b = await publishedBot(t, { logo: one });
    await t.api("PUT", `/api/bots/${b.id}/draft`, botConfig({ logo: two }));
    await t.api("POST", `/api/bots/${b.id}/publish`, {});
    await t.api("PUT", `/api/bots/${b.id}/draft`, botConfig({ logo: three }));
    const other = (await t.api("POST", "/api/bots", { name: "Maison" })).data;
    await t.api("PUT", `/api/bots/${other.id}/draft`, botConfig({ name: "Maison", logo: two }));

    expect((await t.api("DELETE", `/api/bots/${b.id}`)).status).toBe(204);
    expect(mediaFiles(t)).toEqual([two]);
  });
});

describe("setting the logo in place, for the host's CLI", () => {
  test("a new version with a note and the draft changed, both by the local token only", async () => {
    t = await startTestApp({ localToken: LOCAL });
    const b = await publishedBot(t);
    await t.api("PUT", `/api/bots/${b.id}/draft`, botConfig({ instructions: "Tu es l'assistant voyages, version brouillon." }));
    const up = await upload(t, PNG, LOCAL);
    expect(up.status).toBe(201);
    const set = await t.api("PUT", `/api/bots/${b.id}/logo`, { logo: up.data.logo }, LOCAL);
    expect(set.status).toBe(200);
    expect(set.data.published.config.logo).toBe(up.data.logo);
    expect(set.data.draft).toMatchObject({ logo: up.data.logo, instructions: "Tu es l'assistant voyages, version brouillon." });
    const versions = (await t.api("GET", `/api/bots/${b.id}/versions`)).data;
    expect(versions).toHaveLength(2);
    expect(versions[0].note).toBe("Image logo set");

    expect((await t.api("PUT", `/api/bots/${b.id}/logo`, { logo: "logo-6f1e2d3c-4b5a-4968-8776-655443322110.png" }, LOCAL)).status).toBe(400);
    expect((await t.api("PUT", `/api/bots/${b.id}/logo`, { logo: null }, LOCAL)).data.published.config).not.toHaveProperty("logo");
    expect((await t.api("POST", `/api/bots/${b.id}/rollback`, { version: 2 })).data.published.config.logo).toBe(up.data.logo);
    expect((await t.api("GET", "/api/bots", undefined, LOCAL)).status).toBe(401);
  });

  test("the widgets, watch and share tokens cannot upload, set or read a logo", async () => {
    t = await startTestApp();
    const logo = (await upload(t, PNG)).data.logo;
    const b = await publishedBot(t, { logo });
    for (const scope of ["widgets", "watch", "share"]) {
      const token = t.device.extensionTokens[scope]!.token;
      expect((await upload(t, PNG, token)).status).toBe(403);
      expect((await t.api("PUT", `/api/bots/${b.id}/logo`, { logo: null }, token)).status).toBe(403);
      expect((await fetch(`${t.base}/api/media/${logo}`, { headers: { authorization: `Bearer ${token}` } })).status).toBe(403);
    }
  });

  test("the bot-image command uploads through the running gateway and can remove the image again", async () => {
    t = await startTestApp({ localToken: LOCAL });
    await publishedBot(t);
    const dir = mkdtempSync(join(tmpdir(), "nuo-logo-"));
    const file = join(dir, "voyages.png");
    writeFileSync(file, PNG);
    const run = async (...args: string[]) => {
      const p = Bun.spawn(["bun", "run", join(import.meta.dir, "../src/cli.ts"), "bot-image", ...args], {
        env: { ...process.env, NUO_HOME: t!.home, NUO_URL: t!.base, NUO_LOCAL_TOKEN: LOCAL },
        stdout: "pipe",
        stderr: "pipe",
      });
      const [out, err] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text()]);
      return { code: await p.exited, out, err };
    };

    const set = await run("voyages", file);
    expect(set.err).toBe("");
    expect(set.code).toBe(0);
    const bot = (await t.api("GET", "/api/bots")).data[0];
    expect(bot.published.config.logo).toMatch(/^logo-/);
    expect(existsSync(join(t.dataDir, "media", bot.published.config.logo))).toBe(true);

    const svg = join(dir, "voyages.svg");
    writeFileSync(svg, '<svg xmlns="http://www.w3.org/2000/svg"/>');
    const refused = await run("Voyages", svg);
    expect(refused.code).toBe(1);
    expect(refused.err).toContain("PNG, JPEG or WebP");

    const big = join(dir, "big.png");
    writeFileSync(big, new Uint8Array(1024 * 1024 + 5));
    expect((await run("voyages", big)).err).toContain("1024 KB at most");

    expect((await run("inconnu", file)).err).toContain('unknown bot "inconnu"');
    const removed = await run("voyages", "--remove");
    expect(removed.code).toBe(0);
    expect((await t.api("GET", "/api/bots")).data[0].published.config).not.toHaveProperty("logo");
  });
});
