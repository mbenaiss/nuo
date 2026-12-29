import { afterEach, describe, expect, test } from "bun:test";
import { NuoTools, toolDefinitions } from "../src/mcp/nuo-server";
import { fromRows } from "../src/widgets/service";
import { parseDef, WidgetSpecError } from "../src/widgets/spec";
import { startTestApp, type TestApp } from "./helpers";

const LOCAL = "local-widgets-test-token";
let t: TestApp | undefined;

afterEach(async () => {
  await t?.close();
  t = undefined;
});

const FLIGHT = {
  title: "Prochain vol",
  description: "Le prochain vol et le temps qu'il reste",
  tint: "#0A84FF",
  background: ["#0B1B3A", "#1D3E7A"],
  blocks: [
    { type: "header", text: "Prochain vol", symbol: "airplane" },
    { type: "text", text: "Paris → Tokyo", style: "title", color: "#FFFFFF" },
    { type: "countdown", to: "2027-01-10T09:40", label: "Décollage", format: "relative" },
    { type: "row", blocks: [
      { type: "metric", label: "Porte", value: "K42" },
      { type: "metric", label: "Siège", value: "32A" },
    ] },
    { type: "button", text: "Carte d'embarquement", url: "https://example.com/boarding" },
  ],
  small: [{ type: "metric", label: "Paris → Tokyo", value: "K42" }],
};

