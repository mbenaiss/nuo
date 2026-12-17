import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDataDb } from "../src/data/db";
import { ScanTools } from "../src/scan/service";
import { mergeTrips } from "../src/travel/agenda";
import { tripsFromMail } from "../src/travel/extract";
import { aeroUpdate, AeroDataBoxSource, sncfUpdate, type TripQuery, type TripSource, type TripUpdate } from "../src/travel/status";
import { Trips, type TripMailSource, type TripOptions } from "../src/travel/trips";
import { cleanTripNumber, toInstant } from "../src/travel/types";
import type { AgendaItem } from "../src/calendar/store";
import { FakePusher } from "./helpers";

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const ld = (data: unknown) => `<html><head><script type="application/ld+json">${JSON.stringify(data)}</script></head><body>Merci</body></html>`;

describe("numbers and times", () => {
  test("flight and train numbers", () => {
    expect(cleanTripNumber("flight", "af1234")).toBe("AF 1234");
    expect(cleanTripNumber("flight", "U2 0451")).toBe("U2 451");
    expect(cleanTripNumber("flight", "1234")).toBeUndefined();
    expect(cleanTripNumber("train", "TGV 6609")).toBe("6609");
    expect(cleanTripNumber("train", "n°06609")).toBeUndefined();
    expect(cleanTripNumber("train", "06609")).toBe("6609");
  });

  test("a wall-clock time is Paris time unless told otherwise", () => {
    expect(toInstant("2026-12-20T10:05")).toBe("2026-12-20T09:05:00.000Z");
    expect(toInstant("2026-07-20T10:05")).toBe("2026-07-20T08:05:00.000Z");
    expect(toInstant("2026-12-20T10:05", "America/New_York")).toBe("2026-12-20T15:05:00.000Z");
    expect(toInstant("2026-12-20 09:05Z")).toBe("2026-12-20T09:05:00.000Z");
    expect(toInstant("2026-12-20T10:05:00+01:00")).toBe("2026-12-20T09:05:00.000Z");
    expect(toInstant("demain")).toBeUndefined();
  });
});

