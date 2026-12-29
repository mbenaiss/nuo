import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { HttpError } from "../bots/service";
import type { QueryResult } from "../data/dashboards";
import type { ScheduledTask } from "../protocol";
import { computeNextRun, type TaskInput } from "../scheduler/scheduler";
import { isValidTimeZone } from "../scheduler/cron";
import { heatmapCells, heatmapDay } from "./heatmap";
import { WIDGET_GUIDE } from "./guide";
import { checkSpans, CLOCK, color, ID, instant, item, LAYOUTS, MAX_WIDGETS, outline, parseDef, parseRefresh, part, point, share, slugFor, span, TRENDS, type StoredWidget, type WidgetBlock, type WidgetDef, type WidgetRefresh, WidgetSpecError } from "./spec";
import { WIDGET_TOOL_NAMES } from "./tools";

const DEFAULT_TIMEZONE = "Europe/Paris";
/** iOS redraws a widget about every 15 minutes at best: a bot run more often would be spent for nothing. */
const MIN_REFRESH_MS = 15 * 60_000;

/** The part of the scheduler a widget's refresh task needs. */
export interface WidgetScheduler {
  create(input: TaskInput, createdBy: ScheduledTask["createdBy"]): ScheduledTask;
  update(id: string, input: TaskInput, local?: boolean): ScheduledTask;
  remove(id: string, local?: boolean): void;
}

/** What the phone gets: the layout with the queries' results written in, no SQL. */
export interface RenderedWidget extends WidgetDef {
  id: string;
  botId: string;
  updatedAt: string;
  /** True when a refresh task keeps it up to date. */
  refreshed?: boolean;
}

export interface WidgetSummary {
  id: string;
  title: string;
  description?: string;
  tint?: string;
  botId: string;
  updatedAt: string;
}

export interface HomeWidgetsOptions {
  query: (sql: string) => Promise<QueryResult>;
  scheduler?: WidgetScheduler;
  /** Wall-clock dates of `countdown.to`, in the refresh's time zone or Paris. */
  parseAt?: (s: string, tz: string) => string;
  now?: () => number;
}

/**
 * The profile's Home Screen widgets, kept in one JSON file next to data.db. A bot writes them with `widget_save`;
 * the iPhone's widget asks for one by id and gets it with its `sql` blocks filled from the data.
 */
export class HomeWidgets {
  private now: () => number;

  constructor(
    private file: string,
    private o: HomeWidgetsOptions,
  ) {
    this.now = o.now ?? Date.now;
  }

  private read(): StoredWidget[] {
    if (!existsSync(this.file)) return [];
    try {
      const raw = JSON.parse(readFileSync(this.file, "utf8")) as { widgets?: StoredWidget[] };
      return Array.isArray(raw.widgets) ? raw.widgets : [];
    } catch (e) {
      console.warn(`[widgets] unreadable ${this.file}: ${(e as Error).message}`);
      return [];
    }
  }

  private write(widgets: StoredWidget[]) {
    mkdirSync(dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, JSON.stringify({ widgets }, null, 2));
    renameSync(tmp, this.file);
  }

  list(): WidgetSummary[] {
    return this.read().map((w) => ({
      id: w.id,
      title: w.title,
      ...(w.description ? { description: w.description } : {}),
      ...(w.tint ? { tint: w.tint } : {}),
      botId: w.botId,
      updatedAt: w.updatedAt,
    }));
  }

  stored(id: string): StoredWidget {
    const w = this.read().find((x) => x.id === id);
    if (!w) throw new HttpError(404, "widget not found");
    return w;
  }

