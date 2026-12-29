// Home Screen widgets a bot makes from a description (`widget_save`): a small declarative layout the iPhone draws
// with SwiftUI (ios/Widgets/CustomWidget*.swift). The gateway checks it here, keeps it, and fills the blocks that
// read Nuo's data with `sql` each time a widget asks (service.ts).

export const BLOCK_TYPES = ["header", "text", "metric", "list", "progress", "ring", "countdown", "chart", "row", "button", "divider", "spacer"] as const;
export type BlockType = (typeof BLOCK_TYPES)[number];

/** Blocks whose values can come from a read-only query of data.db instead of being written in. */
export const SQL_BLOCKS: ReadonlySet<BlockType> = new Set(["text", "metric", "list", "progress", "ring", "countdown", "chart"]);

export const TEXT_STYLES = ["title", "headline", "body", "caption", "big"] as const;
export const NAMED_COLORS = ["accent", "primary", "secondary", "green", "red", "orange", "yellow", "blue", "purple", "pink", "teal", "gray"] as const;

export const MAX_WIDGETS = 30;
const MAX_BLOCKS = 40;
const MAX_ITEMS = 20;
const MAX_POINTS = 60;
/** Rings nested in another one: more would leave no room in the middle. */
const MAX_INNER_RINGS = 2;
const MAX_TEXT = 400;
const MAX_SQL = 4000;
const MAX_JSON_BYTES = 48 * 1024;
export const ID = /^[a-z0-9][a-z0-9-]{0,47}$/;

export class WidgetSpecError extends Error {}

export interface WidgetItem {
  title: string;
  subtitle?: string;
  value?: string;
  symbol?: string;
  color?: string;
  done?: boolean;
}

export interface WidgetPoint {
  x: string;
  y: number;
}

export interface WidgetBlock {
  type: BlockType;
  text?: string;
  style?: (typeof TEXT_STYLES)[number];
  color?: string;
  align?: "leading" | "center" | "trailing";
  lines?: number;
  symbol?: string;
  label?: string;
  value?: string;
  unit?: string;
  caption?: string;
  items?: WidgetItem[];
  max?: number;
  /** progress, ring: 0 to 1. */
  progress?: number;
  /** countdown: the instant counted down to (ISO 8601). */
  to?: string;
  /** countdown: timer (01:23:45), relative (« in 3 days ») or date. */
  format?: "timer" | "relative" | "date";
  /** chart: line or bar. */
  kind?: "line" | "bar";
  points?: WidgetPoint[];
  /** row: what sits side by side. ring: the rings nested in it, from the outside in. */
  blocks?: WidgetBlock[];
  url?: string;
  sql?: string;
  /** Filled by the gateway when the block's query failed. */
  error?: string;
}

export interface WidgetRefresh {
  cron: string;
  prompt: string;
  timezone?: string;
}

/** What the bot gives; `small`, `large` and `lock` replace `blocks` in that size. */
export interface WidgetDef {
  title: string;
  description?: string;
  tint?: string;
  /** One color, or two for a top-to-bottom gradient. */
  background?: string[];
  link?: string;
  blocks: WidgetBlock[];
  small?: WidgetBlock[];
  large?: WidgetBlock[];
  lock?: WidgetBlock[];
}

export interface StoredWidget extends WidgetDef {
  id: string;
  botId: string;
  /** The scheduled task that has the bot refresh the widget. */
  taskId?: string;
  refresh?: WidgetRefresh;
  createdAt: string;
  updatedAt: string;
}

type Raw = Record<string, unknown>;

const isObject = (v: unknown): v is Raw => !!v && typeof v === "object" && !Array.isArray(v);
const present = (v: unknown) => v !== undefined && v !== null && v !== "";

function str(v: unknown, field: string, max = MAX_TEXT): string | undefined {
  if (!present(v)) return undefined;
  if (typeof v === "number" || typeof v === "boolean") v = String(v);
  if (typeof v !== "string") throw new WidgetSpecError(`${field} must be text`);
  const s = v.trim();
  if (s.length > max) throw new WidgetSpecError(`${field} is ${s.length} characters long: ${max} at most`);
  return s || undefined;
}

export function color(v: unknown, field: string): string | undefined {
  const s = str(v, field, 20);
  if (s === undefined) return undefined;
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toUpperCase();
  if ((NAMED_COLORS as readonly string[]).includes(s)) return s;
  throw new WidgetSpecError(`${field} must be a color "#RRGGBB" or one of ${NAMED_COLORS.join(", ")}`);
}