describe("trips in mails", () => {
  test("schema.org flight reservation", () => {
    const html = ld({
      "@context": "http://schema.org",
      "@type": "FlightReservation",
      reservationNumber: "XK7P2Q",
      reservationStatus: "http://schema.org/ReservationConfirmed",
      airplaneSeat: "14C",
      reservationFor: {
        "@type": "Flight",
        flightNumber: "7700",
        airline: { "@type": "Airline", name: "Air France", iataCode: "AF" },
        departureAirport: { "@type": "Airport", name: "Paris Orly", iataCode: "ORY" },
        departureTime: "2026-12-20T10:05:00+01:00",
        departureTerminal: "1",
        arrivalAirport: { "@type": "Airport", name: "Nice Côte d'Azur", iataCode: "NCE" },
        arrivalTime: "2026-12-20T11:30:00+01:00",
      },
    });
    expect(tripsFromMail({ id: "m1", html })).toEqual([
      {
        kind: "flight",
        number: "AF 7700",
        departure: "2026-12-20T09:05:00.000Z",
        arrival: "2026-12-20T10:30:00.000Z",
        carrier: "Air France",
        from: "Paris Orly",
        fromCode: "ORY",
        to: "Nice Côte d'Azur",
        toCode: "NCE",
        terminal: "1",
        seat: "14C",
        reference: "XK7P2Q",
        source: "mail",
        mailId: "m1",
      },
    ]);
  });

  test("schema.org train reservations, a round trip, and a cancelled one left out", () => {
    const leg = (number: string, dep: string, from: string, to: string) => ({
      "@type": "TrainReservation",
      reservationNumber: "QWERTY",
      reservedTicket: { "@type": "Ticket", ticketedSeat: { "@type": "Seat", seatNumber: "64", seatSection: "7" } },
      reservationFor: {
        "@type": "TrainTrip",
        trainNumber: number,
        trainName: "TGV INOUI",
        departureStation: { "@type": "TrainStation", name: from },
        arrivalStation: { "@type": "TrainStation", name: to },
        departureTime: dep,
      },
    });
    const html = ld([
      leg("6609", "2026-12-20T10:04:00", "Paris Gare de Lyon", "Lyon Part Dieu"),
      leg("6620", "2026-12-22T18:00:00", "Lyon Part Dieu", "Paris Gare de Lyon"),
      { ...leg("6644", "2026-12-23T08:00:00", "Paris Gare de Lyon", "Lyon Part Dieu"), reservationStatus: "http://schema.org/ReservationCancelled" },
    ]);
    const trips = tripsFromMail({ html });
    expect(trips.map((t) => [t.number, t.departure, t.carrier, t.from, t.to, t.seat])).toEqual([
      ["6609", "2026-12-20T09:04:00.000Z", "TGV INOUI", "Paris Gare de Lyon", "Lyon Part Dieu", "voiture 7, place 64"],
      ["6620", "2026-12-22T17:00:00.000Z", "TGV INOUI", "Lyon Part Dieu", "Paris Gare de Lyon", "voiture 7, place 64"],
    ]);
  });

  test("a train confirmation without markup: two legs, each with its own date, times and stations", () => {
    const text = [
      "Votre voyage est confirmé",
      "Aller · ven. 20 déc.",
      "10:04 Paris Gare de Lyon",
      "12:01 Lyon Part Dieu",
      "TGV INOUI · N° 6609 · Voiture 7 · Place 64",
      "Durée 1h57",
      "",
      "Retour · dim. 22 déc.",
      "18:00 Lyon Part Dieu",
      "19:56 Paris Gare de Lyon",
      "OUIGO 7826",
      "Total : 89,00 €",
    ].join("\n");
    const trips = tripsFromMail({ text, date: "2026-11-02T12:00:00Z" });
    expect(trips.map((t) => [t.kind, t.number, t.carrier, t.departure, t.arrival, t.from, t.to])).toEqual([
      ["train", "6609", "TGV INOUI", "2026-12-20T09:04:00.000Z", "2026-12-20T11:01:00.000Z", "Paris Gare de Lyon", "Lyon Part Dieu"],
      ["train", "7826", "OUIGO", "2026-12-22T17:00:00.000Z", "2026-12-22T18:56:00.000Z", "Lyon Part Dieu", "Paris Gare de Lyon"],
    ]);
  });

  test("an airline confirmation without markup", () => {
    const text = [
      "Your booking is confirmed - booking reference ABC123",
      "easyJet flight U2 4512",
      "Saturday 9 January 2027",
      "Paris Charles de Gaulle (CDG) 07:15 → London Gatwick (LGW) 07:40",
      "Check-in: 05:15",
    ].join("\n");
    const [trip] = tripsFromMail({ text, date: "2026-12-01T10:00:00Z" });
    expect(trip).toMatchObject({ kind: "flight", number: "U2 4512", departure: "2027-01-09T06:15:00.000Z", fromCode: "CDG", toCode: "LGW", from: "Paris Charles de Gaulle" });
    // The arrival read is on Paris time too, wrong by the hour for London: the status source corrects it later.
    expect(trip!.arrival).toBe("2027-01-09T06:40:00.000Z");
  });

  test("no date or no time near the number: nothing", () => {
    expect(tripsFromMail({ text: "Le TGV 6609 est un bon train. Rendez-vous à 10:00." })).toEqual([]);
    expect(tripsFromMail({ text: "Votre commande 123456 du 12/12/2026 à 10:00 est expédiée." })).toEqual([]);
  });
});