describe("widget spec", () => {
  test("keeps a valid layout and reads a local date in Paris", () => {
    const def = parseDef(FLIGHT, (s) => new Date(`${s}:00+01:00`).toISOString());
    expect(def.blocks).toHaveLength(5);
    expect(def.blocks[2]).toMatchObject({ type: "countdown", to: "2027-01-10T08:40:00.000Z" });
    expect(def.background).toEqual(["#0B1B3A", "#1D3E7A"]);
    expect(def.small).toHaveLength(1);
  });

  test("says what to fix", () => {
    const bad = (blocks: unknown[], extra: Record<string, unknown> = {}) => () => parseDef({ title: "x", blocks, ...extra });
    expect(bad([{ type: "gauge" }])).toThrow(WidgetSpecError);
    expect(bad([{ type: "metric" }])).toThrow("a metric needs value or sql");
    expect(bad([{ type: "text", text: "a", color: "chartreuse" }])).toThrow("must be a color");
    expect(bad([{ type: "button", text: "Go", url: "javascript:alert(1)" }])).toThrow("links open");
    expect(bad([{ type: "row", blocks: [{ type: "row", blocks: [{ type: "divider" }] }] }])).toThrow("cannot hold another row");
    expect(bad([{ type: "list", sql: "DELETE FROM reminders" }])).toThrow("single SELECT");
    expect(bad([{ type: "divider", sql: "SELECT 1" }])).toThrow("takes no sql");
    expect(() => parseDef({ blocks: [{ type: "divider" }] })).toThrow("title is required");
    expect(() => parseDef({ title: "x", blocks: [] })).toThrow("blocks is required");
  });

  test("a ring needs its total, and is saved again as widget_list gives it", () => {
    const one = (b: Record<string, unknown>) => parseDef({ title: "x", blocks: [b] }).blocks[0];
    const ring = one({ type: "ring", label: "Récupération", value: 78, total: 100, color: "green", symbol: "heart.fill" });
    expect(ring).toEqual({ type: "ring", label: "Récupération", progress: 0.78, color: "green", symbol: "heart.fill" });
    expect(one(ring as unknown as Record<string, unknown>)).toEqual(ring);
    expect(one({ type: "ring", value: 12, total: 10, text: "12 km" })).toEqual({ type: "ring", progress: 1, text: "12 km" });
    expect(one({ type: "progress", progress: 0.7 })).toEqual({ type: "progress", progress: 0.7 });
    expect(() => one({ type: "ring", value: 78 })).toThrow("needs total beside value");
    expect(() => one({ type: "ring", value: 78, total: 0 })).toThrow("total above 0");
    expect(() => one({ type: "ring", progress: 78 })).toThrow("from 0 to 1");
    expect(() => one({ type: "ring", label: "Sommeil" })).toThrow("a ring needs value and total");
  });

  test("rings nest in a ring, one level deep", () => {
    const one = (b: Record<string, unknown>) => parseDef({ title: "x", blocks: [{ type: "row", blocks: [b] }] }).blocks[0]!.blocks![0]!;
    const nested = one({ type: "ring", value: 12.6, total: 21, color: "blue", label: "Effort", text: "12.6", blocks: [{ value: 78, total: 100, color: "green", label: "Récupération" }] });
    expect(nested).toEqual({
      type: "ring", progress: 0.6, color: "blue", label: "Effort", text: "12.6",
      blocks: [{ type: "ring", progress: 0.78, color: "green", label: "Récupération" }],
    });
    expect(one(nested as unknown as Record<string, unknown>)).toEqual(nested);
    const ring = { type: "ring", value: 1, total: 2 };
    expect(() => one({ ...ring, blocks: [ring, ring, ring] })).toThrow("2 rings nested in a ring at most");
    expect(() => one({ ...ring, blocks: [{ type: "metric", value: 1 }] })).toThrow("only rings nest in a ring");
    expect(() => one({ ...ring, blocks: [{ ...ring, blocks: [ring] }] })).toThrow("list the nested rings together");
    expect(() => one({ ...ring, blocks: [{ value: 78 }] })).toThrow("needs total beside value");
  });

  test("fills a ring from a row, its zone's color included", () => {
    expect(fromRows({ type: "ring" }, ["value", "total", "color", "text"], [[34, 100, "yellow", "34 %"]])).toEqual({ progress: 0.34, color: "yellow", text: "34 %" });
    expect(fromRows({ type: "ring" }, ["value", "total"], [])).toEqual({ progress: 0, text: "–" });
    expect(fromRows({ type: "ring" }, ["value", "total"], [[null, 100]])).toEqual({ progress: 0, text: "–" });
    expect(() => fromRows({ type: "ring" }, ["value"], [[34]])).toThrow("needs total beside value");
  });

  test("fills blocks from rows", () => {
    expect(fromRows({ type: "metric" }, ["value", "unit"], [[1234.567, "€"]])).toEqual({ value: "1234.57", unit: "€" });
    expect(fromRows({ type: "list", max: 2 }, ["title", "subtitle", "done"], [["Pain", "Boulangerie", 0], ["Lait", null, 1], ["Œufs", null, 0]])).toEqual({
      items: [
        { title: "Pain", subtitle: "Boulangerie", done: false },
        { title: "Lait", done: true },
      ],
    });
    expect(fromRows({ type: "progress" }, ["value", "total", "label"], [[3, 4, "Séances"]])).toEqual({ progress: 0.75, label: "Séances" });
    expect(fromRows({ type: "chart" }, ["x", "y"], [["lun", 2], ["mar", 5]])).toEqual({ points: [{ x: "lun", y: 2 }, { x: "mar", y: 5 }] });
    expect(fromRows({ type: "countdown" }, ["to"], [["2027-01-10T08:40:00Z"]])).toEqual({ to: "2027-01-10T08:40:00.000Z" });
  });
});

