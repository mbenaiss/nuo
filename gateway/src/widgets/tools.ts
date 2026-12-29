// Definitions only: bundled into the `nuo` MCP server, which forwards each call to the gateway
// (POST /api/widgets/tools/:name with its local token).

const COLOR = '"#RRGGBB" or accent, primary, secondary, green, red, orange, yellow, blue, purple, pink, teal, gray.';

const LAYOUT = (what: string) => ({
  type: "array",
  description: what,
  items: { type: "object", properties: { type: { type: "string" } }, required: ["type"], additionalProperties: true },
});

export const WIDGET_TOOLS = [
  {
    name: "widget_guide",
    description: "How to write a widget: every block and its fields, the sql columns, the places (sizes, Lock Screen, Apple Watch), examples. Read it before making or changing a widget, once per conversation.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "widget_save",
    description: [
      "Makes or changes a widget for the user's iPhone or iPad Home Screen, Lock Screen or Apple Watch, from what they describe: what it shows and how it looks. Read widget_guide first. The phone draws it natively and redraws it by itself about every 15 to 30 minutes.",
      "Three ways to keep it current, to combine: sql blocks read Nuo's data live; countdown blocks count by themselves; refresh gives you a scheduled task in which you gather the news (mail, calendar, web, any of your tools) and call widget_save again with the new values.",
      "Blocks: header, text, metric, list (reminders can be ticked), progress, ring (nested too), gauge, countdown, chart, split (donut), heatmap, timeline, dots, chips, icon, drawing (any shape, as in SVG), row, column, card, button, divider, spacer. Be inventive with them, and design for a glance: one idea, little text.",
      "To change a widget, call widget_save with its id and the whole widget again (widget_list with its id gives the current one). Only make one the user asked for.",
    ].join("\n"),
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Id of a widget to replace (widget_list). Left out: a new widget." },
        title: { type: "string", description: "Its name, which the user picks in the widget's settings, 60 characters max, e.g. \"Next flight\"." },
        description: { type: "string", description: "What it shows, one short sentence." },
        blocks: LAYOUT("The layout, a list of blocks stacked top to bottom, for the medium size and every size not given apart."),
        small: LAYOUT("Layout of the small square size, when blocks does not fit it."),
        large: LAYOUT("Layout of the large size, when it can show more."),
        extraLarge: LAYOUT("Layout of the iPad's widest size."),
        lock: LAYOUT("Layout of the Lock Screen's and the watch's rectangle: 2 or 3 short lines or a ring, drawn in one color."),
        circle: LAYOUT("One block for the Lock Screen's and the watch's round size: ring, gauge, metric, icon, text, countdown or drawing."),
        inline: LAYOUT("One block for the line above the Lock Screen's clock and on watch faces: text, metric or countdown."),
        tint: { type: "string", description: `Accent of headers, figures and bars: ${COLOR}` },
        background: {
          type: "array",
          items: { type: "string" },
          description: "Background: one color, or two or three for a top-to-bottom gradient (\"#RRGGBB\"). Left out: Nuo's card, light or dark with the phone. With a dark background, write the text in light colors.",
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