describe("status sources", () => {
  test("AeroDataBox: delay, gate, terminal, zone", () => {
    const u = aeroUpdate(
      {
        number: "AF 7700",
        status: "Expected",
        airline: { name: "Air France" },
        departure: {
          airport: { iata: "ORY", name: "Paris Orly", timeZone: "Europe/Paris" },
          scheduledTime: { utc: "2026-12-20 09:05Z", local: "2026-12-20 10:05+01:00" },
          revisedTime: { utc: "2026-12-20 09:40Z", local: "2026-12-20 10:40+01:00" },
          terminal: "1",
          gate: "B12",
        },
        arrival: { airport: { iata: "NCE", name: "Nice" }, scheduledTime: { utc: "2026-12-20 10:30Z" } },
      },
      "AF 7700",
    );
    expect(u).toMatchObject({ status: "delayed", delayMin: 35, gate: "B12", terminal: "1", timeZone: "Europe/Paris", departure: "2026-12-20T09:05:00.000Z", departureEstimated: "2026-12-20T09:40:00.000Z", carrierName: "Air France", fromCode: "ORY", toCode: "NCE" });
    expect(aeroUpdate({ status: "Canceled" }, "AF 1").status).toBe("cancelled");
    expect(aeroUpdate({ status: "GateClosed" }, "AF 1").status).toBe("boarding");
  });

  test("AeroDataBox request: RapidAPI by default, the leg leaving from the trip's airport", async () => {
    const calls: { url: string; headers: Record<string, string> }[] = [];
    const legs = [
      { number: "AF 1", status: "Expected", departure: { airport: { iata: "CDG" }, scheduledTime: { utc: "2026-12-20 08:00Z" } }, arrival: {} },
      { number: "AF 1", status: "Expected", departure: { airport: { iata: "NCE" }, scheduledTime: { utc: "2026-12-20 12:00Z" } }, arrival: {} },
    ];
    const source = new AeroDataBoxSource("k", async (input, init) => {
      calls.push({ url: String(input), headers: init?.headers as Record<string, string> });
      return new Response(JSON.stringify(legs), { status: 200 });
    });
    const u = await source.status({ number: "AF 1", departure: "2026-12-20T08:00:00.000Z", fromCode: "NCE" });
    expect(calls[0]!.url).toBe("https://aerodatabox.p.rapidapi.com/flights/number/AF1/2026-12-20?withAircraftImage=false&withLocation=false");
    expect(calls[0]!.headers["X-RapidAPI-Key"]).toBe("k");
    expect(u?.fromCode).toBe("NCE");
  });

  test("SNCF: the trip's stops, a delay from the disruptions, a deleted stop cancels", () => {
    const data = {
      vehicle_journeys: [
        {
          name: "6609",
          disruptions: [{ id: "d1" }],
          stop_times: [
            { stop_point: { name: "Paris Gare de Lyon" }, departure_time: "100400", arrival_time: "100400" },
            { stop_point: { name: "Lyon Part Dieu" }, departure_time: "120400", arrival_time: "120100" },
            { stop_point: { name: "Marseille Saint-Charles" }, arrival_time: "134500", departure_time: "134500" },
          ],
        },
      ],
      disruptions: [
        {
          id: "d1",
          severity: { effect: "SIGNIFICANT_DELAYS" },
          messages: [{ text: "Panne de signalisation" }],
          impacted_objects: [
            {
              impacted_stops: [
                { stop_point: { name: "Paris Gare de Lyon" }, base_departure_time: "100400", amended_departure_time: "102400", departure_status: "delayed" },
                { stop_point: { name: "Lyon Part Dieu" }, base_arrival_time: "120100", amended_arrival_time: "122100", arrival_status: "delayed" },
              ],
            },
          ],
        },
      ],
    };
    const q: TripQuery = { number: "6609", departure: "2026-12-20T09:04:00.000Z", from: "Paris Gare de Lyon", to: "Lyon Part-Dieu" };
    const u = sncfUpdate(data, q, Date.parse("2026-12-20T07:00:00Z"));
    expect(u).toMatchObject({
      status: "delayed",
      delayMin: 20,
      departure: "2026-12-20T09:04:00.000Z",
      departureEstimated: "2026-12-20T09:24:00.000Z",
      arrival: "2026-12-20T11:01:00.000Z",
      arrivalEstimated: "2026-12-20T11:21:00.000Z",
      to: "Lyon Part Dieu",
      note: "Panne de signalisation",
    });
    data.disruptions[0]!.impacted_objects[0]!.impacted_stops[0]!.departure_status = "deleted";
    expect(sncfUpdate(data, q, Date.parse("2026-12-20T07:00:00Z"))?.status).toBe("cancelled");
  });
});

class ScriptedSource implements TripSource {
  calls: TripQuery[] = [];
  constructor(
    readonly kind: "flight" | "train",
    private answers: (Partial<TripUpdate> | Error)[],
  ) {}
  async status(q: TripQuery): Promise<TripUpdate | undefined> {
    this.calls.push(q);
    const a = this.answers.length > 1 ? this.answers.shift()! : this.answers[0];
    if (a instanceof Error) throw a;
    return a ? ({ status: "on_time", source: "aerodatabox", ...a } as TripUpdate) : undefined;
  }
}

