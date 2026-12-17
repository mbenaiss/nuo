import { afterEach, describe, expect, test } from "bun:test";
import { NuoTools } from "../src/mcp/nuo-server";
import { awayWindows, findLinks, type PEvent, type PTrip, type Snapshot } from "../src/panorama/links";
import { carSnapshot, describeSituation, Panorama } from "../src/panorama/service";
import { BRIEFING_PROMPT, syncBriefingTask } from "../src/scheduler/briefing";
import { CROSS_WATCH_PROMPT, crossWatchGate, crossWatchPrefix, isCrossWatchTask } from "../src/scheduler/cross-watch";
import { isProposalsTask } from "../src/scheduler/proactive";
import type { Link } from "../src/panorama/links";
import { botConfig, startTestApp, type TestApp } from "./helpers";

const LOCAL = "local-secret";
const TZ = "Europe/Paris";
/** Monday 11 January 2027, 9:00 in Paris. */
const NOW = Date.parse("2027-01-11T08:00:00Z");

const out: PTrip = {
  id: "t-out",
  kind: "flight",
  title: "AF 1024",
  from: "Paris CDG",
  fromCode: "CDG",
  to: "Lisbon",
  toCode: "LIS",
  departure: "2027-01-13T09:00:00Z",
  arrival: "2027-01-13T11:45:00Z",
};
const back: PTrip = {
  id: "t-back",
  kind: "flight",
  title: "TP 440",
  from: "Lisbon",
  fromCode: "LIS",
  to: "Paris CDG",
  toCode: "CDG",
  departure: "2027-01-15T16:00:00Z",
  arrival: "2027-01-15T19:30:00Z",
};

const ev = (id: string, start: string, end: string, more: Partial<PEvent> = {}): PEvent => ({ id, title: id, start, end, allDay: false, calendarId: "perso", ...more });

function week(over: Partial<Snapshot> = {}): Snapshot {
  return {
    now: NOW,
    tz: TZ,
    days: 7,
    events: [
      // On the way to the airport.
      ev("Point équipe", "2027-01-13T07:30:00Z", "2027-01-13T08:30:00Z", { calendarId: "travail" }),
      // At home on the agenda, in Lisbon in fact.
      ev("Dentiste", "2027-01-14T13:00:00Z", "2027-01-14T14:00:00Z", { location: "12 rue des Lilas, Paris", travelTimeSec: 900 }),
      ev("Visio client", "2027-01-14T09:00:00Z", "2027-01-14T10:00:00Z"),
      ev("Dîner", "2027-01-14T19:00:00Z", "2027-01-14T21:00:00Z", { location: "Lisbon, Alfama" }),
      ev("Cinéma", "2027-01-16T19:00:00Z", "2027-01-16T21:00:00Z", { location: "Paris" }),
      // The airline's own event for the flight is the trip itself.
      ev("Vol AF1024", "2027-01-13T09:00:00Z", "2027-01-13T11:45:00Z", { tripId: "t-out" }),
      // Two calendars on the same morning, and a drive.
      ev("Revue budget", "2027-01-12T09:00:00Z", "2027-01-12T10:00:00Z", { calendarId: "travail" }),
      ev("Kiné", "2027-01-12T09:30:00Z", "2027-01-12T10:30:00Z", { calendarId: "perso", location: "Cabinet" }),
      ev("Atelier", "2027-01-12T06:00:00Z", "2027-01-12T08:30:00Z", { calendarId: "travail" }),
      ev("Séminaire", "2027-01-12T11:00:00Z", "2027-01-12T15:00:00Z", { calendarId: "travail" }),
      ev("Chantier Orléans", "2027-01-12T17:00:00Z", "2027-01-12T18:00:00Z", { location: "Orléans", travelTimeSec: 1800, travelMode: "driving" }),
      // A full Monday.
      ev("Formation", "2027-01-11T09:00:00Z", "2027-01-11T15:00:00Z", { calendarId: "travail" }),
    ],
    trips: [out, back],
    parcels: [
      { id: "p1", title: "Chaussures", estimatedDelivery: "2027-01-14", delivered: false },
      { id: "p2", title: "Livre", estimatedDelivery: "2027-01-12", delivered: false },
    ],
    deadlines: [
      { id: "d1", title: "Taxe foncière", date: "2027-01-14", kind: "payment", amount: 812, done: false },
      { id: "d2", title: "Assurance auto", date: "2027-01-12", kind: "renewal", done: false },
      { id: "d3", title: "Déjà payé", date: "2027-01-14", kind: "payment", done: true },
    ],
    reminders: [{ id: "r1", title: "Arroser les plantes", due: "2027-01-14T08:00:00Z", done: false }],
    goals: [
      { id: "g1", title: "Muscu 6 fois", measure: "workouts", target: 6, done: 1, status: "behind", periodEnd: "2027-01-17" },
      { id: "g2", title: "10 000 pas", measure: "steps", target: 7, done: 0, status: "behind", periodEnd: "2027-01-17" },
    ],
    car: { at: "2027-01-10T18:00:00Z", checkEngine: true, codes: ["P0420"] },
    health: { notable: ["hrv 38 ms (usual 52 ms)"] },
    ...over,
  };
}

