import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { HttpError } from "../bots/service";
import type { QueryResult } from "../data/dashboards";
import type { ScheduledTask } from "../protocol";
import { computeNextRun, type TaskInput } from "../scheduler/scheduler";
import { isValidTimeZone } from "../scheduler/cron";
import { color, ID, instant, item, MAX_WIDGETS, parseDef, parseRefresh, point, share, slugFor, type StoredWidget, type WidgetBlock, type WidgetDef, type WidgetRefresh, WidgetSpecError } from "./spec";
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
    const fill = async (blocks: WidgetBlock[] | undefined) => (blocks ? Promise.all(blocks.map((b) => this.fill(b))) : undefined);
    const [blocks, small, large, lock] = await Promise.all([fill(w.blocks), fill(w.small), fill(w.large), fill(w.lock)]);
    return {
      id: w.id,
      botId: w.botId,
      title: w.title,
      ...(w.description ? { description: w.description } : {}),
      ...(w.tint ? { tint: w.tint } : {}),
      ...(w.background ? { background: w.background } : {}),
      ...(w.link ? { link: w.link } : {}),
      blocks: blocks!,
      ...(small ? { small } : {}),
      ...(large ? { large } : {}),
      ...(lock ? { lock } : {}),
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
        const errors = collectErrors(preview.blocks).concat(collectErrors(preview.small ?? []), collectErrors(preview.large ?? []), collectErrors(preview.lock ?? []));
        const lines = [
          `Widget ${created ? "made" : "updated"}: "${widget.title}" (id ${widget.id}).`,
          widget.refresh ? `It is refreshed by a scheduled task (cron "${widget.refresh.cron}"), in which you call widget_save again with the new values.` : "No refresh task: the written values stay as they are; sql blocks and countdowns stay current by themselves.",
          ...(errors.length ? [`Some queries failed, fix them: ${errors.join("; ")}`] : []),
        ];
        if (created) {
          lines.push(
            "Tell the user how to put it on the Home Screen: touch and hold the Home Screen, tap Edit › Add Widget, choose Nuo › « My widget » in the size they want, then touch and hold the widget, Edit Widget, and pick it by its title. Changes you make later show up there by themselves.",
          );
        }
        return lines.join("\n");
      }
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

  private async fill(b: WidgetBlock): Promise<WidgetBlock> {
    const { sql, ...rest } = b;
    const out: WidgetBlock = { ...rest };
    if (b.blocks) out.blocks = await Promise.all(b.blocks.map((x) => this.fill(x)));
    if (!sql) return out;
    const r = await this.o.query(sql);
    if ("error" in r) return { ...out, error: r.error };
    try {
      return { ...out, ...fromRows(b, r.columns, r.rows) };
    } catch (e) {
      return { ...out, error: e instanceof WidgetSpecError ? e.message : String(e) };
    }
  }
}

function collectErrors(blocks: WidgetBlock[]): string[] {
  return blocks.flatMap((b) => [...(b.error ? [`${b.type}: ${b.error}`] : []), ...collectErrors(b.blocks ?? [])]);
}

/** A query's rows, by column name (or position), into the block's fields: see the `sql` rules of tools.ts. */
export function fromRows(b: WidgetBlock, columns: string[], rows: unknown[][]): Partial<WidgetBlock> {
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
  switch (b.type) {
    case "text":
      return { text: text(cell(first, "text", 0)) ?? "" };
    case "metric":
      return optional({ value: text(cell(first, "value", 0)) ?? "–" }, "label", "unit", "caption");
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
            },
            `row ${i + 1}`,
          ),
        ),
      };
    }
    case "progress": {
      const v = Number(cell(first, "value", 0));
      const total = cell(first, "total") === undefined ? 1 : Number(cell(first, "total"));
      const out: Partial<WidgetBlock> = { progress: Number.isFinite(v) && Number.isFinite(total) && total > 0 ? Math.max(0, Math.min(1, v / total)) : 0 };
      return optional(out, "label", "caption");
    }
    case "ring": {
      const value = cell(first, "value", 0);
      // No row, or no value yet (last night not synced): an empty ring that says so, not 0 %.
      if (value === undefined) return optional({ progress: 0, text: "–" }, "label", "caption");
      const out: Partial<WidgetBlock> = { progress: share(value, cell(first, "total"), "ring") };
      const center = text(cell(first, "text"));
      if (center !== undefined) out.text = center;
      const c = color(cell(first, "color"), "color");
      if (c) out.color = c;
      return optional(out, "label", "caption");
    }
    case "countdown": {
      const to = instant(cell(first, "to", 0), "to");
      return optional(to ? { to } : {}, "label");
    }
    case "chart":
      return { points: rows.slice(0, 60).map((r, i) => point({ x: cell(r, "x", 0), y: cell(r, "y", 1) }, `row ${i + 1}`)) };
    default:
      return {};
  }
}

function formatNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}