describe("widget tools", () => {
  test("a bot makes a widget the widget extension reads, with its sql blocks filled", async () => {
    t = await startTestApp({ localToken: LOCAL });
    const bot = (await t.api("POST", "/api/bots", { name: "Voyages" })).data;
    const tools = new NuoTools({ url: t.base, token: LOCAL, botId: bot.id });
    expect(toolDefinitions().map((d) => d.name)).toEqual(expect.arrayContaining(["widget_save", "widget_list", "widget_delete"]));

    await t.api("POST", "/api/reminders", { title: "Passeport" });
    const text = await tools.call("widget_save", {
      ...FLIGHT,
      small: [{ type: "ring", value: 1, total: 4, blocks: [{ sql: "SELECT 3 AS value, 4 AS total, 'green' AS color" }] }],
      large: [{ type: "list", sql: "SELECT title, 'checklist' AS symbol FROM reminders WHERE archived_at IS NULL", max: 5 }, { type: "metric", sql: "SELECT nope FROM nowhere" }],
    });
    expect(text).toContain('Widget made: "Prochain vol" (id prochain-vol)');
    expect(text).toContain("Add Widget");
    expect(text).toContain("Some queries failed");

    const widgets = t.device.extensionTokens.widgets!.token;
    const list = await t.api("GET", "/api/home-widgets", undefined, widgets);
    expect(list.status).toBe(200);
    expect(list.data).toEqual([expect.objectContaining({ id: "prochain-vol", title: "Prochain vol", botId: bot.id, tint: "#0A84FF" })]);

    const one = await t.api("GET", "/api/home-widgets/prochain-vol", undefined, widgets);
    expect(one.status).toBe(200);
    expect(one.data.blocks[2]).toMatchObject({ type: "countdown", to: "2027-01-10T08:40:00.000Z" });
    expect(one.data.large[0]).toEqual({ type: "list", max: 5, items: [{ title: "Passeport", symbol: "checklist" }] });
    expect(one.data.small[0]).toEqual({ type: "ring", progress: 0.25, blocks: [{ type: "ring", progress: 0.75, color: "green" }] });
    expect(one.data.large[1].error).toBeTruthy();
    expect(JSON.stringify(one.data)).not.toContain("SELECT");

    // The widget token reads, never deletes.
    expect((await t.api("DELETE", "/api/home-widgets/prochain-vol", undefined, widgets)).status).toBe(403);

    const again = await tools.call("widget_save", { ...FLIGHT, id: "prochain-vol", title: "Vol suivant" });
    expect(again).toContain("Widget updated");
    expect((await t.api("GET", "/api/home-widgets")).data).toHaveLength(1);
    expect(JSON.parse(await tools.call("widget_list", { id: "prochain-vol" }))).toMatchObject({ id: "prochain-vol", title: "Vol suivant" });

    expect(await tools.call("widget_delete", { id: "prochain-vol" })).toContain("deleted");
    expect((await t.api("GET", "/api/home-widgets/prochain-vol")).status).toBe(404);
  });

  test("a refresh is the bot's own scheduled task, kept across saves and removed with the widget", async () => {
    t = await startTestApp({ localToken: LOCAL });
    const bot = (await t.api("POST", "/api/bots", { name: "Agenda" })).data;
    const tools = new NuoTools({ url: t.base, token: LOCAL, botId: bot.id });
    const meeting = {
      title: "Prochaine réunion",
      blocks: [{ type: "header", text: "Réunion", symbol: "calendar" }, { type: "text", text: "Point produit à 10 h" }],
      refresh: { cron: "0 7-20 * * 1-5", prompt: "Lis ma prochaine réunion Google Calendar et résume ce qu'il faut savoir." },
    };
    expect(await tools.call("widget_save", { ...meeting, refresh: { cron: "*/5 * * * *", prompt: "x" } }).catch((e) => e.message)).toContain("every 15 minutes at most");

    await tools.call("widget_save", meeting);
    let tasks = (await t.api("GET", "/api/schedules")).data;
    expect(tasks).toHaveLength(1);
    expect(tasks[0]).toMatchObject({ botId: bot.id, title: "Widget: Prochaine réunion", notify: false, createdBy: "bot" });
    expect(tasks[0].prompt).toContain('widget_save with id "prochaine-reunion"');

    // The refresh run saves new values without refresh: the task stays.
    await tools.call("widget_save", { id: "prochaine-reunion", title: meeting.title, blocks: [{ type: "text", text: "Revue design à 14 h" }] });
    tasks = (await t.api("GET", "/api/schedules")).data;
    expect(tasks).toHaveLength(1);
    expect((await t.api("GET", "/api/home-widgets/prochaine-reunion")).data).toMatchObject({ refreshed: true, blocks: [{ type: "text", text: "Revue design à 14 h" }] });

    await tools.call("widget_delete", { id: "prochaine-reunion" });
    expect((await t.api("GET", "/api/schedules")).data).toHaveLength(0);
  });
});