/** https links open in Safari, nuo:// ones in the app (nuo://bot/<id>/new, nuo://reminders…), tel: and mailto: too. */
export function link(v: unknown, field: string): string | undefined {
  const s = str(v, field, 1000);
  if (s === undefined) return undefined;
  let url: URL;
  try {
    url = new URL(s);
  } catch {
    throw new WidgetSpecError(`${field} must be a full link (https://…, nuo://…)`);
  }
  if (!["https:", "http:", "nuo:", "tel:", "mailto:", "shortcuts:"].includes(url.protocol)) throw new WidgetSpecError(`${field}: only https, nuo, tel, mailto and shortcuts links open from a widget`);
  return s;
}

function symbol(v: unknown, field: string): string | undefined {
  const s = str(v, field, 60);
  if (s !== undefined && !/^[a-z0-9.]+$/.test(s)) throw new WidgetSpecError(`${field} must be an SF Symbols name such as "calendar" or "flame.fill"`);
  return s;
}

function int(v: unknown, field: string, min: number, max: number): number | undefined {
  if (!present(v)) return undefined;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new WidgetSpecError(`${field} must be a whole number from ${min} to ${max}`);
  return n;
}

function oneOf<T extends string>(v: unknown, field: string, allowed: readonly T[]): T | undefined {
  if (!present(v)) return undefined;
  if (typeof v !== "string" || !(allowed as readonly string[]).includes(v)) throw new WidgetSpecError(`${field} must be one of ${allowed.join(", ")}`);
  return v as T;
}

/** A date with no offset is a wall-clock time in `tz`; `parseAt` comes from the scheduler tools. */
export function instant(v: unknown, field: string, parseAt?: (s: string) => string): string | undefined {
  const s = str(v, field, 40);
  if (s === undefined) return undefined;
  if (parseAt && /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(s)) return parseAt(s);
  const t = Date.parse(s);
  if (!Number.isFinite(t)) throw new WidgetSpecError(`${field}: invalid date "${s}", use 2026-12-24T18:00`);
  return new Date(t).toISOString();
}

export function item(raw: unknown, field: string): WidgetItem {
  if (typeof raw === "string") raw = { title: raw };
  if (!isObject(raw)) throw new WidgetSpecError(`${field} must be an object with a title`);
  const title = str(raw.title, `${field}.title`);
  if (!title) throw new WidgetSpecError(`${field}.title is required`);
  const out: WidgetItem = { title };
  const subtitle = str(raw.subtitle, `${field}.subtitle`);
  const value = str(raw.value, `${field}.value`, 60);
  const sym = symbol(raw.symbol, `${field}.symbol`);
  const c = color(raw.color, `${field}.color`);
  if (subtitle) out.subtitle = subtitle;
  if (value) out.value = value;
  if (sym) out.symbol = sym;
  if (c) out.color = c;
  if (raw.done !== undefined && raw.done !== null) out.done = raw.done === true || raw.done === 1 || raw.done === "1";
  return out;
}

export function point(raw: unknown, field: string): WidgetPoint {
  if (typeof raw === "number") raw = { x: "", y: raw };
  if (!isObject(raw)) throw new WidgetSpecError(`${field} must be {"x","y"}`);
  const y = Number(raw.y);
  if (!Number.isFinite(y)) throw new WidgetSpecError(`${field}.y must be a number`);
  return { x: str(raw.x, `${field}.x`, 40) ?? "", y };
}

function fraction(v: unknown, field: string): number {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 1) throw new WidgetSpecError(`${field} must be a number from 0 to 1`);
  return n;
}

/** How full a ring is. The total is asked for: a recovery of 34 given alone would otherwise draw a full ring. */
export function share(value: unknown, total: unknown, field: string): number {
  if (!present(total)) throw new WidgetSpecError(`${field}: a ring needs total beside value (100 for a percentage)`);
  const v = Number(value);
  const t = Number(total);
  if (!Number.isFinite(v) || !Number.isFinite(t) || t <= 0) throw new WidgetSpecError(`${field}: value and total must be numbers, total above 0`);
  return Math.max(0, Math.min(1, v / t));
}

