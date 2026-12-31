import { afterEach, expect, test } from "bun:test";
import { botConfig, startTestApp, type TestApp } from "./helpers";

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