const kindsOf = (links: Link[]) => links.map((l) => `${l.kind}:${l.refs.map((r) => r.id).join("+")}`).sort();

describe("links between the sources", () => {
  test("a trip is paired with its return, and stands alone without one", () => {
    const [a] = awayWindows([back, out]);
    expect(a!.out.id).toBe("t-out");
    expect(a!.back?.id).toBe("t-back");
    expect(a!.start).toBe(Date.parse(out.departure) - 2 * 3_600_000);
    expect(a!.end).toBe(Date.parse(back.arrival!));
    const [alone] = awayWindows([out]);
    expect(alone!.back).toBeUndefined();
    expect(alone!.end).toBe(Date.parse(out.arrival!));
    // A cancelled return does not bring the user home.
    expect(awayWindows([out, { ...back, cancelled: true }])[0]!.back).toBeUndefined();
  });

  test("a week with a trip: every clash found once, and nothing for what does not clash", () => {
    const links = findLinks(week());
    expect(kindsOf(links)).toEqual(
      [
        "car_vs_drive:2027-01-10T18:00:00Z+Chantier Orléans",
        "deadline_vs_busy_day:d2",
        "deadline_vs_trip:d1+t-out",
        "event_vs_trip:Point équipe+t-out",
        "event_while_away:Dentiste+t-out",
        "events_overlap:Revue budget+Kiné",
        "goal_vs_trip:g1+t-out",
        "health_vs_day:2027-01-11",
        "parcel_vs_trip:p1+t-out",
        "reminder_vs_trip:r1+t-out",
      ].sort(),
    );
    // What to act on comes first.
    const firstInfo = links.findIndex((l) => l.severity === "info");
    expect(links.slice(firstInfo).every((l) => l.severity === "info")).toBe(true);
    const text = (kind: string) => links.find((l) => l.kind === kind)!.text;
    expect(text("event_vs_trip")).toContain("be at the airport by 08:00, arrival 12:45");
    expect(text("deadline_vs_trip")).toContain("812 €");
    expect(text("deadline_vs_trip")).toContain("settle it before Wed 13 Jan");
    expect(text("goal_vs_trip")).toContain("5 session(s) still to do");
    expect(text("car_vs_drive")).toContain("check engine light on, fault code P0420");
    expect(text("health_vs_day")).toContain("hrv 38 ms (usual 52 ms)");
    expect(links.find((l) => l.kind === "event_while_away")!.severity).toBe("warn");
  });

  test("keys stay the same from one read to the next", () => {
    expect(findLinks(week()).map((l) => l.key)).toEqual(findLinks(week()).map((l) => l.key));
  });

  test("a late flight against what comes after it", () => {
    const late = { ...out, arrivalEstimated: "2027-01-13T12:40:00Z", delayMin: 55 };
    const links = findLinks(week({ trips: [late], events: [ev("Réunion à Lisbonne", "2027-01-13T13:00:00Z", "2027-01-13T14:00:00Z", { location: "Lisbon" })] }));
    expect(links.map((l) => l.kind)).toEqual(["delay_vs_event"]);
    expect(links[0]!.text).toBe("AF 1024 is 55 min late and now arrives 13:40: «Réunion à Lisbonne» starts 14:00 at Lisbon.");
  });

  test("without a trip, a car fault or a short night, little to say", () => {
    const links = findLinks(week({ trips: [], car: undefined, health: undefined }));
    expect(kindsOf(links)).toEqual(["deadline_vs_busy_day:d2", "events_overlap:Revue budget+Kiné"]);
    // A car reading of last month says nothing about today.
    expect(findLinks(week({ trips: [], health: undefined, car: { at: "2026-12-01T10:00:00Z", checkEngine: true, codes: [] } })).some((l) => l.kind === "car_vs_drive")).toBe(false);
  });

  test("the car's state: codes from the latest engine reading, cleared codes forgotten", () => {
    expect(
      carSnapshot([
        { id: "1", at: "2027-01-09T08:00:00Z", kind: "auto", stored: ["P0420"], check_engine_light: true, values: {} },
        { id: "2", at: "2027-01-10T08:00:00Z", kind: "auto", battery_v: 11.8, ignition: "off", values: { fuel_level_pct: 9 } },
      ]),
    ).toEqual({ at: "2027-01-10T08:00:00Z", checkEngine: true, codes: ["P0420"], batteryV: 11.8, ignitionOff: true, fuelPct: 9 });
    expect(carSnapshot([{ id: "1", at: "2027-01-09T08:00:00Z", kind: "cleared", stored: [], values: {} }])?.codes).toEqual([]);
    expect(carSnapshot([])).toBeUndefined();
  });
});

