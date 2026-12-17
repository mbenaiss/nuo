// Definitions only: bundled into the `nuo` MCP server, which forwards each call to the gateway
// (POST /api/device/health/insights with its local token). The gateway reads the iPhone's Santé through the device
// tools and the calendar mirror, then compares (src/health/insights.ts).

export const HEALTH_INSIGHT_TOOLS = [
  {
    name: "health_insights",
    description:
      "The user's resting heart rate, HRV and sleep compared with their own usual (the median of the four weeks before, with its typical spread), read live from Health on the iPhone and crossed with the sessions and the calendar of the day before. Returns each figure against its usual (latest, last 7 days, days in a row worse), `notable` (what moved, with what the day before held), `dayBefore` (sessions, busy time and last event of the calendar, bedtime and sleep of last night), `patterns` (what tends to come before a worse morning in the user's own history: late bedtime, short night, hard or late session, busy day, late event, each with the mornings it rests on) and `experiments` (small changes to try, each with its basis). With `since`, the days of an experiment against the four weeks before it. Use it for \"why is my HRV low\", \"am I recovering\", \"what affects my sleep\", and to follow an experiment. Associations in the user's data, never a diagnosis.",
    inputSchema: {
      type: "object",
      properties: {
        days: { type: "number", description: "History read for the patterns, in days (35 to 180, 60 by default)." },
        since: { type: "string", description: "First day of an experiment, YYYY-MM-DD: its days are compared with the four weeks before it." },
      },
    },
  },
] as const;

export const HEALTH_INSIGHT_TOOL_NAMES: ReadonlySet<string> = new Set(HEALTH_INSIGHT_TOOLS.map((t) => t.name));
