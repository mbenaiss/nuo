// Home Screen widgets a bot makes from a description (`widget_save`): a small declarative layout the iPhone draws
// with SwiftUI (ios/Widgets/CustomWidget*.swift). The gateway checks it here, keeps it, and fills the blocks that
// read Nuo's data with `sql` each time a widget asks (service.ts).

import { arc, DrawingError, ellipse, parsePath, rect, type Segment } from "./drawing";
import { heatmapDay, type HeatmapDay } from "./heatmap";

export const BLOCK_TYPES = [
  "header", "text", "metric", "list", "progress", "ring", "gauge", "countdown", "chart", "split", "heatmap", "timeline", "dots", "chips", "icon", "drawing",
  "row", "column", "card", "button", "divider", "spacer",
] as const;
export type BlockType = (typeof BLOCK_TYPES)[number];

/** Blocks whose values can come from a read-only query of data.db instead of being written in. */
export const SQL_BLOCKS: ReadonlySet<BlockType> = new Set([
  "text", "metric", "list", "progress", "ring", "gauge", "countdown", "chart", "split", "heatmap", "timeline", "dots", "chips", "icon",
]);
/** The layouts of a widget, besides `blocks`: each replaces it in one place. */
export const LAYOUTS = ["small", "large", "extraLarge", "lock", "circle", "inline"] as const;
const CIRCLE_BLOCKS: ReadonlySet<BlockType> = new Set(["ring", "gauge", "metric", "icon", "text", "countdown", "drawing"]);
const INLINE_BLOCKS: ReadonlySet<BlockType> = new Set(["text", "metric", "countdown"]);

export const TEXT_STYLES = ["title", "headline", "body", "caption", "big"] as const;
export const FONTS = ["rounded", "serif", "mono"] as const;
export const WEIGHTS = ["light", "regular", "medium", "semibold", "bold", "black"] as const;
export const TRENDS = ["up", "down", "flat"] as const;
export const COUNTDOWN_FORMATS = ["timer", "relative", "date", "bar", "ring"] as const;
export const CHART_KINDS = ["line", "area", "bar", "point", "range"] as const;
export const SPLIT_KINDS = ["bar", "donut"] as const;
export const NAMED_COLORS = ["accent", "primary", "secondary", "green", "red", "orange", "yellow", "blue", "purple", "pink", "teal", "gray"] as const;

export const MAX_WIDGETS = 30;
const MAX_BLOCKS = 60;
/** row, column and card inside one another. */
const MAX_DEPTH = 3;
const MAX_ITEMS = 20;
const MAX_POINTS = 60;
/** Rings nested in another one: more would leave no room in the middle. */
const MAX_INNER_RINGS = 2;
const MAX_ZONES = 8;
const MAX_PARTS = 8;
const MAX_DAYS = 400;
const MAX_SPANS = 60;
const MAX_LANES = 6;
const MAX_DOTS = 20;
const MAX_SHAPES = 120;
const MAX_SEGMENTS = 3000;
const MAX_CANVAS = 1000;
const MAX_TEXT = 400;
const MAX_SQL = 4000;
const MAX_JSON_BYTES = 48 * 1024;
/** A time of the day, « 07:30 ». */
export const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;
export const ID = /^[a-z0-9][a-z0-9-]{0,47}$/;

export class WidgetSpecError extends Error {}

export interface WidgetItem {
  title: string;
  subtitle?: string;
  value?: string;
  symbol?: string;
  color?: string;
  done?: boolean;
  /** Id of a reminder the row's circle ticks off. */
  reminder?: string;
  /** What a tap on the row opens. */
  url?: string;
}

export interface WidgetPoint {
  x: string;
  y: number;
  /** chart of kind range: the bottom of the bar, y being its top. */
  low?: number;
  color?: string;
}

/** gauge: the color up to this value. */
export interface WidgetZone {
  to: number;
  color: string;
}

/** split: a share of the whole. */
export interface WidgetPart {
  label?: string;
  value: number;
  text?: string;
  color?: string;
}

/** timeline: a stretch of time, in a named lane when there are several. */
export interface WidgetSpan {
  start: string;
  end: string;
  label?: string;
  color?: string;
  lane?: string;
}