  /** Creates the widget, or replaces the one with this id; `refresh` left out keeps the widget's refresh task. */
  save(botId: string, args: Record<string, unknown>): { widget: StoredWidget; created: boolean } {
    let def: WidgetDef;
    let refresh: WidgetRefresh | null | undefined;
    try {
      refresh = parseRefresh(args.refresh);
      const tz = refresh?.timezone ?? DEFAULT_TIMEZONE;
      if (!isValidTimeZone(tz)) throw new WidgetSpecError(`unknown time zone "${tz}"`);
      def = parseDef(args, this.o.parseAt ? (s) => this.o.parseAt!(s, tz) : undefined);
    } catch (e) {
      if (e instanceof WidgetSpecError) throw new HttpError(400, e.message);
      throw e;
    }
    const all = this.read();
    const wanted = typeof args.id === "string" && args.id.trim() ? args.id.trim() : undefined;
    if (wanted && !ID.test(wanted)) throw new HttpError(400, "id: lowercase letters, digits and -, as widget_list gives it");
    const existing = wanted ? all.find((w) => w.id === wanted) : undefined;
    if (!existing && all.length >= MAX_WIDGETS) throw new HttpError(400, `${MAX_WIDGETS} widgets at most: delete one the user no longer uses first (widget_list, widget_delete)`);
    const id = existing?.id ?? wanted ?? slugFor(def.title, (x) => all.some((w) => w.id === x));
    const at = new Date(this.now()).toISOString();
    const widget: StoredWidget = {
      ...def,
      id,
      botId: existing?.botId ?? botId,
      createdAt: existing?.createdAt ?? at,
      updatedAt: at,
      ...(existing?.refresh ? { refresh: existing.refresh } : {}),
      ...(existing?.taskId ? { taskId: existing.taskId } : {}),
    };
    if (refresh === null) {
      this.dropTask(widget);
    } else if (refresh) {
      widget.refresh = refresh;
      this.syncTask(widget);
    } else if (widget.refresh && existing && existing.title !== widget.title) {
      // The task's prompt names the widget.
      this.syncTask(widget);
    }
    const next = existing ? all.map((w) => (w.id === id ? widget : w)) : [...all, widget];
    this.write(next);
    return { widget, created: !existing };
  }

  remove(id: string): StoredWidget {
    const all = this.read();
    const w = all.find((x) => x.id === id);
    if (!w) throw new HttpError(404, "widget not found");
    this.dropTask(w);
    this.write(all.filter((x) => x.id !== id));
    return w;
  }