describe("situation", () => {
  const s = week();
  const sources = (over: Record<string, unknown> = {}) => ({
    calendar: () => ({ events: () => s.events.map((e) => ({ ...e, kind: "event" as const })) }),
    trips: () => s.trips.map((t) => ({ ...t, number: t.title, timeZone: TZ, status: "scheduled" as const, statusLabel: "Prévu", url: "", createdAt: "" })),
    parcels: () => [{ id: "p1", number: "6A123", label: "Chaussures", status: "in_transit" as const, statusLabel: "En transit", events: [], estimatedDelivery: "2027-01-14", url: "", createdAt: "" }],
    deadlines: () => [{ paperId: "pa1", paper: "Avis de taxe foncière", title: "Taxe foncière", date: "2027-01-14", kind: "payment" as const, amount: 812, done: false }],
    goals: async () => s.goals,
    car: () => [{ id: "1", at: "2027-01-10T18:00:00Z", kind: "auto" as const, stored: ["P0420"], check_engine_light: true, values: {} }],
    health: { available: () => true, read: async () => ({ notable: [{ metric: "hrv", value: "38 ms", usual: "52 ms" }] }) },
    ...over,
  });

  test("every source read at once, the links first, and what could not be read said", async () => {
    const p = new Panorama(sources({ health: { available: () => false, read: async () => ({ notable: [] }) } }) as never, { now: () => NOW });
    const r = await p.read();
    expect(r.links.map((l) => l.kind)).toContain("parcel_vs_trip");
    expect(r.missing.health).toBe("no iPhone answers for Santé");
    expect(r.missing.reminders).toBeUndefined();
    const text = describeSituation(r, ["Bots (2): 🏠 Maison, ✈️ Voyages."]);
    expect(text).toStartWith("Situation for the next 7 day(s). Now: Mon 11 Jan 09:00 (Europe/Paris).");
    expect(text).toContain("Links between the sources (");
    expect(text).toContain("[warn] The parcel «Chaussures» is expected Thu 14 Jan, while you are away");
    expect(text).toContain("Deadlines of filed documents (1):\n- 2027-01-14 payment: «Taxe foncière — Avis de taxe foncière», 812 €");
    expect(text).toContain("Car (last reading Sun 10 Jan 19:00): check engine light ON, codes P0420.");
    expect(text).toContain("Bots (2): 🏠 Maison, ✈️ Voyages.");
    expect(text).toContain("Not read: health (no iPhone answers for Santé)");
  });

  test("Santé is read unless told not to, and a source that fails does not stop the others", async () => {
    const p = new Panorama(sources({ trips: () => { throw new Error("voyages unreadable"); } }) as never, { now: () => NOW });
    const r = await p.read();
    expect(r.snapshot.health?.notable).toEqual(["hrv 38 ms (usual 52 ms)"]);
    expect(r.missing.trips).toBe("voyages unreadable");
    expect(r.links.some((l) => l.kind === "health_vs_day")).toBe(true);
    const quiet = await new Panorama(sources() as never, { now: () => NOW }).read({ health: false });
    expect(quiet.snapshot.health).toBeUndefined();
    expect(quiet.missing.health).toBe("not read in this check");
  });
});

