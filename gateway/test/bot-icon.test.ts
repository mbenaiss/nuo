import { afterEach, describe, expect, test } from "bun:test";
import { botConfig, startTestApp, type TestApp } from "./helpers";

/** A real 1 x 1 PNG. */
const PNG = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));

let t: TestApp | undefined;
afterEach(async () => {
  await t?.close();
  t = undefined;
});

async function coach(app: TestApp) {
  const bot = (await app.api("POST", "/api/bots", { name: "Coach" })).data;
  return { id: bot.id as string, draft: (over: Record<string, unknown>) => app.api("PUT", `/api/bots/${bot.id}/draft`, botConfig(over)) };
}

test("an icon is published with the bot and comes back with an older version", async () => {
  t = await startTestApp();
  const { id, draft } = await coach(t);
  expect((await draft({ icon: "plush-coach" })).data.draft.icon).toBe("plush-coach");
  expect((await t.api("POST", `/api/bots/${id}/publish`, {})).data.published.config.icon).toBe("plush-coach");
  await draft({ icon: "clay-coach" });
  expect((await t.api("POST", `/api/bots/${id}/publish`, {})).data.published.config.icon).toBe("clay-coach");
  expect((await t.api("POST", `/api/bots/${id}/rollback`, { version: 1 })).data.published.config.icon).toBe("plush-coach");
});

test("an app that does not know the field keeps the icon; an empty one takes it off", async () => {
  t = await startTestApp();
  const { draft } = await coach(t);
  await draft({ icon: "plush-coach" });
  expect((await draft({ description: "Séances et récupération" })).data.draft.icon).toBe("plush-coach");
  expect((await draft({ icon: null })).data.draft).not.toHaveProperty("icon");
  await draft({ icon: "plush-coach" });
  expect((await draft({ icon: "" })).data.draft).not.toHaveProperty("icon");
});

test("only the form is checked: a set from a newer app is kept, anything else is refused", async () => {
  t = await startTestApp();
  const { draft } = await coach(t);
  expect((await draft({ icon: "embroidery-gardener" })).data.draft.icon).toBe("embroidery-gardener");
  for (const bad of ["plush", "plush-coach-awake", "../plush-coach", "Plush-Coach", "https://example.com/coach.png", 7]) {
    expect((await draft({ icon: bad })).status).toBe(400);
  }
});

describe("PUT /api/bots/icons", () => {
  async function published(app: TestApp, name: string, over: Record<string, unknown> = {}) {
    const id = (await app.api("POST", "/api/bots", { name })).data.id as string;
    await app.api("PUT", `/api/bots/${id}/draft`, botConfig({ name, ...over }));
    await app.api("POST", `/api/bots/${id}/publish`, {});
    return id;
  }

  test("changes every bot at once, as a version that can be rolled back", async () => {
    t = await startTestApp();
    const coach = await published(t, "Coach", { icon: "clay-coach" });
    const voyages = await published(t, "Voyages");
    const { status, data } = await t.api("PUT", "/api/bots/icons", { icons: { [coach]: "plush-coach", [voyages]: "plush-travel" } });
    expect(status).toBe(200);
    const icons = Object.fromEntries(data.map((b: any) => [b.id, b.published.config.icon]));
    expect(icons).toMatchObject({ [coach]: "plush-coach", [voyages]: "plush-travel" });
    expect((await t.api("POST", `/api/bots/${coach}/rollback`, { version: 1 })).data.published.config.icon).toBe("clay-coach");
  });

  test("a pending draft gets the icon and stays unpublished", async () => {
    t = await startTestApp();
    const coach = await published(t, "Coach", { description: "Séances" });
    await t.api("PUT", `/api/bots/${coach}/draft`, botConfig({ name: "Coach", description: "Séances et récupération" }));
    await t.api("PUT", "/api/bots/icons", { icons: { [coach]: "wood-coach" } });
    const bot = (await t.api("GET", `/api/bots/${coach}`)).data;
    expect(bot.published.config).toMatchObject({ icon: "wood-coach", description: "Séances" });
    expect(bot.draft).toMatchObject({ icon: "wood-coach", description: "Séances et récupération" });
  });

  test("null takes the icon off, and a bot already right gets no new version", async () => {
    t = await startTestApp();
    const coach = await published(t, "Coach", { icon: "plush-coach" });
    await t.api("PUT", "/api/bots/icons", { icons: { [coach]: "plush-coach" } });
    expect((await t.api("GET", `/api/bots/${coach}`)).data.published.version).toBe(1);
    await t.api("PUT", "/api/bots/icons", { icons: { [coach]: null } });
    expect((await t.api("GET", `/api/bots/${coach}`)).data.published.config).not.toHaveProperty("icon");
  });

  test("a bot's own image goes only when asked, and comes back with the older version", async () => {
    t = await startTestApp();
    const logo = (await (await fetch(`${t.base}/api/bot-logos`, { method: "POST", headers: { authorization: `Bearer ${t.token}` }, body: PNG })).json()).logo;
    const coach = await published(t, "Coach", { logo });
    await t.api("PUT", "/api/bots/icons", { icons: { [coach]: "ink-coach" } });
    expect((await t.api("GET", `/api/bots/${coach}`)).data.published.config).toMatchObject({ icon: "ink-coach", logo });
    await t.api("PUT", "/api/bots/icons", { icons: { [coach]: "ink-coach" }, replaceImages: true });
    expect((await t.api("GET", `/api/bots/${coach}`)).data.published.config).not.toHaveProperty("logo");
    expect((await t.api("POST", `/api/bots/${coach}/rollback`, { version: 1 })).data.published.config.logo).toBe(logo);
  });

  test("one wrong entry changes no bot", async () => {
    t = await startTestApp();
    const coach = await published(t, "Coach");
    const send = async (body: unknown) => (await t!.api("PUT", "/api/bots/icons", body)).status;
    expect(await send({ icons: { [coach]: "plush-coach", "bot-supprime": "plush-home" } })).toBe(404);
    expect(await send({ icons: { [coach]: "Plush Coach" } })).toBe(400);
    expect(await send({ icons: ["plush-coach"] })).toBe(400);
    expect(await send({})).toBe(400);
    expect((await t.api("GET", `/api/bots/${coach}`)).data.published.version).toBe(1);
  });
});