  /** The widget as the phone draws it, its queries run now. */
  async render(id: string): Promise<RenderedWidget> {
    const w = this.stored(id);
    const tz = w.refresh?.timezone ?? DEFAULT_TIMEZONE;
    const day: RenderDay = {
      today: new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(this.now())),
      parseAt: this.o.parseAt ? (s) => this.o.parseAt!(s, tz) : undefined,
    };
    const fill = (blocks: WidgetBlock[]) => Promise.all(blocks.map((b) => this.fill(b, day)));
    const [blocks, ...others] = await Promise.all([fill(w.blocks), ...LAYOUTS.map((k) => (w[k] ? fill(w[k]) : undefined))]);
    const layouts = Object.fromEntries(LAYOUTS.map((k, i) => [k, others[i]]).filter(([, v]) => v)) as Partial<WidgetDef>;
    return {
      id: w.id,
      botId: w.botId,
      title: w.title,
      ...(w.description ? { description: w.description } : {}),
      ...(w.tint ? { tint: w.tint } : {}),
      ...(w.background ? { background: w.background } : {}),
      ...(w.link ? { link: w.link } : {}),
      blocks,
      ...layouts,
      updatedAt: w.updatedAt,
      ...(w.taskId ? { refreshed: true } : {}),
    };
  }

  /** The tools of tools.ts, as text the bot reads. */
  async call(botId: string, name: string, a: Record<string, unknown>): Promise<string> {
    if (!WIDGET_TOOL_NAMES.has(name)) throw new HttpError(404, `unknown widget tool ${name}`);
    switch (name) {
      case "widget_save": {
        const { widget, created } = this.save(botId, a);
        const preview = await this.render(widget.id);
        const errors = [preview.blocks, ...LAYOUTS.map((k) => preview[k] ?? [])].flatMap(collectErrors);
        const lines = [
          `Widget ${created ? "made" : "updated"}: "${widget.title}" (id ${widget.id}).`,
          widget.refresh ? `It is refreshed by a scheduled task (cron "${widget.refresh.cron}"), in which you call widget_save again with the new values.` : "No refresh task: the written values stay as they are; sql blocks and countdowns stay current by themselves.",
          ...(errors.length ? [`Some queries failed, fix them: ${errors.join("; ")}`] : []),
        ];
        if (created) {
          lines.push(
            "Tell the user how to put it on the Home Screen: touch and hold the Home Screen, tap Edit › Add Widget, choose Nuo › « My widget » in the size they want, then touch and hold the widget, Edit Widget, and pick it by its title. Changes you make later show up there by themselves.",
            ...(widget.lock || widget.circle || widget.inline
              ? ["For the Lock Screen: touch and hold it, Customize, then add « My widget » under the clock (rectangle, round) or on the line above it. On the Apple Watch: touch and hold the face, Edit, and pick the widget by its title for a complication."]
              : []),
          );
        }
        return lines.join("\n");
      }
      case "widget_guide":
        return WIDGET_GUIDE;
      case "widget_list": {
        if (typeof a.id === "string" && a.id.trim()) {
          const { taskId: _, ...w } = this.stored(a.id.trim());
          return JSON.stringify(w, null, 1);
        }
        const all = this.read();
        if (!all.length) return "No widget yet.";
        return all.map((w) => `- ${w.title} [id ${w.id}]${w.refresh ? ` · refreshed: cron "${w.refresh.cron}"` : ""} · updated ${w.updatedAt.slice(0, 16)}${w.description ? ` · ${w.description}` : ""}`).join("\n");
      }
      case "widget_delete": {
        if (typeof a.id !== "string" || !a.id.trim()) throw new HttpError(400, "id is required");
        const w = this.remove(a.id.trim());
        return `Widget "${w.title}" deleted${w.taskId ? " with its refresh task" : ""}. If the user still has it on the Home Screen, it now says it is gone: they remove it there.`;
      }
    }
    return "";
  }

  private taskInput(w: StoredWidget, r: WidgetRefresh): TaskInput {
    const schedule = { kind: "cron" as const, expr: r.cron, timezone: r.timezone ?? DEFAULT_TIMEZONE };
    let first: string | undefined;
    let second: string | undefined;
    try {
      first = computeNextRun(schedule, this.now());
      second = first ? computeNextRun(schedule, Date.parse(first)) : undefined;
    } catch (e) {
      throw new HttpError(400, `refresh.cron: ${(e as Error).message}`);
    }
    if (!first) throw new HttpError(400, `refresh.cron "${r.cron}" never runs`);
    if (second && Date.parse(second) - Date.parse(first) < MIN_REFRESH_MS) {
      throw new HttpError(400, "refresh.cron: every 15 minutes at most, iOS does not redraw a widget more often");
    }
    return {
      title: `Widget: ${w.title}`,
      prompt: [
        `Refresh the Home Screen widget "${w.title}" (id ${w.id}).`,
        r.prompt,
        `Then call widget_save with id "${w.id}" and the whole widget again (same layout, new values); leave refresh out to keep this task. If nothing changed, do not call it.`,
        "Reply in one short line: nobody reads this conversation.",
      ].join("\n"),
      schedule,
    };
  }

  private syncTask(w: StoredWidget) {
    const s = this.o.scheduler;
    if (!s) throw new HttpError(503, "scheduled tasks are not available here: save the widget without refresh");
    const input = this.taskInput(w, w.refresh!);
    if (w.taskId) {
      try {
        s.update(w.taskId, { ...input, enabled: true }, true);
        return;
      } catch (e) {
        if (!(e instanceof HttpError && e.status === 404)) throw e;
      }
    }
    w.taskId = s.create({ ...input, botId: w.botId, conversation: "dedicated", notify: false }, "bot").id;
  }

  private dropTask(w: StoredWidget) {
    if (w.taskId) {
      try {
        this.o.scheduler?.remove(w.taskId, true);
      } catch (e) {
        if (!(e instanceof HttpError && e.status === 404)) throw e;
      }
    }
    delete w.taskId;
    delete w.refresh;
  }

  private async fill(b: WidgetBlock, day: RenderDay): Promise<WidgetBlock> {
    const { sql, ...rest } = b;
    let out: WidgetBlock = { ...rest };
    if (b.blocks) out.blocks = await Promise.all(b.blocks.map((x) => this.fill(x, day)));
    try {
      if (sql) {
        const r = await this.o.query(sql);
        if ("error" in r) return forPhone({ ...out, error: r.error }, day);
        out = { ...out, ...fromRows(b, r.columns, r.rows, day.parseAt) };
      }
      return forPhone(out, day);
    } catch (e) {
      const { days: _, shapes: __, ...plain } = out;
      return { ...plain, error: e instanceof WidgetSpecError ? e.message : String(e) };
    }
  }
}