function block(raw: unknown, field: string, depth: number, count: { n: number }, parseAt?: (s: string) => string): WidgetBlock {
  if (!isObject(raw)) throw new WidgetSpecError(`${field} must be an object with a type`);
  const type = oneOf(raw.type, `${field}.type`, BLOCK_TYPES);
  if (!type) throw new WidgetSpecError(`${field}.type is required (${BLOCK_TYPES.join(", ")})`);
  if (++count.n > MAX_BLOCKS) throw new WidgetSpecError(`a layout has ${MAX_BLOCKS} blocks at most`);
  const b: WidgetBlock = { type };
  const set = <K extends keyof WidgetBlock>(k: K, v: WidgetBlock[K] | undefined) => {
    if (v !== undefined) b[k] = v;
  };
  const sql = str(raw.sql, `${field}.sql`, MAX_SQL);
  if (sql) {
    if (!SQL_BLOCKS.has(type)) throw new WidgetSpecError(`${field}: a ${type} block takes no sql`);
    if (!/^(select|with)\b/i.test(sql)) throw new WidgetSpecError(`${field}.sql must be a single SELECT`);
    b.sql = sql;
  }
  set("color", color(raw.color, `${field}.color`));
  set("symbol", symbol(raw.symbol, `${field}.symbol`));
  switch (type) {
    case "header":
      set("text", str(raw.text ?? raw.title, `${field}.text`, 80));
      if (!b.text && !b.symbol) throw new WidgetSpecError(`${field}: a header needs text or a symbol`);
      break;
    case "text":
      set("text", str(raw.text, `${field}.text`));
      set("style", oneOf(raw.style, `${field}.style`, TEXT_STYLES));
      set("align", oneOf(raw.align, `${field}.align`, ["leading", "center", "trailing"] as const));
      set("lines", int(raw.lines, `${field}.lines`, 1, 12));
      if (!b.text && !sql) throw new WidgetSpecError(`${field}: a text block needs text or sql`);
      break;
    case "metric":
      set("label", str(raw.label, `${field}.label`, 80));
      set("value", str(raw.value, `${field}.value`, 40));
      set("unit", str(raw.unit, `${field}.unit`, 20));
      set("caption", str(raw.caption, `${field}.caption`, 120));
      if (b.value === undefined && !sql) throw new WidgetSpecError(`${field}: a metric needs value or sql`);
      break;
    case "list": {
      set("max", int(raw.max, `${field}.max`, 1, MAX_ITEMS));
      if (raw.items !== undefined && raw.items !== null) {
        if (!Array.isArray(raw.items)) throw new WidgetSpecError(`${field}.items must be a list`);
        if (raw.items.length > MAX_ITEMS) throw new WidgetSpecError(`${field}.items: ${MAX_ITEMS} at most`);
        b.items = raw.items.map((x, i) => item(x, `${field}.items[${i}]`));
      }
      if (!b.items && !sql) throw new WidgetSpecError(`${field}: a list needs items or sql`);
      break;
    }
    case "progress": {
      set("label", str(raw.label, `${field}.label`, 80));
      set("caption", str(raw.caption, `${field}.caption`, 120));
      if (present(raw.value)) {
        const v = Number(raw.value);
        const total = present(raw.total) ? Number(raw.total) : 1;
        if (!Number.isFinite(v) || !Number.isFinite(total) || total <= 0) throw new WidgetSpecError(`${field}: value (and total) must be numbers, total above 0`);
        b.progress = Math.max(0, Math.min(1, v / total));
      } else if (present(raw.progress)) {
        // What widget_list gives back, saved again as it is.
        b.progress = fraction(raw.progress, `${field}.progress`);
      }
      if (b.progress === undefined && !sql) throw new WidgetSpecError(`${field}: a progress needs value (0 to 1, or with total) or sql`);
      break;
    }
    case "ring":
      set("label", str(raw.label, `${field}.label`, 80));
      set("caption", str(raw.caption, `${field}.caption`, 120));
      set("text", str(raw.text, `${field}.text`, 12));
      set("align", oneOf(raw.align, `${field}.align`, ["leading", "center", "trailing"] as const));
      if (present(raw.value)) b.progress = share(raw.value, raw.total, field);
      else if (present(raw.progress)) b.progress = fraction(raw.progress, `${field}.progress`);
      if (b.progress === undefined && !sql) throw new WidgetSpecError(`${field}: a ring needs value and total, or sql`);
      if (raw.blocks !== undefined && raw.blocks !== null) {
        if (!Array.isArray(raw.blocks)) throw new WidgetSpecError(`${field}.blocks must be a list of rings`);
        if (raw.blocks.length > MAX_INNER_RINGS) throw new WidgetSpecError(`${field}: ${MAX_INNER_RINGS} rings nested in a ring at most`);
        const inner = raw.blocks.map((x, i) => {
          const at = `${field}.blocks[${i}]`;
          if (!isObject(x) || (present(x.type) && x.type !== "ring")) throw new WidgetSpecError(`${at}: only rings nest in a ring`);
          if (x.blocks !== undefined && x.blocks !== null) throw new WidgetSpecError(`${at}: list the nested rings together in the outer one's blocks`);
          return block({ ...x, type: "ring" }, at, depth + 1, count, parseAt);
        });
        if (inner.length) b.blocks = inner;
      }
      break;
    case "countdown":
      set("label", str(raw.label, `${field}.label`, 80));
      set("to", instant(raw.to, `${field}.to`, parseAt));
      set("format", oneOf(raw.format, `${field}.format`, ["timer", "relative", "date"] as const));
      if (!b.to && !sql) throw new WidgetSpecError(`${field}: a countdown needs to (a date) or sql`);
      break;
    case "chart":
      set("label", str(raw.label, `${field}.label`, 80));
      set("kind", oneOf(raw.kind, `${field}.kind`, ["line", "bar"] as const));
      if (raw.points !== undefined && raw.points !== null) {
        if (!Array.isArray(raw.points)) throw new WidgetSpecError(`${field}.points must be a list`);
        if (raw.points.length > MAX_POINTS) throw new WidgetSpecError(`${field}.points: ${MAX_POINTS} at most`);
        b.points = raw.points.map((p, i) => point(p, `${field}.points[${i}]`));
      }
      if (!b.points && !sql) throw new WidgetSpecError(`${field}: a chart needs points or sql`);
      break;
    case "row":
      if (depth > 0) throw new WidgetSpecError(`${field}: a row cannot hold another row`);
      if (!Array.isArray(raw.blocks) || !raw.blocks.length) throw new WidgetSpecError(`${field}: a row needs blocks`);
      if (raw.blocks.length > 4) throw new WidgetSpecError(`${field}: a row holds 4 blocks at most`);
      b.blocks = raw.blocks.map((x, i) => block(x, `${field}.blocks[${i}]`, depth + 1, count, parseAt));
      break;
    case "button":
      set("text", str(raw.text ?? raw.label, `${field}.text`, 40));
      set("url", link(raw.url, `${field}.url`));
      if (!b.text || !b.url) throw new WidgetSpecError(`${field}: a button needs text and url`);
      break;
    case "divider":
    case "spacer":
      break;
  }
  return b;
}