export const SHAPE_KINDS = ["path", "circle", "ellipse", "rect", "line", "arc", "text", "symbol"] as const;
export interface WidgetShape {
  kind: (typeof SHAPE_KINDS)[number];
  fill?: string;
  /** With fill: the bottom color of a top-to-bottom gradient. */
  fillTo?: string;
  stroke?: string;
  strokeWidth?: number;
  dash?: number[];
  opacity?: number;
  d?: string;
  text?: string;
  symbol?: string;
  weight?: (typeof WEIGHTS)[number];
  anchor?: "start" | "middle" | "end";
  cx?: number;
  cy?: number;
  r?: number;
  rx?: number;
  ry?: number;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  radius?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  from?: number;
  to?: number;
  size?: number;
  /** What the phone draws for every kind but text and symbol (drawing.ts), written by the gateway. */
  path?: Segment[];
}

export interface WidgetBlock {
  type: BlockType;
  text?: string;
  style?: (typeof TEXT_STYLES)[number];
  font?: (typeof FONTS)[number];
  weight?: (typeof WEIGHTS)[number];
  italic?: boolean;
  /** text, icon: in points. */
  size?: number;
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
  /** metric: an arrow, and what changed. */
  trend?: (typeof TRENDS)[number];
  delta?: string;
  deltaColor?: string;
  /** gauge, dots: the value itself. */
  amount?: number;
  min?: number;
  /** dots: how many there are. */
  total?: number;
  zones?: WidgetZone[];
  parts?: WidgetPart[];
  days?: HeatmapDay[];
  /** heatmap, filled by the gateway from days (heatmap.ts). */
  cells?: (number | null)[];
  spans?: WidgetSpan[];
  /** icon: the colors of the symbol's layers. */
  colors?: string[];
  /** card: its own color; left out, a light tile. */
  background?: string;
  /** drawing. */
  width?: number;
  height?: number;
  shapes?: WidgetShape[];
  /** progress, ring: 0 to 1. */
  progress?: number;
  /** countdown: the instant counted down to; timeline: the end of what is shown (ISO 8601). */
  to?: string;
  /** countdown of format bar or ring, timeline: the start. */
  from?: string;
  /** countdown: timer (01:23:45), relative (« in 3 days »), date, or a bar or ring that empties by itself. */
  format?: (typeof COUNTDOWN_FORMATS)[number];
  /** chart: line, area, bar, point or range; split: bar or donut. */
  kind?: (typeof CHART_KINDS)[number] | (typeof SPLIT_KINDS)[number];
  /** chart: a dashed line at this value. */
  goal?: number;
  /** chart: the first and last x, and the top value, written around it. */
  axis?: boolean;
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

/** What the bot gives; the layouts of LAYOUTS replace `blocks` in their place. */
export interface WidgetDef {
  title: string;
  description?: string;
  tint?: string;
  /** One color, or two or three for a top-to-bottom gradient. */
  background?: string[];
  link?: string;
  blocks: WidgetBlock[];
  small?: WidgetBlock[];
  large?: WidgetBlock[];
  /** The iPad's widest size. */
  extraLarge?: WidgetBlock[];
  lock?: WidgetBlock[];
  /** One block: the Lock Screen's round size, and the watch's. */
  circle?: WidgetBlock[];
  /** One block: the line above the Lock Screen's clock, and the watch face's. */
  inline?: WidgetBlock[];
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

function num(v: unknown, field: string, min = -1e12, max = 1e12): number | undefined {
  if (!present(v)) return undefined;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) throw new WidgetSpecError(min === -1e12 ? `${field} must be a number` : `${field} must be a number from ${min} to ${max}`);
  return n;
}

function bool(v: unknown): boolean | undefined {
  return present(v) ? v === true || v === 1 || v === "1" || v === "true" : undefined;
}

function list<T>(v: unknown, field: string, max: number, read: (x: unknown, at: string) => T): T[] | undefined {
  if (v === undefined || v === null) return undefined;
  if (!Array.isArray(v)) throw new WidgetSpecError(`${field} must be a list`);
  if (v.length > max) throw new WidgetSpecError(`${field}: ${max} at most`);
  return v.map((x, i) => read(x, `${field}[${i}]`));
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
  const reminder = str(raw.reminder, `${field}.reminder`, 80);
  const url = link(raw.url, `${field}.url`);
  if (raw.done !== undefined && raw.done !== null) out.done = raw.done === true || raw.done === 1 || raw.done === "1";
  if (reminder) out.reminder = reminder;
  if (url) out.url = url;
  return out;
}

export function zone(raw: unknown, field: string): WidgetZone {
  if (!isObject(raw)) throw new WidgetSpecError(`${field} must be {"to","color"}`);
  const to = num(raw.to, `${field}.to`);
  const c = color(raw.color, `${field}.color`);
  if (to === undefined || !c) throw new WidgetSpecError(`${field} needs to (the value it goes up to) and color`);
  return { to, color: c };
}

export function part(raw: unknown, field: string): WidgetPart {
  if (!isObject(raw)) throw new WidgetSpecError(`${field} must be {"label","value","color"}`);
  const value = num(raw.value, `${field}.value`, 0, 1e12);
  if (value === undefined) throw new WidgetSpecError(`${field}.value is required`);
  return clean({ label: str(raw.label ?? raw.title, `${field}.label`, 40), value, text: str(raw.text, `${field}.text`, 20), color: color(raw.color, `${field}.color`) });
}

export function span(raw: unknown, field: string, parseAt?: (s: string) => string): WidgetSpan {
  if (!isObject(raw)) throw new WidgetSpecError(`${field} must be {"start","end","label"}`);
  const start = instant(raw.start, `${field}.start`, parseAt);
  const end = instant(raw.end, `${field}.end`, parseAt);
  if (!start || !end) throw new WidgetSpecError(`${field} needs start and end`);
  if (Date.parse(end) < Date.parse(start)) throw new WidgetSpecError(`${field}: end is before start`);
  return clean({ start, end, label: str(raw.label ?? raw.title, `${field}.label`, 60), color: color(raw.color, `${field}.color`), lane: str(raw.lane, `${field}.lane`, 20) });
}

/** A query's rows come here too. */
export function checkSpans(spans: WidgetSpan[], field: string): WidgetSpan[] {
  if (new Set(spans.map((s) => s.lane)).size > MAX_LANES) throw new WidgetSpecError(`${field}: ${MAX_LANES} lanes at most`);
  return spans;
}

function clean<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
}