function setup(sources: { flight?: TripSource; train?: TripSource } = {}, o: Partial<TripOptions> = {}, mail?: TripMailSource) {
  const dir = mkdtempSync(join(tmpdir(), "nuo-trips-"));
  dirs.push(dir);
  const db = openDataDb(join(dir, "data.db"));
  const pusher = new FakePusher();
  const clock = { now: Date.parse("2026-12-20T06:00:00Z") };
  const meta = new Map<string, string>();
  const trips = new Trips(
    db,
    sources,
    pusher,
    () => [{ id: "iphone", name: "iPhone", apnsToken: "ab", apnsEnvironment: "development" } as any],
    { clock: () => clock.now, autoStart: false, meta: { get: (k) => meta.get(k), set: (k, v) => void meta.set(k, v) }, ...o },
    mail,
  );
  return { db, pusher, trips, clock, meta };
}

describe("trips", () => {
  test("added, checked once without a push, then a delay and a gate are pushed together", async () => {
    const source = new ScriptedSource("flight", [{ status: "on_time", delayMin: 0 }, { status: "delayed", delayMin: 35, departureEstimated: "2026-12-20T09:40:00.000Z", gate: "B12" }]);
    const { trips, pusher, clock } = setup({ flight: source }, { language: () => "fr" });
    const { trip, created } = await trips.add({ kind: "flight", number: "af7700", departure: "2026-12-20T10:05", from: "Paris Orly", fromCode: "ory", to: "Nice", toCode: "NCE" });
    expect(created).toBe(true);
    expect(trip).toMatchObject({ number: "AF 7700", title: "AF 7700", status: "on_time", statusLabel: "À l'heure", fromCode: "ORY", departure: "2026-12-20T09:05:00.000Z" });
    expect(pusher.sent).toHaveLength(0);
    clock.now += 21 * 60_000;
    expect(await trips.tick()).toBe(1);
    expect(pusher.sent).toHaveLength(1);
    expect(pusher.sent[0]!.payload).toMatchObject({
      title: "✈️ AF 7700 : retard de 35 min, porte B12",
      body: "Départ 10:40 · ORY → NCE",
      category: "nuo.trip",
      destination: { kind: "link", url: `nuo://data/voyages/${trip.id}` },
    });
    expect(pusher.sent[0]!.payload.defer).toBeUndefined();
    // Checked again only once the delay for its distance has passed.
    expect(await trips.tick()).toBe(0);
  });

  test("the same flight on the same day is completed, not doubled; far trips are not asked yet", async () => {
    const source = new ScriptedSource("flight", [{ status: "on_time" }]);
    const { trips } = setup({ flight: source });
    await trips.add({ kind: "flight", number: "AF 66", departure: "2027-02-01T10:00", source: "mail" });
    expect(source.calls).toHaveLength(0);
    const again = await trips.add({ kind: "flight", number: "AF66", departure: "2027-02-01T10:00", seat: "12A", reference: "PNR123", label: "New York" });
    expect(again.created).toBe(false);
    expect(again.trip).toMatchObject({ seat: "12A", reference: "PNR123", label: "New York", source: "mail" });
    expect(trips.list()).toHaveLength(1);
  });

  test("a cancellation is pushed alone; no source keeps the trip with its times", async () => {
    const { trips, pusher, clock } = setup({ train: new ScriptedSource("train", [{ status: "on_time" }, { status: "cancelled", note: "Mouvement social" }]) });
    const { trip } = await trips.add({ kind: "train", number: "6609", carrier: "TGV INOUI", departure: "2026-12-20T10:04", from: "Paris Gare de Lyon", to: "Lyon Part Dieu" });
    expect(trip.title).toBe("TGV INOUI 6609");
    clock.now += 21 * 60_000;
    await trips.tick();
    expect(pusher.sent.map((s) => s.payload.title)).toEqual(["🚄 TGV INOUI 6609: cancelled"]);
    expect(pusher.sent[0]!.payload.body).toContain("Mouvement social");
    expect(trips.list()).toHaveLength(0);
    expect(trips.list({ includeDone: true })).toHaveLength(1);

    const bare = setup();
    const t2 = await bare.trips.add({ kind: "flight", number: "AF 1", departure: "2026-12-20T10:00" });
    expect(t2.trip.status).toBe("scheduled");
    expect(await bare.trips.tick()).toBe(0);
  });

  test("bad input is refused", async () => {
    const { trips } = setup();
    await expect(trips.add({ kind: "flight", number: "1234", departure: "2026-12-20T10:00" })).rejects.toThrow("invalid number");
    await expect(trips.add({ kind: "train", number: "6609", departure: "soon" })).rejects.toThrow("invalid departure");
  });

  test("mail scan: the last 30 days the first time, each mail once, each new trip pushed once", async () => {
    const queries: string[] = [];
    const mails: Record<string, { html?: string; text?: string; date?: string }> = {
      a: { text: "Aller · ven. 20 déc.\n10:04 Paris Gare de Lyon\n12:01 Lyon Part Dieu\nTGV INOUI · N° 6609", date: "2026-12-01T10:00:00Z" },
      b: { text: "Merci pour votre commande n° 123456" },
      c: { text: "Vol AF 1000 du 01/01/2025 à 10:00", date: "2024-12-01T10:00:00Z" },
    };
    let reads = 0;
    const mail: TripMailSource = {
      accounts: () => ["me@example.com"],
      search: async (_a, q) => {
        queries.push(q);
        return Object.keys(mails);
      },
      read: async (_a, id) => {
        reads++;
        return { id, ...mails[id] };
      },
    };
    const { trips, pusher } = setup({}, { language: () => "fr" }, mail);
    const found = await trips.scanMail();
    expect(found.map((t) => t.number)).toEqual(["6609"]);
    expect(queries[0]).toStartWith("newer_than:30d ");
    expect(pusher.sent.map((s) => [s.payload.title, s.payload.defer])).toEqual([["🚄 Voyage repéré dans tes mails : TGV INOUI 6609", "other"]]);
    expect(await trips.scanMail()).toEqual([]);
    expect(queries[1]).toStartWith("newer_than:3d ");
    expect(reads).toBe(3);
    expect(pusher.sent).toHaveLength(1);
  });

  test("tools: trip_track returns the card, trip_list describes", async () => {
    const { trips } = setup();
    const tools = new ScanTools(null as any, null as any, trips);
    const out = await tools.call("trip_track", { kind: "train", number: "6609", departure: "2026-12-20T10:04", carrier: "TGV INOUI", from: "Paris Gare de Lyon", to: "Lyon Part Dieu" });
    expect(out).toStartWith("::flight {");
    const card = JSON.parse(out.split("\n")[0]!.slice("::flight ".length));
    expect(card).toMatchObject({ mode: "train", number: "TGV INOUI 6609", airline: "TGV INOUI", date: "2026-12-20", from: { code: "Paris", city: "Paris Gare de Lyon", time: "10:04" }, to: { code: "Lyon", city: "Lyon Part Dieu" }, status: "Scheduled", statusKind: "scheduled" });
    expect(out).toContain("NUO_SNCF_API_KEY");
    const list = await tools.call("trip_list", {});
    expect(list).toContain("TGV INOUI 6609 Paris Gare de Lyon → Lyon Part Dieu: Scheduled");
    expect(list).toContain("departure: Sun 20 Dec, 10:04 (Europe/Paris)");
  });
});