/** The day the phone asks on, in the widget's time zone. */
interface RenderDay {
  today: string;
  parseAt?: (s: string) => string;
}

/** What only the gateway works out: outlines of a drawing, weeks of a heatmap, times of today. */
function forPhone(b: WidgetBlock, day: RenderDay): WidgetBlock {
  switch (b.type) {
    case "drawing":
      return { ...b, shapes: b.shapes?.map((s, i) => outline(s, `shapes[${i}]`)) };
    case "heatmap": {
      const { days, ...rest } = b;
      return days ? { ...rest, cells: heatmapCells(days, day.today, b.max) } : rest;
    }
    case "timeline": {
      const at = (s: string | undefined) => (s && CLOCK.test(s) ? instant(`${day.today}T${s}`, "from", day.parseAt) : s);
      const from = at(b.from);
      let to = at(b.to);
      // « 22:00 » to « 07:00 »: the night that starts today.
      if (from && to && CLOCK.test(b.to!) && Date.parse(to) <= Date.parse(from)) to = new Date(Date.parse(to) + 86_400_000).toISOString();
      return { ...b, ...(from ? { from } : {}), ...(to ? { to } : {}) };
    }
    default:
      return b;
  }
}

function collectErrors(blocks: WidgetBlock[]): string[] {
  return blocks.flatMap((b) => [...(b.error ? [`${b.type}: ${b.error}`] : []), ...collectErrors(b.blocks ?? [])]);
}

