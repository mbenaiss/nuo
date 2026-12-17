import { htmlToText } from "../google/api";
import { zonedToUtc } from "../scheduler/cron";
import { cleanTripNumber, DEFAULT_TZ, toInstant, type TripDraft, type TripKind } from "./types";

/** One mail, as the Gmail API or a forwarded mail gives it. */
export interface MailInput {
  id?: string;
  subject?: string;
  from?: string;
  /** When it was sent (RFC 2822 or ISO 8601): a date without a year is read as the next one after it. */
  date?: string;
  html?: string;
  text?: string;
}

/**
 * The flights and trains a booking mail announces. The schema.org markup that airlines and SNCF Connect put in their
 * mails for Gmail (`FlightReservation`, `TrainReservation`) comes first; without it, the text is read for a train or
 * flight number with a date and a departure time near it. A cancelled reservation gives nothing.
 */
export function tripsFromMail(m: MailInput): TripDraft[] {
  const sent = m.date ? Date.parse(m.date) : Number.NaN;
  const marked = m.html ? fromMarkup(m.html) : [];
  const found = marked.length ? marked : fromText(m.text?.trim() ? m.text : htmlToText(m.html ?? ""), Number.isNaN(sent) ? Date.now() : sent);
  const seen = new Set<string>();
  return found
    .filter((d) => {
      const key = `${d.kind}|${d.number}|${d.departure.slice(0, 10)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((d) => ({ ...d, source: "mail" as const, ...(m.id ? { mailId: m.id } : {}) }));
}

// Markup

type Node = Record<string, unknown>;

const typeOf = (n: unknown): string[] => {
  const t = (n as Node | undefined)?.["@type"];
  return (Array.isArray(t) ? t : [t]).filter((x): x is string => typeof x === "string").map((x) => x.replace(/^https?:\/\/schema\.org\//, ""));
};
const text = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : undefined);
const nameOf = (v: unknown): string | undefined => (typeof v === "string" ? text(v) : text((v as Node | undefined)?.name));

function decodeEntities(s: string): string {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/** Every JSON-LD node of the page, `@graph` and arrays flattened. */
function jsonLdNodes(html: string): Node[] {
  const out: Node[] = [];
  const walk = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") {
      out.push(v as Node);
      const graph = (v as Node)["@graph"];
      if (graph) walk(graph);
    }
  };
  for (const m of html.matchAll(/<script[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)) {
    const raw = m[1]!.trim();
    for (const candidate of [raw, decodeEntities(raw)]) {
      try {
        walk(JSON.parse(candidate));
        break;
      } catch {}
    }
  }
  return out;
}

function fromMarkup(html: string): TripDraft[] {
  const out: TripDraft[] = [];
  for (const n of jsonLdNodes(html)) {
    const types = typeOf(n);
    const isReservation = types.some((t) => t === "FlightReservation" || t === "TrainReservation");
    const status = text(n.reservationStatus) ?? "";
    if (!isReservation || /cancel/i.test(status)) continue;
    const trips = Array.isArray(n.reservationFor) ? n.reservationFor : [n.reservationFor];
    const ticket = (Array.isArray(n.reservedTicket) ? n.reservedTicket[0] : n.reservedTicket) as Node | undefined;
    const seatNode = (ticket?.ticketedSeat ?? undefined) as Node | undefined;
    const seat =
      text(n.airplaneSeat) ??
      ([text(seatNode?.seatSection) && `voiture ${text(seatNode?.seatSection)}`, text(seatNode?.seatNumber) && `place ${text(seatNode?.seatNumber)}`].filter(Boolean).join(", ") ||
        undefined);
    const reference = text(n.reservationNumber);
    for (const f of trips as Node[]) {
      if (!f || typeof f !== "object") continue;
      const flight = typeOf(f).includes("Flight") || types.includes("FlightReservation");
      const kind: TripKind = flight ? "flight" : "train";
      const airline = f.airline as Node | undefined;
      const rawNumber = flight
        ? (() => {
            const num = text(f.flightNumber);
            if (!num) return undefined;
            return /^[A-Z0-9]{2}\s?\d/i.test(num) && /[A-Z]/i.test(num.slice(0, 2)) ? num : `${text(airline?.iataCode) ?? ""}${num}`;
          })()
        : text(f.trainNumber);
      const number = rawNumber ? cleanTripNumber(kind, rawNumber) : undefined;
      const fromNode = (flight ? f.departureAirport : f.departureStation) as Node | undefined;
      const toNode = (flight ? f.arrivalAirport : f.arrivalStation) as Node | undefined;
      const departure = toInstant(text(f.departureTime));
      if (!number || !departure) continue;
      const arrival = toInstant(text(f.arrivalTime));
      const carrier = flight ? nameOf(airline) : (text(f.trainName) ?? nameOf(f.trainCompany) ?? nameOf(f.provider));
      out.push({
        kind,
        number,
        departure,
        ...(arrival ? { arrival } : {}),
        ...(carrier ? { carrier } : {}),
        ...(nameOf(fromNode) ? { from: nameOf(fromNode) } : {}),
        ...(text(fromNode?.iataCode) ? { fromCode: text(fromNode?.iataCode)!.toUpperCase() } : {}),
        ...(nameOf(toNode) ? { to: nameOf(toNode) } : {}),
        ...(text(toNode?.iataCode) ? { toCode: text(toNode?.iataCode)!.toUpperCase() } : {}),
        ...(text(f.departureTerminal) ? { terminal: text(f.departureTerminal) } : {}),
        ...(text(f.departureGate) ? { gate: text(f.departureGate) } : {}),
        ...(text(f.departurePlatform) ? { gate: text(f.departurePlatform) } : {}),
        ...(seat ? { seat } : {}),
        ...(reference ? { reference } : {}),
      });
    }
  }
  return out;
}

// Text

const TRAIN =
  /\b(TGV\s*INOUI|INOUI|OUIGO(?:\s+TRAIN\s+CLASSIQUE)?|TGV\s*LYRIA|LYRIA|TGV|INTERCIT[EÉ]S(?:\s+DE\s+NUIT)?|TER|EUROSTAR|THALYS|FRECCIAROSSA|TRENITALIA|ICE|AVE|RENFE|TRAIN)\b[\s·:\-–]*(?:(?:n[°ºo]\.?|no\.?|num[ée]ro|number|#)\s*)?(\d{3,6})\b/gi;
const FLIGHT_WORD = /\b(?:vol|flight|flug|volo|vuelo)\b(?:\s*(?:n[°ºo]\.?|no\.?|number|num[ée]ro))?\s*:?\s*([A-Za-z0-9]{2})\s?-?(\d{1,4})\b/gi;
/** IATA codes of the airlines most mails come from; their numbers are taken even without the word "flight". */
const AIRLINES =
  "AF|KL|U2|EC|TO|HV|FR|VY|LH|BA|IB|UX|SN|LX|OS|TP|AZ|EK|QR|TK|DL|UA|AA|AC|EI|SK|AY|W6|V7|EW|A3|LO|OK|AT|MS|EY|SV|SS|BF|TX|DY|D8|LS|LG|FI|4U|CX|SQ|JL|NH|QF|B6|TS|XK|ZI|BJ|WK|PC|AH|JU";
const FLIGHT_CODE = new RegExp(`\\b(${AIRLINES})\\s?(\\d{2,4})\\b`, "g");

const MONTHS: [RegExp, number][] = [
  [/^jan/, 1],
  [/^f[ée]v|^feb/, 2],
  [/^mar/, 3],
  [/^avr|^apr/, 4],
  [/^mai|^may/, 5],
  [/^juin|^jun/, 6],
  [/^juil|^jul/, 7],
  [/^ao[uû]|^aug/, 8],
  [/^sep/, 9],
  [/^oct/, 10],
  [/^nov/, 11],
  [/^d[ée]c|^dec/, 12],
];
const MONTH_WORD = "janv(?:ier)?|f[ée]vr(?:ier)?|mars|avr(?:il)?|mai|juin|juil(?:let)?|ao[uû]t|sept(?:embre)?|oct(?:obre)?|nov(?:embre)?|d[ée]c(?:embre)?|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const DATES: { re: RegExp; read: (m: RegExpExecArray) => [number | undefined, number, number] }[] = [
  { re: /\b(\d{4})-(\d{2})-(\d{2})\b/g, read: (m) => [Number(m[1]), Number(m[2]), Number(m[3])] },
  { re: /\b(\d{1,2})[/.](\d{1,2})[/.](\d{4}|\d{2})\b/g, read: (m) => [Number(m[3]!.length === 2 ? `20${m[3]}` : m[3]), Number(m[2]), Number(m[1])] },
  {
    re: new RegExp(`\\b(\\d{1,2})(?:er|st|nd|rd|th)?\\.?\\s+(${MONTH_WORD})\\.?(?:,?\\s+(\\d{4}))?`, "gi"),
    read: (m) => [m[3] ? Number(m[3]) : undefined, monthOf(m[2]!), Number(m[1])],
  },
  {
    re: new RegExp(`\\b(${MONTH_WORD})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b`, "gi"),
    read: (m) => [Number(m[3]), monthOf(m[1]!), Number(m[2])],
  },
];
const TIME = /\b([01]?\d|2[0-3])\s?[:hH]\s?([0-5]\d)\b/g;
/** A time right after these words is a duration or a connection, not a departure. */
const NOT_A_DEPARTURE = /(dur[ée]e|duration|trajet|journey|correspondance|connection|escale|stopover|enregistrement|check-?in|embarquement|boarding|porte|gate)\s*:?\s*$/i;
const IATA_PLACE = /([A-ZÀ-Ý][\wÀ-ÿ'’ .\-]{1,40}?)\s*\(([A-Z]{3})\)/g;
const IATA_ARROW = /\b([A-Z]{3})\s*(?:→|->|>|–|—|-)\s*([A-Z]{3})\b/;
const NOT_AIRPORTS = new Set(["EUR", "USD", "TTC", "PDF", "SNC", "CGV", "TVA", "VAT", "GMT", "UTC", "CET", "CEST"]);

function monthOf(word: string): number {
  const w = word.toLowerCase();
  return MONTHS.find(([re]) => re.test(w))?.[1] ?? 0;
}

interface Found<T> {
  at: number;
  end: number;
  value: T;
}

function datesIn(s: string, sent: number): Found<[number, number, number]>[] {
  const out: Found<[number, number, number]>[] = [];
  const sentDay = new Date(sent - 86_400_000);
  for (const { re, read } of DATES) {
    re.lastIndex = 0;
    for (let m = re.exec(s); m; m = re.exec(s)) {
      let [y, mo, d] = read(m);
      if (!mo || mo > 12 || d < 1 || d > 31) continue;
      if (y === undefined) {
        // No year: the first such day from the mail on (a booking is for later).
        y = sentDay.getUTCFullYear();
        if (Date.UTC(y, mo - 1, d) < Date.UTC(sentDay.getUTCFullYear(), sentDay.getUTCMonth(), sentDay.getUTCDate())) y++;
      }
      if (out.some((o) => o.at <= m!.index && m!.index < o.end)) continue;
      out.push({ at: m.index, end: m.index + m[0].length, value: [y, mo, d] });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

function timesIn(s: string): Found<[number, number]>[] {
  const out: Found<[number, number]>[] = [];
  TIME.lastIndex = 0;
  for (let m = TIME.exec(s); m; m = TIME.exec(s)) {
    if (NOT_A_DEPARTURE.test(s.slice(Math.max(0, m.index - 30), m.index))) continue;
    out.push({ at: m.index, end: m.index + m[0].length, value: [Number(m[1]), Number(m[2])] });
  }
  return out;
}

/** The words after a time on its line: "10:04 Paris Gare de Lyon" → "Paris Gare de Lyon". */
function placeAfter(s: string, end: number): string | undefined {
  const line = s.slice(end, end + 80).split("\n")[0]!;
  const m = /^\s*[-–·|:]?\s*([A-ZÀ-Ý][^\n\d|•·]{2,60})/.exec(line);
  const place = m?.[1]?.trim().replace(/[\s,;:-]+$/, "");
  if (!place || /^(dur[ée]e|arriv|d[ée]part|train|voiture|place|coach|seat|vol|flight)/i.test(place)) return undefined;
  return place;
}

interface NumberHit {
  kind: TripKind;
  number: string;
  carrier?: string;
  at: number;
}

const carrierName = (word: string) => {
  const w = word.replace(/\s+/g, " ").toUpperCase();
  if (w === "TRAIN") return undefined;
  if (w === "INOUI" || w === "TGV INOUI") return "TGV INOUI";
  if (w.startsWith("INTERCIT")) return w.replace("INTERCITES", "INTERCITÉS");
  return w;
};

function numbersIn(s: string): NumberHit[] {
  const hits: NumberHit[] = [];
  TRAIN.lastIndex = 0;
  for (let m = TRAIN.exec(s); m; m = TRAIN.exec(s)) {
    // Words that are also everyday words count only in capitals: "ice 2000" is no ICE.
    if (/^(ICE|AVE|TER)$/i.test(m[1]!) && m[1] !== m[1]!.toUpperCase()) continue;
    const number = cleanTripNumber("train", m[2]!);
    // "TRAIN 2" (a seat), a year after "TGV": only numbers of 3 to 6 digits that are not a year near a date.
    if (!number || /^20\d\d$/.test(m[2]!)) continue;
    hits.push({ kind: "train", number, carrier: carrierName(m[1]!), at: m.index });
  }
  for (const re of [FLIGHT_WORD, FLIGHT_CODE]) {
    re.lastIndex = 0;
    for (let m = re.exec(s); m; m = re.exec(s)) {
      if (!/^[A-Z0-9]{2}$/.test(m[1]!) || !/[A-Z]/.test(m[1]!)) continue;
      const number = cleanTripNumber("flight", `${m[1]}${m[2]}`);
      if (number) hits.push({ kind: "flight", number, at: m.index });
    }
  }
  return hits.sort((a, b) => a.at - b.at);
}

/** Before this, a date is too far from the number to be its own; after it, too. */
const BEFORE = 600;
const AFTER = 500;

function fromText(raw: string, sent: number): TripDraft[] {
  const s = raw.replace(/\u00a0|\u202f/g, " ").replace(/\r\n/g, "\n");
  const dates = datesIn(s, sent);
  const times = timesIn(s);
  const out: TripDraft[] = [];
  for (const hit of numbersIn(s)) {
    // Its date: the closest one before it, else the first one after it.
    const before = dates.filter((d) => d.at < hit.at && hit.at - d.at <= BEFORE).at(-1);
    const date = before ?? dates.find((d) => d.at > hit.at && d.at - hit.at <= AFTER);
    if (!date) continue;
    // Its times: from its date on, those nearest to it.
    const from = Math.min(date.at, hit.at);
    const near = times.filter((t) => t.at > from && t.at - hit.at <= AFTER && hit.at - t.at <= BEFORE).filter((t) => !dates.some((d) => d.at <= t.at && t.at < d.end));
    const [dep, arr] = near;
    if (!dep) continue;
    const [y, mo, d] = date.value;
    const depAt = zonedToUtc(y, mo, d, dep.value[0], dep.value[1], DEFAULT_TZ);
    let arrAt = arr ? zonedToUtc(y, mo, d, arr.value[0], arr.value[1], DEFAULT_TZ) : undefined;
    if (arrAt !== undefined && arrAt <= depAt) arrAt += 86_400_000;
    if (arrAt !== undefined && arrAt - depAt > 20 * 3_600_000) arrAt = undefined;
    const draft: TripDraft = {
      kind: hit.kind,
      number: hit.number,
      departure: new Date(depAt).toISOString(),
      ...(arrAt !== undefined ? { arrival: new Date(arrAt).toISOString() } : {}),
      ...(hit.carrier ? { carrier: hit.carrier } : {}),
    };
    if (hit.kind === "train") {
      const fromPlace = placeAfter(s, dep.end);
      const toPlace = arr && placeAfter(s, arr.end);
      if (fromPlace) draft.from = fromPlace;
      if (toPlace) draft.to = toPlace;
    } else {
      const window = s.slice(Math.max(0, hit.at - BEFORE), hit.at + AFTER);
      const places = [...window.matchAll(IATA_PLACE)].filter((m) => !NOT_AIRPORTS.has(m[2]!));
      if (places.length >= 2) {
        draft.from = places[0]![1]!.trim();
        draft.fromCode = places[0]![2]!;
        draft.to = places[1]![1]!.trim();
        draft.toCode = places[1]![2]!;
      } else {
        const arrow = IATA_ARROW.exec(window);
        if (arrow && !NOT_AIRPORTS.has(arrow[1]!) && !NOT_AIRPORTS.has(arrow[2]!)) {
          draft.fromCode = arrow[1]!;
          draft.toCode = arrow[2]!;
        }
      }
    }
    out.push(draft);
  }
  return out;
}