/** What each kind of shape needs, in the canvas' units. */
const SHAPE_NUMBERS: Record<WidgetShape["kind"], (keyof WidgetShape)[]> = {
  path: [],
  circle: ["cx", "cy", "r"],
  ellipse: ["cx", "cy", "rx", "ry"],
  rect: ["x", "y", "w", "h"],
  line: ["x1", "y1", "x2", "y2"],
  arc: ["cx", "cy", "r", "from", "to"],
  text: ["x", "y"],
  symbol: ["x", "y"],
};

function shape(raw: unknown, field: string): WidgetShape {
  if (!isObject(raw)) throw new WidgetSpecError(`${field} must be an object with a kind`);
  const kind = oneOf(raw.kind, `${field}.kind`, SHAPE_KINDS);
  if (!kind) throw new WidgetSpecError(`${field}.kind is required (${SHAPE_KINDS.join(", ")})`);
  const s: WidgetShape = { kind };
  const put = s as unknown as Record<string, number>;
  for (const k of SHAPE_NUMBERS[kind]) {
    const v = num(raw[k], `${field}.${k}`, -10 * MAX_CANVAS, 10 * MAX_CANVAS);
    if (v === undefined) throw new WidgetSpecError(`${field}: a ${kind} needs ${SHAPE_NUMBERS[kind].join(", ")}`);
    if (["r", "rx", "ry", "w", "h"].includes(k) && v < 0) throw new WidgetSpecError(`${field}.${k} must be 0 or more`);
    put[k] = v;
  }
  Object.assign(
    s,
    clean({
      fill: color(raw.fill, `${field}.fill`),
      fillTo: color(raw.fillTo, `${field}.fillTo`),
      stroke: color(raw.stroke, `${field}.stroke`),
      strokeWidth: num(raw.strokeWidth, `${field}.strokeWidth`, 0, MAX_CANVAS),
      dash: list(raw.dash, `${field}.dash`, 4, (x, at) => num(x, at, 0.1, MAX_CANVAS) ?? 1),
      opacity: num(raw.opacity, `${field}.opacity`, 0, 1),
    }),
  );
  if (kind === "path") {
    s.d = str(raw.d, `${field}.d`, 8000);
    if (!s.d) throw new WidgetSpecError(`${field}: a path needs d (an SVG path)`);
  }
  if (kind === "rect") Object.assign(s, clean({ radius: num(raw.radius, `${field}.radius`, 0, MAX_CANVAS) }));
  if (kind === "text" || kind === "symbol") {
    s.size = num(raw.size, `${field}.size`, 1, MAX_CANVAS) ?? 12;
    Object.assign(s, clean({ weight: oneOf(raw.weight, `${field}.weight`, WEIGHTS) }));
  }
  if (kind === "text") {
    s.text = str(raw.text, `${field}.text`, 80);
    if (!s.text) throw new WidgetSpecError(`${field}: a text needs text`);
    Object.assign(s, clean({ anchor: oneOf(raw.anchor, `${field}.anchor`, ["start", "middle", "end"] as const) }));
  }
  if (kind === "symbol") {
    s.symbol = symbol(raw.symbol, `${field}.symbol`);
    if (!s.symbol) throw new WidgetSpecError(`${field}: a symbol needs symbol (an SF Symbols name)`);
  }
  return s;
}

