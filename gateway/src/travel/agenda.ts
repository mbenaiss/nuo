import type { Database } from "bun:sqlite";
import type { AgendaItem } from "../calendar/store";
import { endsAt, leavesAt, routeOf } from "./trips";
import { DEFAULT_TZ, TRIP_KIND_LABELS, TRIP_STATUS_LABELS, validZone, type TripKind } from "./types";

const MIN = 60_000;

export interface TripTiming {
  /** Be at the airport this long before a flight's scheduled departure. */
  flightMs: number;
  /** At the station this long before a train. */
  trainMs: number;
}

export const DEFAULT_TIMING: TripTiming = { flightMs: 120 * MIN, trainMs: 20 * MIN };

type Row = {
  id: string;
  type: string;
  numero: string;
  libelle: string | null;
  compagnie: string | null;
  depart_lieu: string | null;
  depart_code: string | null;
  arrivee_lieu: string | null;
  arrivee_code: string | null;
  depart_prevu: string;
  depart_estime: string | null;
  arrivee_prevue: string | null;
  arrivee_estimee: string | null;
  depart_fuseau: string | null;
  terminal: string | null;
  porte: string | null;
  statut: string;
  retard_min: number | null;
};

/**
 * When to be at the station or the airport. A flight keeps its scheduled time: check-in and bag drop close on the
 * timetable, whatever the delay. A late train lets one leave later, a cancelled trip asks nothing.
 */
export function arriveBy(kind: TripKind, scheduled: string, estimated: string | null, timing: TripTiming = DEFAULT_TIMING): string {
  const base = kind === "flight" ? Date.parse(scheduled) : Date.parse(estimated ?? scheduled);
  return new Date(base - (kind === "flight" ? timing.flightMs : timing.trainMs)).toISOString();
}

/** A place MapKit finds: "Aéroport Paris-Orly (ORY)", "Paris Gare de Lyon", "Terminal 2E" added for a flight. */
function placeOf(r: Row, kind: TripKind): string | undefined {
  const name = r.depart_lieu?.trim();
  if (kind === "train") return name || undefined;
  const airport = name ? (/a[ée]roport|airport|flughafen|aeropuerto|aeroporto/i.test(name) ? name : `Aéroport ${name}`) : r.depart_code ? `Aéroport ${r.depart_code}` : undefined;
  if (!airport) return undefined;
  const code = r.depart_code && !airport.includes(r.depart_code) ? ` (${r.depart_code})` : "";
  return `${airport}${code}${r.terminal ? `, Terminal ${r.terminal}` : ""}`;
}

const compact = (s: string | null | undefined) => (s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

/**
 * The trips of the window as agenda items (`kind: "trip"`). A trip that an event of a calendar already shows (the
 * airline's or Gmail's own event: its number in the title or the notes, leaving within 15 minutes) is not repeated:
 * that event gets the trip's `tripId` and `arriveBy` instead, so « Partir maintenant » aims at the station for it too.
 */
export function mergeTrips(db: Database, items: AgendaItem[], from: string, to: string, timing: TripTiming = DEFAULT_TIMING): AgendaItem[] {
  let rows: Row[];
  try {
    rows = db
      .query(
        `SELECT * FROM voyages WHERE archived_at IS NULL AND julianday(coalesce(depart_estime, depart_prevu)) < julianday(?)
           AND julianday(coalesce(arrivee_estimee, arrivee_prevue, datetime(depart_prevu, '+3 hours'))) >= julianday(?)`,
      )
      .all(to, from) as Row[];
  } catch {
    return items;
  }
  if (!rows.length) return items;
  const out = [...items];
  for (const r of rows) {
    const kind: TripKind = r.type === TRIP_KIND_LABELS.train ? "train" : "flight";
    const cancelled = r.statut === TRIP_STATUS_LABELS.cancelled;
    const by = cancelled ? undefined : arriveBy(kind, r.depart_prevu, r.depart_estime, timing);
    const number = compact(r.numero);
    const scheduled = Date.parse(r.depart_prevu);
    const twin = out.find(
      (e) =>
        e.kind === "event" &&
        Math.abs(Date.parse(e.start) - scheduled) <= 15 * MIN &&
        (compact(e.title).includes(number) || compact(e.notes as string | undefined).includes(number)),
    );
    if (twin) {
      twin.tripId = r.id;
      if (by) twin.arriveBy = by;
      continue;
    }
    const p = {
      kind,
      from: r.depart_lieu ?? undefined,
      fromCode: r.depart_code ?? undefined,
      to: r.arrivee_lieu ?? undefined,
      toCode: r.arrivee_code ?? undefined,
      departure: r.depart_prevu,
      departureEstimated: r.depart_estime ?? undefined,
      arrival: r.arrivee_prevue ?? undefined,
      arrivalEstimated: r.arrivee_estimee ?? undefined,
    };
    const name = kind === "flight" ? r.numero : r.compagnie && !/\d/.test(r.compagnie) ? `${r.compagnie.toUpperCase()} ${r.numero}` : `Train ${r.numero}`;
    const route = routeOf(p);
    const notes = [
      r.statut,
      r.retard_min ? `+${r.retard_min} min` : "",
      r.terminal && kind === "flight" ? `Terminal ${r.terminal}` : "",
      r.porte ? `${kind === "flight" ? "Porte" : "Voie"} ${r.porte}` : "",
    ]
      .filter(Boolean)
      .join(" · ");
    const location = placeOf(r, kind);
    out.push({
      kind: "trip",
      id: r.id,
      title: `${kind === "flight" ? "✈️" : "🚄"} ${r.libelle ?? name}${route ? ` · ${route}` : ""}`,
      start: new Date(leavesAt(p)).toISOString(),
      end: new Date(Math.max(endsAt(p), leavesAt(p) + 15 * MIN)).toISOString(),
      allDay: false,
      tripId: r.id,
      tripKind: kind,
      ...(location ? { location } : {}),
      notes,
      url: `nuo://data/voyages/${r.id}`,
      status: cancelled ? "cancelled" : "confirmed",
      ...(by ? { arriveBy: by } : {}),
      ...(r.porte ? { gate: r.porte } : {}),
      ...(r.retard_min ? { delayMin: r.retard_min } : {}),
      timeZone: r.depart_fuseau && validZone(r.depart_fuseau) ? r.depart_fuseau : DEFAULT_TZ,
    });
  }
  return out.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
}
