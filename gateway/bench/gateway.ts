/**
 * Times the gateway on a realistic store (`bun run bench`): what the apps ask when they open, a long conversation, a
 * streamed answer. Everything runs in this process on a temporary home with a fake agent; nothing leaves the machine.
 *
 *   bun run bench [--json out.json] [--only messages,stream] [--runs 60] [--scale 1]
 */
import { writeFileSync } from "node:fs";
import { botConfig, startTestApp, type TestApp } from "../test/helpers";

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? undefined : process.argv[i + 1];
};
const RUNS = Number(arg("runs") ?? 60);
const only = arg("only")?.split(",");

// The size of a gateway used every day for a few months. More of it, to see what grows: --scale 10.
const SCALE = Number(arg("scale") ?? 1);
const BOTS = 10;
const CONVERSATIONS = 200 * SCALE;
const MESSAGES = 6000 * SCALE;
const LONG_CONVERSATION = 400;
const EVENTS = 1200 * SCALE;
const REMINDERS = 100 * SCALE;

const DAY = 86_400_000;
const START = Date.now();
const ago = (ms: number) => new Date(START - ms).toISOString();

const PARAGRAPH =
  "Le vol AF1234 pour Lisbonne part à 9h42 du terminal 2F, avec un bagage en soute de 23 kg inclus. L'hôtel garde les valises jusqu'à 18 h, à dix minutes à pied du tram 28. ";
const answer = (i: number) =>
  `## Étape ${i}\n\n${PARAGRAPH.repeat(1 + (i % 7))}\n\n- **Train** : 32 € par personne\n- **Hôtel** : 164 € la nuit\n\n| Hôtel | Quartier | Prix |\n| --- | --- | --- |\n| Casa do Rio | Centre | 164 € |\n| Miradouro | Alfama | 178 € |\n`;
const steps = (i: number) =>
  JSON.stringify(
    Array.from({ length: 1 + (i % 12) }, (_, n) => ({
      toolCallId: `toolu_${i}_${n}`,
      title: n % 2 ? "hotel_search Lisbonne" : "sqlite3 -readonly data.db 'SELECT nom, prix FROM voyages'",
      kind: n % 2 ? "fetch" : "execute",
      status: "completed",
      durationMs: 300 + n * 40,
      detail: "Chercher un hôtel sous 180 € la nuit près du tram 28",
    })),
  );