/** A query's rows, by column name (or position), into the block's fields: see the `sql` rules of tools.ts. */
export function fromRows(b: WidgetBlock, columns: string[], rows: unknown[][], parseAt?: (s: string) => string): Partial<WidgetBlock> {
  const col = (name: string) => columns.indexOf(name);
  const cell = (row: unknown[] | undefined, name: string, fallback?: number) => {
    if (!row) return undefined;
    const i = col(name);
    const at = i >= 0 ? i : fallback !== undefined && fallback < columns.length ? fallback : -1;
    const v = at >= 0 ? row[at] : undefined;
    return v === null || v === undefined || v === "" ? undefined : v;
  };
  const text = (v: unknown) => (v === undefined ? undefined : typeof v === "number" ? formatNumber(v) : String(v));
  const first = rows[0];
  const optional = (out: Partial<WidgetBlock>, ...names: ("label" | "unit" | "caption")[]) => {
    for (const n of names) {
      const v = text(cell(first, n));
      if (v !== undefined) out[n] = v;
    }
    return out;
  };
  /** A CASE on the value colors the block by its zone. */
  const tinted = (out: Partial<WidgetBlock>) => {
    const c = color(cell(first, "color"), "color");
    if (c) out.color = c;
    return out;
  };
  switch (b.type) {
    case "text":
      return tinted({ text: text(cell(first, "text", 0)) ?? "" });
    case "metric": {
      const out = optional({ value: text(cell(first, "value", 0)) ?? "–" }, "label", "unit", "caption");
      const trend = cell(first, "trend");
      if ((TRENDS as readonly unknown[]).includes(trend)) out.trend = trend as WidgetBlock["trend"];
      const delta = text(cell(first, "delta"));
      if (delta !== undefined) out.delta = delta;
      return tinted(out);
    }
    case "list": {
      const max = b.max ?? 20;
      return {
        items: rows.slice(0, max).map((r, i) =>
          item(
            {
              title: text(cell(r, "title", 0)) ?? "–",
              subtitle: text(cell(r, "subtitle")),
              value: text(cell(r, "value")),
              symbol: cell(r, "symbol"),
              color: cell(r, "color"),
              done: cell(r, "done"),
              reminder: cell(r, "reminder"),
              url: cell(r, "url"),
            },
            `row ${i + 1}`,
          ),
        ),
      };
    }
    case "gauge": {
      const n = (name: "min" | "max") => {
        const v = Number(cell(first, name));
        return cell(first, name) !== undefined && Number.isFinite(v) ? { [name]: v } : {};
      };
      const value = cell(first, "value", 0);
      // Nothing measured yet: an empty gauge that says so.
      if (value === undefined) return optional({ text: "–", ...n("min"), ...n("max") }, "label", "unit", "caption");
      if (!Number.isFinite(Number(value))) throw new WidgetSpecError("gauge: value must be a number");
      const out: Partial<WidgetBlock> = { amount: Number(value), ...n("min"), ...n("max") };
      const center = text(cell(first, "text"));
      if (center !== undefined) out.text = center;
      return tinted(optional(out, "label", "unit", "caption"));
    }
    case "split":
      return { parts: rows.slice(0, 8).map((r, i) => part({ label: text(cell(r, "label")) ?? text(cell(r, "title", 0)), value: cell(r, "value", 1) ?? 0, text: text(cell(r, "text")), color: cell(r, "color") }, `row ${i + 1}`)) };
    case "heatmap":
      return { days: rows.map((r) => heatmapDay(cell(r, "date", 0), cell(r, "value", 1) ?? 0)).filter((d) => d !== undefined) };
    case "timeline":
      return {
        spans: checkSpans(
          rows.slice(0, 60).map((r, i) => span({ start: cell(r, "start", 0), end: cell(r, "end", 1), label: text(cell(r, "label")) ?? text(cell(r, "title")), color: cell(r, "color"), lane: text(cell(r, "lane")) }, `row ${i + 1}`, parseAt)),
          "timeline",
        ),
      };
    case "dots": {
      if (col("done") >= 0) return { items: rows.slice(0, 20).map((r, i) => item({ title: text(cell(r, "title", 0)) ?? "·", done: cell(r, "done") ?? 0, color: cell(r, "color"), symbol: cell(r, "symbol") }, `row ${i + 1}`)) };
      const value = Number(cell(first, "value", 0) ?? 0);
      const total = cell(first, "total") === undefined ? b.total : Number(cell(first, "total"));
      if (!Number.isFinite(value) || !total || !Number.isInteger(total) || total < 1 || total > 20) throw new WidgetSpecError("dots: value and total (1 to 20), or one row a dot with title and done");
      return tinted(optional({ amount: value, total }, "label", "caption"));
    }
    case "chips":
      return { items: rows.slice(0, b.max ?? 20).map((r, i) => item({ title: text(cell(r, "title", 0)) ?? "–", symbol: cell(r, "symbol"), color: cell(r, "color") }, `row ${i + 1}`)) };
    case "icon": {
      const s = cell(first, "symbol", 0);
      return tinted(typeof s === "string" && /^[a-z0-9.]+$/.test(s) ? { symbol: s } : {});
    }
    case "progress": {
      const v = Number(cell(first, "value", 0));
      const total = cell(first, "total") === undefined ? 1 : Number(cell(first, "total"));
      const out: Partial<WidgetBlock> = { progress: Number.isFinite(v) && Number.isFinite(total) && total > 0 ? Math.max(0, Math.min(1, v / total)) : 0 };
      return tinted(optional(out, "label", "caption"));
    }
    case "ring": {
      const value = cell(first, "value", 0);
      // No row, or no value yet (last night not synced): an empty ring that says so, not 0 %.
      if (value === undefined) return optional({ progress: 0, text: "–" }, "label", "caption");
      const out: Partial<WidgetBlock> = { progress: share(value, cell(first, "total"), "ring") };
      const center = text(cell(first, "text"));
      if (center !== undefined) out.text = center;
      return tinted(optional(out, "label", "caption"));
    }
    case "countdown": {
      const to = instant(cell(first, "to", 0), "to", parseAt);
      const from = instant(cell(first, "from"), "from", parseAt);
      return optional({ ...(to ? { to } : {}), ...(from ? { from } : {}) }, "label");
    }
    case "chart":
      // A day with no measure is left out, not drawn as 0.
      return { points: rows.filter((r) => cell(r, "y", 1) !== undefined).slice(0, 60).map((r, i) => point({ x: cell(r, "x", 0), y: cell(r, "y", 1), low: cell(r, "low"), color: cell(r, "color") }, `row ${i + 1}`)) };
    default:
      return {};
  }
}

function formatNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}
