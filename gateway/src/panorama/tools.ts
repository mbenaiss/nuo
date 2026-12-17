// Definitions only: bundled into the `nuo` MCP server, which forwards each call to the gateway
// (POST /api/panorama/situation with its local token). The gateway reads every source itself (src/panorama/service.ts).

export const SITUATION_TOOLS = [
  {
    name: "situation",
    description:
      "Everything the user's sources say about the coming days, read at once, and the links between them: the agenda of every calendar, the reminders due, the flights and trains, the parcels on the way, the deadlines of filed documents, the goals, the car's last reading and Santé against the usual. `Links` come first: what one source means for another (a meeting during a flight, a parcel or a payment due while away, a workout goal a trip leaves no room for, a short night before a full day, a car fault before a drive, two calendars booking the same time, a late train before an appointment). Use it first for \"what's up\", \"how is my week\", \"anything I'm missing\", before planning anything, and for the morning brief; then the source's own tool for details.",
    inputSchema: {
      type: "object",
      properties: {
        days: { type: "number", description: "How far ahead, in days (1 to 31, 7 by default)." },
        health: { type: "boolean", description: "false: do not read Santé on the iPhone (faster). Read by default." },
      },
    },
  },
] as const;

export const SITUATION_TOOL_NAMES: ReadonlySet<string> = new Set(SITUATION_TOOLS.map((t) => t.name));

export const SITUATION_PATH = /^\/api\/panorama\/situation$/;
