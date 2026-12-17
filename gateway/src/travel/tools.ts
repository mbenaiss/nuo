// Definitions only: bundled into the `nuo` MCP server, which forwards each call to the gateway
// (POST /api/scan/tools/:name with its local token, like the parcel tools).

export const TRAVEL_TOOLS = [
  {
    name: "trip_track",
    description:
      "Follows a flight or a train: adds it to the user's \"Voyages\" collection (table `voyages`, view `v_voyages`) and to the agenda, and returns a ::flight card (also for a train) to copy as it is, alone on its line. The gateway then asks its status as the departure nears and notifies a delay, a gate or platform, a cancellation; the iPhone's « Leave now » counts back from the time to be at the airport (2 h before) or the station (20 min). Use it for a booking the user mentions or that you read in a mail. A trip already known (same number, same day) is completed, not doubled.",
    inputSchema: {
      type: "object",
      properties: {
        kind: { type: "string", enum: ["flight", "train"] },
        number: { type: "string", description: "Flight number with its airline code (\"AF 1234\"), or the train number (\"6609\")." },
        departure: { type: "string", description: "Scheduled departure: local time YYYY-MM-DDTHH:MM of the departure place, or ISO 8601 with an offset." },
        arrival: { type: "string", description: "Scheduled arrival, same format." },
        time_zone: { type: "string", description: "IANA zone of the departure place when it is not Europe/Paris (e.g. \"America/New_York\")." },
        from: { type: "string", description: "Departure station or airport, as the booking writes it (\"Paris Gare de Lyon\", \"Paris Charles de Gaulle\")." },
        from_code: { type: "string", description: "IATA code of the departure airport (\"CDG\")." },
        to: { type: "string" },
        to_code: { type: "string" },
        carrier: { type: "string", description: "Airline or train brand (\"Air France\", \"TGV INOUI\", \"OUIGO\")." },
        terminal: { type: "string" },
        seat: { type: "string", description: "Seat, and coach for a train (\"voiture 7, place 64\")." },
        reference: { type: "string", description: "Booking reference (PNR)." },
        label: { type: "string", description: "Short label in the user's language, e.g. \"Week-end à Nice\"." },
      },
      required: ["kind", "number", "departure"],
    },
  },
  {
    name: "trip_list",
    description: "Lists the flights and trains followed: departure, route, status, delay, gate or platform. By default those to come or under way; all=true adds the past and cancelled ones.",
    inputSchema: { type: "object", properties: { all: { type: "boolean" } } },
  },
  {
    name: "trip_mail_scan",
    description:
      "Reads the booking mails of the user's Gmail accounts now (the gateway does it every 30 minutes on its own) and follows the flights and trains it finds. Returns the new ones. When a booking mail is missed, read it with gmail_read and call trip_track.",
    inputSchema: { type: "object", properties: {} },
  },
] as const;

export const TRAVEL_TOOL_NAMES: ReadonlySet<string> = new Set(TRAVEL_TOOLS.map((t) => t.name));