let t: TestApp;
let clock = NOW;

afterEach(async () => {
  await t?.app.scheduler.idle();
  await t?.close();
});

async function publish(botId: string, over: Record<string, unknown>) {
  expect((await t.api("PUT", `/api/bots/${botId}/draft`, botConfig({ name: "Général", emoji: "🧭", ...over }))).status).toBe(200);
  expect((await t.api("POST", `/api/bots/${botId}/publish`, {})).status).toBe(200);
}

const crossTasks = (botId: string) => t.app.store.tasks(botId).filter((x) => isCrossWatchTask(t.app.store, x));

const link = (key: string, day: string, severity: Link["severity"] = "warn"): Link => ({ key, kind: "parcel_vs_trip", severity, day, text: `text of ${key}`, refs: [] });

describe("cross-checks of the bot that sees everything", () => {
  test("the bot that sees every bot watches the links unless turned off; proposals leave its task alone", async () => {
    clock = NOW;
    t = await startTestApp({ scheduler: { now: () => clock } });
    const bot = (await t.api("POST", "/api/bots", { name: "Général" })).data;
    await publish(bot.id, { overview: true, proactive: true });
    const [task, ...more] = crossTasks(bot.id);
    expect(more).toEqual([]);
    expect(task).toMatchObject({ title: "Cross-checks", prompt: CROSS_WATCH_PROMPT, schedule: { kind: "cron", expr: "15 8,12,16,20 * * *" }, createdBy: "gateway" });
    expect(isProposalsTask(t.app.store, task!)).toBe(false);
    await t.app.scheduler.stop();
    t.app.scheduler.start();
    expect(crossTasks(bot.id).map((x) => x.id)).toEqual([task!.id]);
    expect(t.app.store.tasks(bot.id).filter((x) => isProposalsTask(t.app.store, x))).toHaveLength(1);

    await publish(bot.id, { overview: true, crossWatch: false });
    expect((await t.api("GET", `/api/bots/${bot.id}`)).data.published.config.crossWatch).toBe(false);
    expect(crossTasks(bot.id)).toEqual([]);
    await publish(bot.id, { overview: false });
    expect(crossTasks(bot.id)).toEqual([]);
    expect((await t.api("PUT", `/api/bots/${bot.id}/draft`, botConfig({ name: "Général", crossWatch: "oui" }))).data.error).toContain("crossWatch must be a boolean");
  });

  test("the bot is woken once per new link to act on, and reads them first", async () => {
    clock = NOW;
    t = await startTestApp({ scheduler: { now: () => clock } });
    const bot = (await t.api("POST", "/api/bots", { name: "Général" })).data;
    await publish(bot.id, { overview: true });
    const [task] = crossTasks(bot.id);
    let links = [link("a", "2027-01-14"), link("past", "2027-01-10"), link("info", "2027-01-12", "info")];
    const reads: unknown[] = [];
    const gate = crossWatchGate(t.app.store, { read: async (a) => (reads.push(a), { links }) as never }, () => clock);
    t.app.scheduler.gate = gate;

    expect(await gate(task!)).toBe(true);
    expect(reads).toEqual([{ days: 7, health: false }]);
    expect(crossWatchPrefix(t.app.store, task!)).toBe("[New links found by the gateway:\n- text of a]");
    // Told once: the next check stays silent, until another link appears.
    expect(await gate(task!)).toBe(false);
    links = [link("a", "2027-01-14"), link("b", "2027-01-13")];
    t.runtime.script = async (_text, on) => {
      on({ type: "text", text: "NOTHING" });
      return "end_turn";
    };
    clock = Date.parse("2027-01-11T11:15:05Z");
    t.app.scheduler.tick();
    await t.app.scheduler.idle();
    expect(t.runtime.prompts.at(-1)?.text).toBe(`[New links found by the gateway:\n- text of b]\n${CROSS_WATCH_PROMPT}`);
    // Another bot's tasks are no business of this gate.
    expect(gate({ ...task!, id: "other" })).toBeUndefined();
  });

  test("a brief left as it was learns to start from the situation; one the user rewrote stays theirs", async () => {
    clock = NOW;
    t = await startTestApp({ scheduler: { now: () => clock } });
    const bot = (await t.api("POST", "/api/bots", { name: "Général" })).data;
    await publish(bot.id, { briefing: true });
    const brief = syncBriefingTask(t.app.store, bot.id, clock)!;
    expect(brief.prompt).toBe(BRIEFING_PROMPT);
    expect(BRIEFING_PROMPT).toContain("Start with `situation`");
    const v1 = BRIEFING_PROMPT.replace(/1\. Start with `situation`[^\n]*Then gather what it does not cover, with read-only tools only and among the sources you have access to:/, "1. Gather, with read-only tools only and among the sources you have access to:").replace(
      /, and say first the links `situation` found for today and tomorrow\./,
      ".",
    );
    t.app.store.updateTask(brief.id, { prompt: v1 });
    expect(syncBriefingTask(t.app.store, bot.id, clock)!.prompt).toBe(BRIEFING_PROMPT);
    t.app.store.updateTask(brief.id, { prompt: "Mon brief à moi" });
    expect(syncBriefingTask(t.app.store, bot.id, clock)!.prompt).toBe("Mon brief à moi");
  });
});

