// Definitions only: bundled into the `nuo` MCP server, which forwards each call to the gateway
// (POST /api/device/car/history with its local token). The live tools, `obd_*`, are device tools (src/device/tools.ts).

export const CAR_TOOLS = [
  {
    name: "car_history",
    description:
      "The user's car as the iPhone last saw it, read on the gateway: works with the car parked and the iPhone away. Each time the iPhone gets in the car with the OBD adapter plugged in, Nuo takes a reading by itself (fault codes stored, pending and permanent, check engine light, battery voltage, temperatures, fuel level, fuel trims, mileage…), and every obd_read or obd_codes answer is kept too. Returns the latest reading in full, the readings of the period (latest first), each fault code with when it was first and last seen and whether it is still there, and the distance driven when the car gives its mileage. A reading with ignition \"off\" holds only the battery's resting voltage. For live values while the user is in the car, use obd_read.",
    inputSchema: {
      type: "object",
      properties: {
        days: { type: "number", description: "Period up to now, in days (1 to 400, 30 by default)." },
        max: { type: "number", description: "Most readings listed (1 to 300, 40 by default)." },
        values: { type: "array", items: { type: "string" }, description: "Keep only these figures in each reading, e.g. [\"battery_v\", \"coolant_temp_c\"] (codes and battery stay)." },
      },
    },
  },
] as const;

export const CAR_TOOL_NAMES: ReadonlySet<string> = new Set(CAR_TOOLS.map((t) => t.name));
