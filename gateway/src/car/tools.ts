// Definitions only: bundled into the `nuo` MCP server, which forwards each call to the gateway
// (POST /api/device/car/history with its local token). The live tools, `obd_*`, are device tools (src/device/tools.ts).

export const CAR_TOOLS = [
  {
    name: "car_history",
    description:
      "The user's car as the iPhone last saw it, read on the gateway: works with the car parked and the iPhone away. Each time the iPhone gets in the car with the OBD adapter plugged in, Nuo takes a reading by itself (the full diagnosis: engine fault codes stored, pending and permanent, check engine light, freeze frame, readiness, every sensor the car supports, the fault codes of every computer on a PSA car, the engine's self-test results), and every obd_* answer is kept too. Returns the latest reading in full, the readings of the period (latest first, in brief: codes, battery, failed self-tests and a few figures), each fault code with when it was first and last seen and whether it is still there, and the distance driven when the car gives its mileage. A reading with ignition \"off\" holds only the battery's resting voltage. For live values while the user is in the car, use obd_read.",
    inputSchema: {
      type: "object",
      properties: {
        days: { type: "number", description: "Period up to now, in days (1 to 400, 30 by default)." },
        max: { type: "number", description: "Most readings listed (1 to 300, 40 by default)." },
        values: { type: "array", items: { type: "string" }, description: "The figures to show, in the latest reading and in each one of the list, e.g. [\"coolant_temp_c\", \"dpf_delta_pressure_kpa\"] to follow them over time (codes and battery stay)." },
      },
    },
  },
] as const;

export const CAR_TOOL_NAMES: ReadonlySet<string> = new Set(CAR_TOOLS.map((t) => t.name));