function layout(raw: unknown, field: string, parseAt?: (s: string) => string): WidgetBlock[] | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (!Array.isArray(raw)) throw new WidgetSpecError(`${field} must be a list of blocks`);
  const count = { n: 0 };
  return raw.map((x, i) => block(x, `${field}[${i}]`, 0, count, parseAt));
}

export function parseRefresh(raw: unknown): WidgetRefresh | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null || raw === false) return null;
  if (!isObject(raw)) throw new WidgetSpecError('refresh must be {"cron","prompt"} or null');
  const cron = str(raw.cron, "refresh.cron", 100);
  const prompt = str(raw.prompt, "refresh.prompt", 2000);
  if (!cron || !prompt) throw new WidgetSpecError("refresh needs cron and prompt");
  const timezone = str(raw.timezone, "refresh.timezone", 60);
  return { cron, prompt, ...(timezone ? { timezone } : {}) };
}

/** The bot's arguments, checked; throws WidgetSpecError with what to fix. */
export function parseDef(a: Raw, parseAt?: (s: string) => string): WidgetDef {
  if (Buffer.byteLength(JSON.stringify(a)) > MAX_JSON_BYTES) throw new WidgetSpecError(`the widget is over ${MAX_JSON_BYTES / 1024} KB: keep it to what fits on a Home Screen`);
  const title = str(a.title, "title", 60);
  if (!title) throw new WidgetSpecError("title is required: the name the user picks in the widget's settings");
  const blocks = layout(a.blocks, "blocks", parseAt);
  if (!blocks?.length) throw new WidgetSpecError("blocks is required: the layout, a list of blocks");
  const def: WidgetDef = { title, blocks };
  const description = str(a.description, "description", 200);
  const tint = color(a.tint, "tint");
  const bg = a.background;
  const background = bg === undefined || bg === null ? undefined : (Array.isArray(bg) ? bg : [bg]).map((c, i) => color(c, `background[${i}]`)).filter((c): c is string => !!c);
  if (background && background.length > 2) throw new WidgetSpecError("background: one color, or two for a gradient");
  const l = link(a.link, "link");
  if (description) def.description = description;
  if (tint) def.tint = tint;
  if (background?.length) def.background = background;
  if (l) def.link = l;
  for (const k of ["small", "large", "lock"] as const) {
    const v = layout(a[k], k, parseAt);
    if (v?.length) def[k] = v;
  }
  return def;
}

/** A free id from the title: « Prochain vol » → prochain-vol. */
export function slugFor(title: string, taken: (id: string) => boolean): string {
  const base =
    title
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "widget";
  let id = base;
  for (let n = 2; taken(id); n++) id = `${base}-${n}`;
  return id;
}