describe("agenda", () => {
  test("a trip is an item to be at the airport 2 h before; an event already showing it gets the trip instead", async () => {
    const { trips, db } = setup();
    const { trip: flight } = await trips.add({ kind: "flight", number: "AF 7700", departure: "2026-12-20T10:05", arrival: "2026-12-20T11:30", from: "Paris Orly", fromCode: "ORY", to: "Nice", toCode: "NCE", terminal: "1" });
    const { trip: train } = await trips.add({ kind: "train", number: "6620", carrier: "OUIGO", departure: "2026-12-22T18:00", from: "Lyon Part Dieu", to: "Paris Gare de Lyon" });
    const event: AgendaItem = { kind: "event", id: "e1", title: "Train OUIGO 6620", start: "2026-12-22T17:00:00.000Z", end: "2026-12-22T19:00:00.000Z", allDay: false };
    const items = mergeTrips(db, [event], "2026-12-19T00:00:00Z", "2026-12-24T00:00:00Z");
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      kind: "trip",
      id: flight.id,
      title: "✈️ AF 7700 · ORY → NCE",
      start: "2026-12-20T09:05:00.000Z",
      end: "2026-12-20T10:30:00.000Z",
      location: "Aéroport Paris Orly (ORY), Terminal 1",
      arriveBy: "2026-12-20T07:05:00.000Z",
      url: `nuo://data/voyages/${flight.id}`,
    });
    expect(items[1]).toMatchObject({ kind: "event", id: "e1", tripId: train.id, arriveBy: "2026-12-22T16:40:00.000Z" });
    expect(mergeTrips(db, [], "2027-01-01T00:00:00Z", "2027-01-02T00:00:00Z")).toEqual([]);
  });
});