/** The shape as the phone draws it: its outline as one path, the numbers it came from left out. */
export function outline(s: WidgetShape, field: string): WidgetShape {
  const n = (k: keyof WidgetShape) => s[k] as number;
  let path: Segment[];
  try {
    switch (s.kind) {
      case "text":
      case "symbol":
        return s;
      case "path":
        path = parsePath(s.d!, `${field}.d`);
        break;
      case "circle":
        path = ellipse(n("cx"), n("cy"), n("r"), n("r"));
        break;
      case "ellipse":
        path = ellipse(n("cx"), n("cy"), n("rx"), n("ry"));
        break;
      case "rect":
        path = rect(n("x"), n("y"), n("w"), n("h"), s.radius);
        break;
      case "line":
        path = [[0, n("x1"), n("y1")], [1, n("x2"), n("y2")]];
        break;
      case "arc":
        path = arc(n("cx"), n("cy"), n("r"), n("from"), n("to"));
        break;
    }
  } catch (e) {
    if (e instanceof DrawingError) throw new WidgetSpecError(e.message);
    throw e;
  }
  const { fill, fillTo, stroke, strokeWidth, dash, opacity } = s;
  // With no color at all, an outline is stroked and a surface filled, in the text's color.
  const open = s.kind === "line" || s.kind === "arc";
  return clean({ kind: s.kind, fill: fill ?? (stroke || open ? undefined : "primary"), fillTo, stroke: stroke ?? (!fill && open ? "primary" : undefined), strokeWidth, dash, opacity, path });
}

