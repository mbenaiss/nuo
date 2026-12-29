// Definitions only: bundled into the `nuo` MCP server, which forwards each call to the gateway
// (POST /api/widgets/tools/:name with its local token).

const COLOR = 'Color: "#RRGGBB" or accent, primary, secondary, green, red, orange, yellow, blue, purple, pink, teal, gray.';

const BLOCK = {
  type: "object",
  description: [
    "One block of the layout, stacked top to bottom. Types and their fields:",
    '- header: text, symbol (SF Symbols name such as "airplane", "flame.fill"), color. A small title line.',
    "- text: text, style (title, headline, body, caption, big), color, align (leading, center, trailing), lines (most lines shown).",
    "- metric: label, value, unit, caption, color. A key figure in large type.",
    "- list: items [{title, subtitle, value, symbol, color, done}], max (rows shown). done true/false draws a check circle.",
    "- progress: label, value with total (or value from 0 to 1), caption, color. A bar.",
    '- ring: value with total (both needed; total 100 for a percentage), color, text (a few characters in the middle, e.g. "7h12"; left out: the percentage), symbol (above that text), label and caption (under it), align (center by default). A progress ring. Rings go side by side in a row, 3 at most to stay readable. blocks: 1 or 2 more rings nested inside it, from the outside in (as WHOOP or Apple Fitness do), each with its own value, total (or sql), color, text and label. Nested, a ring with a label is named in a legend beside or under them, with its text or percentage; one without a label shows it in the middle, in its color.',
    '- countdown: to (date, e.g. "2026-12-24T18:00", local time), label, format (timer 01:23:45, relative « in 3 days », date). Counts by itself on the phone, with no refresh.',
    "- chart: kind (line, bar), points [{x, y}], label, color. A small sparkline or bars, 60 points at most.",
    "- row: blocks (up to 4, no row inside) side by side, e.g. two metrics.",
    "- button: text, url (https://… opens Safari; nuo://bot/<bot id>/new a new conversation with a bot; nuo://reminders), symbol. Tapping it opens the link.",
    "- divider, spacer.",
    "sql (text, metric, list, progress, ring, countdown, chart): a read-only SELECT on Nuo's data (data.db: collections, reminders, v_agenda, v_objectifs for the goals' progress…) run each time the phone redraws, instead of written values. Its columns fill the block: text → text; metric → value (+ label, unit, caption); list → one item per row: title, subtitle, value, symbol, color, done; progress → value, total; ring → value, total (+ text, color, label, caption: a CASE on the value gives the color of a zone); countdown → to; chart → x, y. Prefer it for anything kept in Nuo: it stays current without a refresh.",
    COLOR,
  ].join("\n"),
  properties: { type: { type: "string" } },
  required: ["type"],
  additionalProperties: true,
} as const;

const LAYOUT = (what: string) => ({ type: "array", description: what, items: BLOCK });

export const WIDGET_TOOLS = [
  {
    name: "widget_save",
    description: [
      "Makes or changes a widget for the user's iPhone Home Screen (or Lock Screen), from what they describe: what it shows and how it looks. The phone draws it natively and redraws it by itself about every 15 to 30 minutes.",
      "Three ways to keep it current, to combine: sql blocks read Nuo's data live; countdown blocks count by themselves; refresh gives you a scheduled task in which you gather the news (mail, calendar, web, any of your tools) and call widget_save again with the new values.",
      "Design for a glance: a header, one key figure or a short list, little text. The medium size (blocks) is 2 × 4 icons wide; give small (a square) and large (twice as tall) when the layout would not fit them as it is, and lock for the Lock Screen (3 short lines, no colors).",
      "To change a widget, call widget_save with its id and the whole widget again (widget_list with its id gives the current one). Only make one the user asked for.",
    ].join("\n"),
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Id of a widget to replace (widget_list). Left out: a new widget." },
        title: { type: "string", description: "Its name, which the user picks in the widget's settings, 60 characters max, e.g. \"Next flight\"." },
        description: { type: "string", description: "What it shows, one short sentence." },
        blocks: LAYOUT("The layout, for the medium size and every size not given apart."),
        small: LAYOUT("Layout of the small square size, when blocks does not fit it: 4 or 5 short lines."),
        large: LAYOUT("Layout of the large size, when it can show more."),
        lock: LAYOUT("Layout on the Lock Screen: 2 or 3 short lines (header, text, metric), drawn in one tint."),
        tint: { type: "string", description: `Accent of headers, figures and bars. ${COLOR}` },
        background: {
          type: "array",
          items: { type: "string" },
          description: "Background: one color, or two for a top-to-bottom gradient (\"#RRGGBB\"). Left out: Nuo's card, light or dark with the phone. With a dark background, write the text in light colors.",
        },
        link: { type: "string", description: "What a tap on the widget opens (https://… or nuo://…). Left out: the Nuo app." },
        refresh: {
          type: "object",
          description:
            "Has you refresh the widget on a schedule: a task runs you with the prompt, and you call widget_save with this id and fresh values. Every 15 minutes at most; each run uses the agent, so pick what the content needs (\"0 7-22 * * *\" hourly in the day, \"30 6 * * *\" each morning). null removes it; left out, the widget keeps the one it has.",
          properties: {
            cron: { type: "string", description: "5-field cron expression, e.g. \"0 */2 * * *\"." },
            prompt: { type: "string", description: "What to gather and how, e.g. \"Read my next Google Calendar meeting and summarise what I need to know for it.\"" },
            timezone: { type: "string", description: "IANA time zone of the cron and of the dates, Europe/Paris by default." },
          },
          required: ["cron", "prompt"],
        },
      },
      required: ["title", "blocks"],
    },
  },
  {
    name: "widget_list",
    description: "Lists the user's Home Screen widgets (title, id, refresh). With an id, gives that widget's whole definition, to change it with widget_save.",
    inputSchema: { type: "object", properties: { id: { type: "string" } } },
  },
  {
    name: "widget_delete",
    description: "Deletes a Home Screen widget for good, with its refresh task. Only when the user asks.",
    inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
  },
] as const;

export const WIDGET_TOOL_NAMES: ReadonlySet<string> = new Set(WIDGET_TOOLS.map((t) => t.name));