function seed(t: TestApp) {
  const { store } = t.app;
  const instructions = "Tu es l'assistant voyages. Réponds en français, cite tes sources et range chaque voyage dans la collection. ".repeat(40);
  const bots = Array.from({ length: BOTS }, (_, i) => {
    const name = `Voyages ${i + 1}`;
    const id = store.createBot(undefined, name);
    for (let v = 0; v < 12; v++) store.publish(id, botConfig({ name, instructions }) as never, undefined, true);
    return id;
  });
  const db = store.db;
  const conversation = db.query(
    "INSERT INTO conversations (id, bot_id, title, use_draft, context, agent_sessions, created_at, updated_at) VALUES (?, ?, ?, 0, ?, ?, ?, ?)",
  );
  const message = db.query(
    "INSERT INTO messages (id, conversation_id, role, text, thoughts, steps, duration_ms, stop_reason, agent, model, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  );
  const thread = db.query("INSERT INTO threads (conversation_id, title_source, turn_message, turn_state, turn_ended) VALUES (?, 'auto', ?, 'end_turn', ?)");
  const ids: string[] = [];
  const add = (conv: string, i: number, at: string) => {
    const id = crypto.randomUUID();
    if (i % 2 === 0) message.run(id, conv, "user", `Que proposes-tu pour l'étape ${i} à Lisbonne ?`, null, null, null, null, null, null, at);
    else message.run(id, conv, "assistant", answer(i), PARAGRAPH.repeat(i % 5) || null, steps(i), 9000, "end_turn", "claude", "fake-model", at);
    return id;
  };
  db.transaction(() => {
    for (let c = 0; c < CONVERSATIONS; c++) {
      const id = crypto.randomUUID();
      ids.push(id);
      const at = ago((CONVERSATIONS - c) * (365 * DAY) / CONVERSATIONS);
      conversation.run(id, bots[c % BOTS]!, `Voyage à Lisbonne ${c}`, JSON.stringify({ usedTokens: 42_000, maxTokens: 200_000, compactions: 1, updatedAt: at }), JSON.stringify({ claude: { sessionId: crypto.randomUUID() } }), at, at);
    }
    // A power law, like real use: a few conversations hold most of the messages.
    const each = Math.floor((MESSAGES - LONG_CONVERSATION) / CONVERSATIONS / 2) * 2;
    ids.forEach((id, c) => {
      const n = c === CONVERSATIONS - 1 ? LONG_CONVERSATION : each;
      let last = "";
      for (let i = 0; i < n; i++) last = add(id, i, ago(1000));
      thread.run(id, last, ago(1000));
    });
  })();

  const data = t.app.profiles.owner.data!;
  const ddb = data.db;
  ddb.transaction(() => {
    const reminder = ddb.query("INSERT INTO reminders (title, notes, due_at, list) VALUES (?, ?, ?, ?)");
    for (let i = 0; i < REMINDERS; i++) reminder.run(`Rappeler Julie Martin ${i}`, i % 3 ? null : PARAGRAPH, i % 4 ? ago(-i * DAY / 8) : null, i % 2 ? "inbox" : "voyages");
  })();
  return { bots, conversations: ids, long: ids.at(-1)! };
}

async function seedCalendar(t: TestApp) {
  const calendars = Array.from({ length: 8 }, (_, i) => ({ id: `cal-${i}`, title: `Agenda ${i}`, account: "iCloud", type: "calDAV", color: "#FF9500" }));
  await must(t.api("PUT", "/api/calendar/sources", { calendars }));
  for (let start = 0; start < EVENTS; start += 400) {
    const batches = calendars.map((c, k) => ({
      calendarId: c.id,
      events: Array.from({ length: 50 }, (_, i) => {
        const n = start + k * 50 + i;
        const at = START - 25 * DAY + (n * 195 * DAY) / EVENTS;
        return {
          externalId: `ev-${n}`,
          title: `Point client ${n}`,
          location: "12 rue de Rivoli, 75004 Paris",
          coordinates: { lat: 48.8556, lon: 2.3594 },
          notes: PARAGRAPH.repeat(4),
          start: new Date(at).toISOString(),
          end: new Date(at + 3_600_000).toISOString(),
          attendees: Array.from({ length: 4 }, (_, p) => ({ name: `Julie Martin ${p}`, email: `julie.martin${p}@example.com`, status: "accepted" })),
          alarms: [{ offsetSec: -900 }],
        };
      }),
    }));
    await must(t.api("POST", "/api/calendar/sync", { calendars: batches }));
  }
}

const must = async <T extends { status: number; data: unknown }>(p: Promise<T>): Promise<T> => {
  const r = await p;
  if (r.status >= 300) throw new Error(`${r.status} ${JSON.stringify(r.data)}`);
  return r;
};

interface Row {
  name: string;
  p50: number;
  p95: number;
  /** Bytes on the wire (gzip), and once inflated. */
  wire?: number;
  size?: number;
  note?: string;
}

const percentile = (sorted: number[], p: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))]!;
const round = (n: number) => Math.round(n * 100) / 100;

/** The whole request as an app makes it, the JSON decoding left out: gzip accepted, a kept-alive connection. */
async function timeGet(t: TestApp, name: string, path: string, held = false): Promise<Row> {
  const url = t.base + path;
  const headers: Record<string, string> = { authorization: `Bearer ${t.token}`, "accept-encoding": "gzip" };
  if (held) headers["if-none-match"] = (await fetch(url, { headers })).headers.get("etag") ?? "";
  const init = { headers, decompress: false } as RequestInit;
  const times: number[] = [];
  let wire = 0;
  let size = 0;
  let status = 0;
  for (let i = 0; i < RUNS + 5; i++) {
    const at = performance.now();
    const res = await fetch(url, init);
    const bytes = new Uint8Array(await res.arrayBuffer());
    const ms = performance.now() - at;
    if (i >= 5) times.push(ms);
    status = res.status;
    wire = bytes.length;
    if (i === 0) size = res.headers.get("content-encoding") === "gzip" ? Bun.gunzipSync(bytes).length : bytes.length;
  }
  if (status >= 400) throw new Error(`${path}: ${status}`);
  times.sort((a, b) => a - b);
  return { name, p50: round(percentile(times, 0.5)), p95: round(percentile(times, 0.95)), wire, size };
}