export function point(raw: unknown, field: string): WidgetPoint {
  if (typeof raw === "number") raw = { x: "", y: raw };
  if (!isObject(raw)) throw new WidgetSpecError(`${field} must be {"x","y"}`);
  const y = Number(raw.y);
  if (!present(raw.y) || !Number.isFinite(y)) throw new WidgetSpecError(`${field}.y must be a number`);
  return clean({ x: str(raw.x, `${field}.x`, 40) ?? "", y, low: num(raw.low, `${field}.low`), color: color(raw.color, `${field}.color`) });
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

function block(raw: unknown, field: string, depth: number, count: { n: number }, parseAt?: (s: string) => string, parent?: BlockType): WidgetBlock {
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
      set("font", oneOf(raw.font, `${field}.font`, FONTS));
      set("weight", oneOf(raw.weight, `${field}.weight`, WEIGHTS));
      set("italic", bool(raw.italic));
      set("size", num(raw.size, `${field}.size`, 8, 96));
      if (!b.text && !sql) throw new WidgetSpecError(`${field}: a text block needs text or sql`);
      break;
    case "metric":
      set("label", str(raw.label, `${field}.label`, 80));
      set("value", str(raw.value, `${field}.value`, 40));
      set("unit", str(raw.unit, `${field}.unit`, 20));
      set("caption", str(raw.caption, `${field}.caption`, 120));
      if (b.value === undefined && !sql) throw new WidgetSpecError(`${field}: a metric needs value or sql`);
      set("trend", oneOf(raw.trend, `${field}.trend`, TRENDS));
      set("delta", str(raw.delta, `${field}.delta`, 20));
      set("deltaColor", color(raw.deltaColor, `${field}.deltaColor`));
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
      set("from", instant(raw.from, `${field}.from`, parseAt));
      set("format", oneOf(raw.format, `${field}.format`, COUNTDOWN_FORMATS));
      if (!b.to && !sql) throw new WidgetSpecError(`${field}: a countdown needs to (a date) or sql`);
      if ((b.format === "bar" || b.format === "ring") && !b.from && !sql) throw new WidgetSpecError(`${field}: a countdown ${b.format} needs from too (when it was full)`);
      if (b.from && b.to && Date.parse(b.from) >= Date.parse(b.to)) throw new WidgetSpecError(`${field}: from must be before to`);
      break;
    case "chart":
      set("label", str(raw.label, `${field}.label`, 80));
      set("kind", oneOf(raw.kind, `${field}.kind`, CHART_KINDS));
      set("goal", num(raw.goal, `${field}.goal`));
      set("axis", bool(raw.axis));
      set("points", list(raw.points, `${field}.points`, MAX_POINTS, point));
      if (!b.points && !sql) throw new WidgetSpecError(`${field}: a chart needs points or sql`);
      break;
    case "gauge": {
      set("label", str(raw.label, `${field}.label`, 80));
      set("caption", str(raw.caption, `${field}.caption`, 120));
      set("text", str(raw.text, `${field}.text`, 12));
      set("unit", str(raw.unit, `${field}.unit`, 20));
      set("amount", num(raw.value ?? raw.amount, `${field}.value`));
      b.min = num(raw.min, `${field}.min`) ?? 0;
      b.max = num(raw.max, `${field}.max`) ?? 100;
      if (b.min >= b.max) throw new WidgetSpecError(`${field}: min must be below max (0 and 100 by default)`);
      set("zones", list(raw.zones, `${field}.zones`, MAX_ZONES, zone)?.sort((x, y) => x.to - y.to));
      if (b.amount === undefined && !sql) throw new WidgetSpecError(`${field}: a gauge needs value or sql`);
      break;
    }
    case "split":
      set("label", str(raw.label, `${field}.label`, 80));
      set("text", str(raw.text, `${field}.text`, 12));
      set("caption", str(raw.caption, `${field}.caption`, 120));
      set("kind", oneOf(raw.kind, `${field}.kind`, SPLIT_KINDS));
      set("parts", list(raw.parts, `${field}.parts`, MAX_PARTS, part));
      if (!b.parts?.length && !sql) throw new WidgetSpecError(`${field}: a split needs parts or sql`);
      break;
    case "heatmap":
      set("label", str(raw.label, `${field}.label`, 80));
      set("max", num(raw.max, `${field}.max`, 0, 1e12));
      set(
        "days",
        list(raw.days, `${field}.days`, MAX_DAYS, (x, at) => {
          const day = isObject(x) ? heatmapDay(x.date, x.value) : undefined;
          if (!day) throw new WidgetSpecError(`${at} must be {"date":"2026-12-24","value":3}`);
          return day;
        }),
      );
      if (!b.days && !sql) throw new WidgetSpecError(`${field}: a heatmap needs days or sql`);
      break;
    case "timeline":
      set("label", str(raw.label, `${field}.label`, 80));
      // « 07:00 » is that time today, whatever the day the phone asks.
      set("from", CLOCK.test(String(raw.from)) ? String(raw.from) : instant(raw.from, `${field}.from`, parseAt));
      set("to", CLOCK.test(String(raw.to)) ? String(raw.to) : instant(raw.to, `${field}.to`, parseAt));
      if (b.from && b.to && Date.parse(b.from) >= Date.parse(b.to)) throw new WidgetSpecError(`${field}: from must be before to`);
      set("spans", list(raw.spans, `${field}.spans`, MAX_SPANS, (x, at) => span(x, at, parseAt)));
      if (b.spans) checkSpans(b.spans, `${field}.spans`);
      if (!b.spans?.length && !sql) throw new WidgetSpecError(`${field}: a timeline needs spans or sql`);
      break;
    case "dots":
      set("label", str(raw.label, `${field}.label`, 80));
      set("caption", str(raw.caption, `${field}.caption`, 120));
      set("items", list(raw.items, `${field}.items`, MAX_DOTS, item));
      if (!b.items) {
        set("amount", num(raw.value ?? raw.amount, `${field}.value`, 0, 1e6));
        set("total", int(raw.total, `${field}.total`, 1, MAX_DOTS));
        if (!sql && (b.amount === undefined || b.total === undefined)) throw new WidgetSpecError(`${field}: dots need value and total (${MAX_DOTS} at most), items or sql`);
      }
      break;
    case "chips":
      set("max", int(raw.max, `${field}.max`, 1, MAX_ITEMS));
      set("items", list(raw.items, `${field}.items`, MAX_ITEMS, item));
      if (!b.items && !sql) throw new WidgetSpecError(`${field}: chips need items or sql`);
      break;
    case "icon":
      set("size", num(raw.size, `${field}.size`, 10, 120));
      set("colors", list(raw.colors, `${field}.colors`, 3, (x, at) => color(x, at) ?? "primary"));
      set("align", oneOf(raw.align, `${field}.align`, ["leading", "center", "trailing"] as const));
      if (!b.symbol && !sql) throw new WidgetSpecError(`${field}: an icon needs symbol (an SF Symbols name) or sql`);
      break;
    case "drawing": {
      b.width = num(raw.width, `${field}.width`, 1, MAX_CANVAS) ?? 100;
      b.height = num(raw.height, `${field}.height`, 1, MAX_CANVAS) ?? 100;
      set("shapes", list(raw.shapes, `${field}.shapes`, MAX_SHAPES, shape));
      if (!b.shapes?.length) throw new WidgetSpecError(`${field}: a drawing needs shapes`);
      const segments = b.shapes.reduce((n, s, i) => n + (outline(s, `${field}.shapes[${i}]`).path?.length ?? 0), 0);
      if (segments > MAX_SEGMENTS) throw new WidgetSpecError(`${field}: the drawing has ${segments} segments, ${MAX_SEGMENTS} at most: simplify its paths`);
      break;
    }
    case "row":
    case "column":
    case "card": {
      if (type === "row" && parent === "row") throw new WidgetSpecError(`${field}: a row cannot hold another row: put a column between them`);
      if (depth >= MAX_DEPTH) throw new WidgetSpecError(`${field}: ${MAX_DEPTH} levels of row, column and card at most`);
      if (!Array.isArray(raw.blocks) || !raw.blocks.length) throw new WidgetSpecError(`${field}: a ${type} needs blocks`);
      const most = type === "row" ? 4 : 10;
      if (raw.blocks.length > most) throw new WidgetSpecError(`${field}: a ${type} holds ${most} blocks at most`);
      set("align", oneOf(raw.align, `${field}.align`, ["leading", "center", "trailing"] as const));
      if (type === "card") {
        set("background", color(raw.background, `${field}.background`));
        set("url", link(raw.url, `${field}.url`));
      }
      b.blocks = raw.blocks.map((x, i) => block(x, `${field}.blocks[${i}]`, depth + 1, count, parseAt, type));
      break;
    }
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
  if (background && background.length > 3) throw new WidgetSpecError("background: one color, or two or three for a gradient");
  const l = link(a.link, "link");
  if (description) def.description = description;
  if (tint) def.tint = tint;
  if (background?.length) def.background = background;
  if (l) def.link = l;
  for (const k of LAYOUTS) {
    // A single block may come without its list.
    const v = layout((k === "circle" || k === "inline") && isObject(a[k]) ? [a[k]] : a[k], k, parseAt);
    if (!v?.length) continue;
    const allowed = k === "circle" ? CIRCLE_BLOCKS : k === "inline" ? INLINE_BLOCKS : undefined;
    if (allowed && (v.length > 1 || !allowed.has(v[0]!.type))) throw new WidgetSpecError(`${k} holds one block: ${[...allowed].join(", ")}`);
    def[k] = v;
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
