import { afterEach, describe, expect, test } from "bun:test";
import { NuoTools, toolDefinitions } from "../src/mcp/nuo-server";
import { fromRows } from "../src/widgets/service";
import { parseDef, WidgetSpecError } from "../src/widgets/spec";
import { arc, ellipse, parsePath, rect } from "../src/widgets/drawing";
import { WIDGET_GUIDE } from "../src/widgets/guide";
import { HEATMAP_WEEKS, heatmapCells } from "../src/widgets/heatmap";
import { BLOCK_TYPES, LAYOUTS, SHAPE_KINDS } from "../src/widgets/spec";
import { GALLERY, renderGallery } from "./fixtures/widget-gallery";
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

describe("widget forms", () => {
  const one = (b: Record<string, unknown>) => parseDef({ title: "x", blocks: [b] }).blocks[0]!;

  test("the guide names every block, shape and place, and its example is valid", () => {
    for (const t of BLOCK_TYPES) expect(WIDGET_GUIDE).toMatch(new RegExp(`(^|[-,:. ])${t}[,:. ]`, "m"));
    for (const k of SHAPE_KINDS) expect(WIDGET_GUIDE).toMatch(new RegExp(`${k}[:,]`));
    for (const l of LAYOUTS) expect(WIDGET_GUIDE).toContain(`${l}:`);
    expect(one(JSON.parse(/^Example: (.*)$/m.exec(WIDGET_GUIDE)![1]!))).toMatchObject({ type: "drawing", height: 60 });
  });

  test("the gallery's widgets show every form, with nothing to fix", async () => {
    const drawn = await renderGallery();
    expect(drawn).toHaveLength(GALLERY.length);
    const json = JSON.stringify(drawn);
    expect(json).not.toContain('"error"');
    for (const t of ["ring", "gauge", "split", "heatmap", "timeline", "dots", "chips", "icon", "drawing", "column", "card"]) expect(json).toContain(`"type":"${t}"`);
  });

  test("every form is saved again as widget_list gives it", () => {
    const forms = [
      { type: "text", text: "Bonjour", font: "serif", weight: "bold", italic: true, size: 40 },
      { type: "metric", value: "58", unit: "ms", trend: "up", delta: "+4", deltaColor: "green" },
      { type: "gauge", value: 2.4, min: 0, max: 4, zones: [{ to: 4, color: "green" }, { to: 2, color: "red" }], unit: "bar" },
      { type: "split", kind: "donut", parts: [{ label: "Loyer", value: 900, color: "blue" }, { label: "Courses", value: 320.5 }] },
      { type: "heatmap", days: [{ date: "2026-12-24", value: 2 }], color: "green" },
      { type: "timeline", from: "07:00", to: "22:00", spans: [{ start: "2026-12-29T09:00Z", end: "2026-12-29T10:00Z", label: "Point", lane: "Pro" }] },
      { type: "dots", value: 5, total: 8, symbol: "drop.fill" },
      { type: "dots", items: [{ title: "L", done: true }, { title: "M", done: false }] },
      { type: "chips", items: ["Calme", { title: "Froid", color: "blue", symbol: "snowflake" }] },
      { type: "icon", symbol: "cloud.sun.fill", size: 44, colors: ["gray", "yellow"] },
      { type: "countdown", from: "2026-12-01T00:00Z", to: "2026-12-31T00:00Z", format: "ring" },
      { type: "chart", kind: "range", points: [{ x: "lun", low: 48, y: 120, color: "red" }], goal: 60, axis: true },
      { type: "list", items: [{ title: "Pain", reminder: "r1", url: "nuo://reminders" }] },
      { type: "row", blocks: [{ type: "column", blocks: [{ type: "card", background: "#112233", blocks: [{ type: "text", text: "a" }] }] }, { type: "divider" }] },
      { type: "drawing", shapes: [{ kind: "arc", cx: 50, cy: 50, r: 40, from: -120, to: 120, stroke: "red", strokeWidth: 6 }, { kind: "text", x: 50, y: 55, text: "12", anchor: "middle" }] },
    ];
    for (const f of forms) {
      const saved = one(f);
      expect(one(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
    }
  });

  test("says what to fix in the new forms", () => {
    expect(() => one({ type: "gauge", value: 3, min: 5, max: 5 })).toThrow("min must be below max");
    expect(() => one({ type: "dots", value: 5 })).toThrow("value and total");
    expect(() => one({ type: "countdown", to: "2026-12-31T00:00Z", format: "bar" })).toThrow("needs from too");
    expect(() => one({ type: "timeline", spans: [{ start: "2026-12-29T10:00Z", end: "2026-12-29T09:00Z" }] })).toThrow("end is before start");
    expect(() => one({ type: "drawing", shapes: [{ kind: "circle", cx: 1, cy: 2 }] })).toThrow("a circle needs cx, cy, r");
    expect(() => one({ type: "drawing", shapes: [{ kind: "path", d: "L 10 10" }] })).toThrow("starts with M");
    expect(() => one({ type: "drawing", shapes: [{ kind: "path", d: "M0 0 K 3" }] })).toThrow("not a path command");
    const deep = (n: number): Record<string, unknown> => (n ? { type: "card", blocks: [deep(n - 1)] } : { type: "divider" });
    expect(one(deep(3)).type).toBe("card");
    expect(() => one(deep(4))).toThrow("3 levels");
    const place = (extra: Record<string, unknown>) => () => parseDef({ title: "x", blocks: [{ type: "divider" }], ...extra });
    expect(place({ circle: { type: "ring", value: 1, total: 2 } })().circle).toEqual([{ type: "ring", progress: 0.5 }]);
    expect(place({ circle: [{ type: "list", items: ["a"] }] })).toThrow("circle holds one block");
    expect(place({ inline: [{ type: "text", text: "a" }, { type: "text", text: "b" }] })).toThrow("inline holds one block");
  });

  test("fills the new forms from rows", () => {
    expect(fromRows({ type: "gauge" }, ["value", "max", "color"], [[2.4, 4, "green"]])).toEqual({ amount: 2.4, max: 4, color: "green" });
    expect(fromRows({ type: "gauge" }, ["value"], [[null]])).toEqual({ text: "–" });
    expect(fromRows({ type: "split" }, ["label", "value"], [["Loyer", 900], [null, 10]])).toEqual({ parts: [{ label: "Loyer", value: 900 }, { value: 10 }] });
    expect(fromRows({ type: "timeline" }, ["start", "end", "title", "lane"], [["2026-12-29T01:00Z", "2026-12-29T02:00Z", null, "REM"]])).toEqual({
      spans: [{ start: "2026-12-29T01:00:00.000Z", end: "2026-12-29T02:00:00.000Z", lane: "REM" }],
    });
    expect(fromRows({ type: "dots" }, ["title", "done"], [["L", 1], ["M", null]])).toEqual({ items: [{ title: "L", done: true }, { title: "M", done: false }] });
    expect(fromRows({ type: "dots", total: 8 }, ["value"], [[5]])).toEqual({ amount: 5, total: 8 });
    expect(fromRows({ type: "metric" }, ["value", "trend", "delta", "color"], [[58, "up", "+4", "green"]])).toEqual({ value: "58", trend: "up", delta: "+4", color: "green" });
    expect(fromRows({ type: "chart" }, ["x", "low", "y"], [["lun", 48, 120], ["mar", null, null]])).toEqual({ points: [{ x: "lun", low: 48, y: 120 }] });
    expect(fromRows({ type: "icon" }, ["symbol", "color"], [["sun.max.fill", "yellow"]])).toEqual({ symbol: "sun.max.fill", color: "yellow" });
    expect(fromRows({ type: "list" }, ["title", "reminder", "done"], [["Pain", "r1", 0]])).toEqual({ items: [{ title: "Pain", reminder: "r1", done: false }] });
  });

  test("a heatmap is whole weeks from Monday, up to the current one", () => {
    // 2026-12-29 is a Tuesday.
    const cells = heatmapCells([{ date: "2026-12-29", value: 1 }, { date: "2026-12-29", value: 1 }, { date: "2026-12-28", value: 1 }, { date: "2020-01-01", value: 50 }], "2026-12-29");
    expect(cells).toHaveLength(7 * HEATMAP_WEEKS);
    expect(cells.slice(-7)).toEqual([0.5, 1, null, null, null, null, null]);
    expect(heatmapCells([{ date: "2026-12-29", value: 1 }], "2026-12-29", 4).at(-6)).toBe(0.25);
  });

  test("outlines become moves, lines and curves", () => {
    expect(parsePath("m10 10 h5 v-5 l-5 0z")).toEqual([[0, 10, 10], [1, 15, 10], [1, 15, 5], [1, 10, 5], [3]]);
    expect(parsePath("M0 0 10 0 Q15 0 15 5")).toEqual([[0, 0, 0], [1, 10, 0], [2, 13.33, 0, 15, 1.67, 15, 5]]);
    // Arc flags stuck to the number that follows them.
    expect(parsePath("M0 0a5 5 0 0110 0")).toEqual(parsePath("M0 0 A5 5 0 0 1 10 0"));
    expect(parsePath("M0 0 A5 5 0 0 1 10 0").at(1)!.slice(-2)).toEqual([5, -5]);
    expect(ellipse(50, 50, 10, 20).at(-2)!.slice(-2)).toEqual([60, 50]);
    expect(arc(50, 50, 10, 0, 90).at(-1)!.slice(-2)).toEqual([60, 50]);
    expect(rect(0, 0, 10, 4, 99).filter((s) => s[0] === 2)).toHaveLength(4);
  });
});

describe("widget tools", () => {
  test("a bot makes a widget the widget extension reads, with its sql blocks filled", async () => {
    t = await startTestApp({ localToken: LOCAL });
    const bot = (await t.api("POST", "/api/bots", { name: "Voyages" })).data;
    const tools = new NuoTools({ url: t.base, token: LOCAL, botId: bot.id });
    expect(toolDefinitions().map((d) => d.name)).toEqual(expect.arrayContaining(["widget_guide", "widget_save", "widget_list", "widget_delete"]));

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

  test("the phone gets outlines, weeks and today's hours, not what they came from", async () => {
    t = await startTestApp({ localToken: LOCAL });
    const bot = (await t.api("POST", "/api/bots", { name: "Formes" })).data;
    const tools = new NuoTools({ url: t.base, token: LOCAL, botId: bot.id });
    expect(await tools.call("widget_guide", {})).toBe(WIDGET_GUIDE);
    await tools.call("widget_save", {
      title: "Formes",
      blocks: [
        { type: "drawing", shapes: [{ kind: "line", x1: 0, y1: 0, x2: 10, y2: 10 }, { kind: "circle", cx: 5, cy: 5, r: 5 }] },
        { type: "row", blocks: [{ type: "heatmap", sql: "SELECT '2026-01-01' AS date, 3 AS value" }] },
        { type: "timeline", from: "22:00", to: "07:00", spans: [{ start: "2026-12-29T22:00", end: "2026-12-29T23:00" }] },
      ],
      circle: [{ type: "gauge", sql: "SELECT 40 AS value" }],
    });
    const { blocks, circle } = (await t.api("GET", "/api/home-widgets/formes")).data;
    expect(blocks[0].shapes).toEqual([
      { kind: "line", stroke: "primary", path: [[0, 0, 0], [1, 10, 10]] },
      { kind: "circle", fill: "primary", path: expect.any(Array) },
    ]);
    expect(blocks[1].blocks[0].cells).toHaveLength(7 * HEATMAP_WEEKS);
    expect(blocks[1].blocks[0]).not.toHaveProperty("days");
    expect(Date.parse(blocks[2].to) - Date.parse(blocks[2].from)).toBe(9 * 3_600_000);
    expect(circle).toEqual([{ type: "gauge", min: 0, max: 100, amount: 40 }]);
    expect(JSON.parse(await tools.call("widget_list", { id: "formes" })).blocks[0].shapes[1]).toEqual({ kind: "circle", cx: 5, cy: 5, r: 5 });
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
