// Definitions only: bundled into the `nuo` MCP server, which forwards each call to the gateway
// (POST /api/wallet/tools/:name with its local token).

export const WALLET_TOOLS = [
  {
    name: "wallet_pass_create",
    description:
      "Makes a card for the user's Apple Wallet: membership or loyalty card, ticket, coupon, or any card with a few facts and a code to scan (QR, Aztec, PDF417, Code 128). Returns an ::artifact card to copy as it is, alone on its line: the user taps it on their iPhone, sees the card and adds it. Only use a code the user gave you or that you read exactly; never make one up, and never imitate an official document or a card the user does not hold. A Wallet card made here is shown or scanned, it is never read by NFC: it cannot replace a contactless badge, a transit card, a key or a payment card.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", description: "Name at the top of the card, 40 characters max, e.g. \"Town library\" or \"Climbing gym\"." },
        kind: {
          type: "string",
          enum: ["generic", "store_card", "event", "coupon"],
          description: "generic (default): any card; store_card: loyalty or membership card; event: ticket; coupon: discount.",
        },
        description: { type: "string", description: "What the card is, in a few words, read aloud by VoiceOver (the title by default)." },
        fields: {
          type: "array",
          description: "What the card shows, in order, in the user's language.",
          items: {
            type: "object",
            properties: {
              label: { type: "string", description: "Short label, e.g. \"Member\"." },
              value: { type: "string", description: "Its value, e.g. \"Julie Martin\"." },
              place: {
                type: "string",
                enum: ["header", "primary", "secondary", "auxiliary", "back"],
                description:
                  "primary: the one main value, in large type; secondary (default) and auxiliary: the rows below, 4 each; header: top right, 3 at most, still visible when the cards are stacked; back: the details behind the card, links and long texts included.",
              },
            },
            required: ["label", "value"],
          },
        },
        code: {
          type: "object",
          description: "The code to scan, when there is one.",
          properties: {
            format: {
              type: "string",
              enum: ["qr", "aztec", "pdf417", "code128"],
              description: "QR by default. Wallet has no EAN or UPC: use code128 with the same digits, and tell the user to try it at the till.",
            },
            value: { type: "string", description: "Exactly what the code contains." },
            text: { type: "string", description: "Text under the code, e.g. the card number." },
          },
          required: ["value"],
        },
        background_color: { type: "string", description: "Hexadecimal color of the card, e.g. \"#0A5C36\". Dark grey by default; the text turns black or white by itself." },
        date: { type: "string", description: "When the card matters (a show, an appointment): it comes up on the lock screen around that time. YYYY-MM-DDTHH:MM in `timezone`, or ISO 8601 with an offset." },
        expires: { type: "string", description: "When the card stops being valid, same format." },
        timezone: { type: "string", description: "IANA time zone of date and expires, Europe/Paris by default." },
        id: { type: "string", description: "Id of a card made earlier with this tool: the new one replaces it in Wallet. Give every field again, not only what changes." },
      },
      required: ["title"],
    },
  },
] as const;

export const WALLET_TOOL_NAMES: ReadonlySet<string> = new Set(WALLET_TOOLS.map((t) => t.name));