/** One answer of `tokens` small deltas to three connected apps, at the pace of an agent that writes fast. */
async function timeStream(t: TestApp, conversation: string): Promise<Row[]> {
  const tokens = 600;
  const words = PARAGRAPH.split(/(?<= )/);
  const sockets = await Promise.all(
    [0, 1, 2].map(async () => {
      const ws = new WebSocket(t.base.replace("http", "ws") + "/api/ws", { headers: { authorization: `Bearer ${t.token}` } } as never);
      const s = { ws, frames: 0, bytes: 0, text: "", ended: undefined as (() => void) | undefined };
      ws.onmessage = (m) => {
        const raw = String(m.data);
        s.frames++;
        s.bytes += raw.length;
        const e = JSON.parse(raw) as { type: string; text?: string };
        if (e.type === "message.delta") s.text += e.text;
        if (e.type === "message.end") s.ended?.();
      };
      await new Promise((r) => (ws.onopen = r));
      return s;
    }),
  );
  let work = 0;
  t.runtime.script = async (_, on) => {
    for (let i = 0; i < tokens; i++) {
      const at = performance.now();
      on({ type: "text", text: words[i % words.length]! });
      work += performance.now() - at;
      // About a hundred pieces a second.
      await Bun.sleep(10);
    }
    return "end_turn";
  };
  const done = Promise.all(sockets.map((s) => new Promise<void>((r) => (s.ended = r))));
  const cpu = process.cpuUsage();
  const at = performance.now();
  await must(t.api("POST", `/api/conversations/${conversation}/prompt`, { text: "Raconte le séjour à Lisbonne" }));
  await done;
  const total = performance.now() - at;
  const used = process.cpuUsage(cpu);
  t.runtime.script = undefined;
  const expected = Array.from({ length: tokens }, (_, i) => words[i % words.length]).join("");
  for (const s of sockets) {
    if (s.text !== expected) throw new Error(`stream: got ${s.text.length} characters of ${expected.length}`);
    s.ws.close();
  }
  return [
    { name: "stream: work per chunk (µs)", p50: round((work / tokens) * 1000), p95: 0 },
    { name: "stream: frames per app", p50: sockets[0]!.frames, p95: 0, size: sockets[0]!.bytes },
    { name: "stream: CPU (ms)", p50: round((used.user + used.system) / 1000), p95: 0, note: `${Math.round(total)} ms long` },
  ];
}

const t = await startTestApp({ localToken: "bench" });
const seeded = performance.now();
const s = seed(t);
await seedCalendar(t);
console.error(`seeded in ${Math.round(performance.now() - seeded)} ms`);

const from = new Date(START - 7 * DAY).toISOString();
const to = new Date(START + 35 * DAY).toISOString();
const gets: [string, string][] = [
  ["me", "/api/me"],
  ["bots", "/api/bots"],
  ["agents", "/api/agents"],
  ["conversations", "/api/conversations"],
  ["conversations of a bot", `/api/conversations?botId=${s.bots[0]}`],
  ["conversation", `/api/conversations/${s.long}`],
  ["messages, long", `/api/conversations/${s.long}/messages`],
  ["messages, short", `/api/conversations/${s.conversations[0]}/messages`],
  ["search", "/api/conversations/search?q=lisbonne"],
  ["alerts", "/api/alerts"],
  ["schedules", "/api/schedules"],
  ["reminders", "/api/reminders?scope=all"],
  ["calendars", "/api/calendar/calendars"],
  ["events, 6 weeks", `/api/calendar/events?from=${from}&to=${to}`],
  ["collections", "/api/data/collections"],
  ["docs tree", "/api/docs/tree"],
];
const HELD = new Set(["bots", "conversations", "messages, long", "events, 6 weeks"]);
const rows: Row[] = [];
for (const [name, path] of gets) {
  if (only && !only.some((o) => name.startsWith(o))) continue;
  rows.push(await timeGet(t, name, path));
  // What an app does all day: ask again for what it already has.
  if (HELD.has(name)) rows.push(await timeGet(t, `${name}, held already`, path, true));
}
if (!only || only.includes("stream")) rows.push(...(await timeStream(t, s.conversations[0]!)));

const pad = (v: string | number | undefined, n: number) => String(v ?? "").padStart(n);
console.log(`${"".padEnd(32)}${pad("p50", 10)}${pad("p95", 10)}${pad("wire kB", 10)}${pad("json kB", 10)}`);
for (const r of rows) {
  console.log(
    `${r.name.padEnd(32)}${pad(r.p50, 10)}${pad(r.p95 || "", 10)}${pad(r.wire === undefined ? "" : round(r.wire / 1024), 10)}${pad(r.size === undefined ? "" : round(r.size / 1024), 10)}  ${r.note ?? ""}`,
  );
}
console.log(`rss ${Math.round(process.memoryUsage().rss / 1_048_576)} MB`);
const out = arg("json");
if (out) writeFileSync(out, JSON.stringify(rows, null, 2));
await t.close();
process.exit(0);
