// Definitions only: bundled into the `nuo` MCP server, which forwards each call to the gateway
// (POST /api/goals/tools/:name with its local token).

const ID = { type: "string", description: "The goal's id, as goals_list gives it." };

export const GOAL_TOOLS = [
  {
    name: "goals_list",
    description:
      "The user's goals and habits with this period's progress, read now by the gateway: Health on the iPhone (workouts, steps, exercise minutes, sleep), the Muscu sessions the coach logged, and the days ticked by hand. For each goal: the rule, done / target, status (Atteint, En bonne voie, En retard, Manqué), what was done each day, the slots already blocked, and free slots of the calendar for what is missing (each with the start to give goal_block). check: true is the evening follow-up: only the goals that need a slot now, or « Nothing to propose ».",
    inputSchema: {
      type: "object",
      properties: {
        check: { type: "boolean", description: "Follow-up mode: only your goals that need a slot proposed now; marks them proposed for today." },
        archived: { type: "boolean", description: "Also name the archived goals." },
      },
    },
  },
  {
    name: "goal_save",
    description:
      "Creates a goal or a habit that the gateway then follows by itself, or changes one (with its id, only the fields given). Examples: 3 workouts a week (measure workouts, target 3); run twice a week (types [\"running\"], target 2); 10,000 steps 5 days a week (steps, target 5, threshold 10000); 7 h of sleep 5 nights a week (sleep, threshold 7); 30 min of exercise every day (exercise, target 7); meditate 4 times a week (manual, ticked with goal_check). You become the bot that follows it: each evening, when a goal will not be kept without planning, you are asked to propose free slots of the calendar, and the user is notified when a goal is reached. It appears in the « Objectifs » collection (view v_objectifs), where the user can edit it too.",
    inputSchema: {
      type: "object",
      properties: {
        id: ID,
        title: { type: "string", description: "Short name in the user's words, e.g. \"Courir 2 fois par semaine\" (80 characters max)." },
        measure: {
          type: "string",
          enum: ["workouts", "steps", "exercise", "sleep", "manual"],
          description: "workouts: sessions in Health and Muscu; steps: days with enough steps; exercise: days with enough Apple exercise minutes; sleep: nights with enough sleep; manual: ticked with goal_check.",
        },
        target: { type: "number", description: "Times per period: sessions, or days/nights that reach the threshold (1 to 14 a week, 31 a month)." },
        period: { type: "string", enum: ["week", "month"], description: "Week (Monday to Sunday, default) or calendar month." },
        threshold: {
          type: "number",
          description: "workouts: shortest session that counts, in minutes (15 by default); steps: steps a day (10000); exercise: minutes a day (30); sleep: hours a night (7). null for the default.",
        },
        types: {
          type: "array",
          items: { type: "string" },
          description: "workouts: Health types that count (running, cycling, walking, swimming, hiking, strength, hiit, yoga, rowing…; course, vélo, muscu… work too). Empty: every type.",
        },
        sources: {
          type: "array",
          items: { type: "string", enum: ["health", "muscu"] },
          description: "workouts: where sessions are read. Default: Health, plus Muscu when the goal is about the gym or any sport. A day counts the larger of the two, since the watch usually records a Muscu session too.",
        },
        slot_minutes: { type: "number", description: "Length of a slot to block, in minutes (60 by default)." },
        hours: {
          type: "string",
          description:
            "When slots may be proposed, e.g. \"lun-ven 07:00-08:30 18:30-21:00; sam-dim 09:00-12:00\" (days lun…dim or mon…sun, ranges with -, lists with ,). Default: weekdays 07:00-09:00, 12:00-14:00 and 18:00-21:00, weekends 09:00-12:00 and 16:00-19:00. null for the default.",
        },
        calendar: { type: "string", description: "Apple calendar to block slots in (its name or id, apple_calendars). Default: the device's default calendar." },
        note: { type: "string" },
      },
    },
  },
  {
    name: "goal_check",
    description: "Ticks a day of a manual habit (measure manual) when the user says they did it; undo: true unticks it. Goals read from Health or Muscu count by themselves.",
    inputSchema: {
      type: "object",
      properties: {
        id: ID,
        day: { type: "string", description: "YYYY-MM-DD, today by default." },
        undo: { type: "boolean" },
      },
      required: ["id"],
    },
  },
  {
    name: "goal_block",
    description:
      "Blocks a slot for a goal in the user's Apple calendar (an event « 🎯 <goal> » with an alert 30 min before), only once the user chose it. The slot is then counted as planned and not proposed again.",
    inputSchema: {
      type: "object",
      properties: {
        id: ID,
        start: { type: "string", description: "The slot's start as goals_list gives it, or a local time YYYY-MM-DDTHH:MM." },
        minutes: { type: "number", description: "Length, the goal's slot length by default." },
      },
      required: ["id", "start"],
    },
  },
  {
    name: "goal_delete",
    description: "Stops following a goal (archived, the user can bring it back from the Objectifs collection). Only when the user asks.",
    inputSchema: { type: "object", properties: { id: ID }, required: ["id"] },
  },
] as const;

export const GOAL_TOOL_NAMES: ReadonlySet<string> = new Set(GOAL_TOOLS.map((t) => t.name));