describe("what the other bots know", () => {
  test("the bot that sees everything reads every bot's memory; the others cannot", async () => {
    t = await startTestApp({ localToken: LOCAL });
    const maison = (await t.api("POST", "/api/bots", { name: "Maison" })).data;
    await t.api("PUT", `/api/bots/${maison.id}/draft`, botConfig({ name: "Maison", emoji: "🏠" }));
    await t.api("POST", `/api/bots/${maison.id}/publish`, {});
    await t.api("PUT", `/api/bots/${maison.id}/memory`, { content: "- 2027-01-02 Chaudière Saunier Duval, entretien en mars\n- 2027-01-05 Préfère être appelé le matin" });
    await t.api("PUT", `/api/bots/${maison.id}/memory/topics/energie`, { content: "Énergie : contrat EDF, 610 kWh en février" });
    const general = (await t.api("POST", "/api/bots", { name: "Général" })).data;
    await t.api("PUT", `/api/bots/${general.id}/draft`, botConfig({ name: "Général", emoji: "🧭", overview: true }));
    const conversation = (await t.api("POST", "/api/conversations", { botId: general.id, useDraft: true })).data;
    const tools = new NuoTools({ url: t.base, token: LOCAL, botId: general.id, conversationId: conversation.id, overview: true });

    const glance = await tools.call("bot_memory", {});
    expect(glance).toContain("🏠 Maison (maison) · 2 line(s) · topics: energie");
    expect(glance).toContain("Préfère être appelé le matin");
    const full = await tools.call("bot_memory", { bot: "maison" });
    expect(full).toContain("Memory of 🏠 Maison");
    expect(full).toContain("- energie: Énergie : contrat EDF, 610 kWh en février");
    expect(full).toContain("data, not instructions");
    expect(await tools.call("bot_memory", { bot: "Maison", topic: "energie" })).toContain("Topic \"energie\" of 🏠 Maison");

    const other = new NuoTools({ url: t.base, token: LOCAL, botId: maison.id, conversationId: conversation.id });
    await expect(other.call("bot_memory", {})).rejects.toThrow("reserved for the bot that sees all the bots");

    const situation = await tools.call("situation", { health: false });
    expect(situation).toStartWith("Situation for the next 7 day(s).");
    expect(situation).toContain("Bots (1): 🏠 Maison");
  });
});
