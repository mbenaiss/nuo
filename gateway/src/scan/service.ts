import type { Database } from "bun:sqlite";
import { PaperworkInputError, PaperworkTools } from "../paperwork/service";
import { PAPERWORK_TOOL_NAMES } from "../paperwork/tools";
import type { UiLanguage } from "../i18n/language";
import type { Pusher } from "../push/apns";
import type { Device } from "../store/store";
import { cosmeticCard, type CosmeticProduct } from "./cards";
import { guessParcel } from "./codes";
import { parcelCard, Parcels, type Parcel, type ParcelOptions } from "./parcels";
import { ProductLookup, type Fetch, type ProductSources } from "./products";
import { Scanner } from "./scan";
import { FINAL_STATUSES, type Tracker } from "./tracking";
import type { TripSources } from "../travel/status";
import { formatDayTime, formatTime, leavesAt, routeOf, tripCard, Trips, type Trip, type TripMailSource, type TripOptions } from "../travel/trips";
import type { TripKind } from "../travel/types";

export interface ScanOptions {
  tracker: Tracker & { configured?: boolean };
  fetcher?: Fetch;
  parcels?: ParcelOptions;
  products?: ProductSources;
  /** The profile's language, for the parcels' labels and notifications. */
  language?: () => UiLanguage;
  /** For the paperwork's reminders. */
  clock?: () => number;
  /** Flights and trains: the status sources (NUO_AERODATABOX_KEY, NUO_SNCF_API_KEY) and the mails to read. */
  trips?: { sources?: TripSources; options?: TripOptions; mail?: TripMailSource; /** Read the Gmail accounts' booking mails (NUO_TRIPS_MAIL_SCAN=0 turns it off). */ mailScan?: boolean };
}

export interface ScanServices {
  scanner: Scanner;
  parcels: Parcels;
  trips: Trips;
  products: ProductLookup;
  paperwork: PaperworkTools;
  tools: ScanTools;
  start(): void;
  stop(): void;
}

export function createScanServices(db: Database, pusher: Pusher, devices: () => Device[], o: ScanOptions): ScanServices {
  const products = new ProductLookup(o.fetcher, o.products);
  const parcels = new Parcels(db, o.tracker, pusher, devices, { ...o.parcels, ...(o.language ? { language: o.language } : {}) });
  const paperwork = new PaperworkTools(db, o.clock);
  const trips = new Trips(db, o.trips?.sources ?? {}, pusher, devices, { ...o.trips?.options, ...(o.language ? { language: o.language } : {}) }, o.trips?.mail);
  return {
    scanner: new Scanner(products, parcels),
    parcels,
    trips,
    products,
    paperwork,
    tools: new ScanTools(products, parcels, trips, paperwork),
    start: () => {
      parcels.start();
      trips.start();
    },
    stop: () => {
      parcels.stop();
      trips.stop();
    },
  };
}

const fmtDate = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
const fmtDay = (day: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(`${day}T00:00:00Z`));

function describeParcel(p: Parcel): string {
  return [
    `- ${p.label ? `${p.label} · ` : ""}${p.number}${p.carrierName ? ` (${p.carrierName})` : ""}: ${p.statusLabel}`,
    p.lastEvent ? `  last event: ${p.lastEvent.label}${p.lastEvent.at ? `, ${fmtDate(p.lastEvent.at)}` : ""}` : "",
    p.estimatedDelivery && !FINAL_STATUSES.has(p.status) ? `  expected delivery: ${fmtDay(p.estimatedDelivery)}` : "",
    p.error ? `  last check failed: ${p.error}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * `/colis 6A 123 456 789 01 Chaussures` gives the first word as the number and the rest as the label: the
 * following words with digits and no lowercase letter are glued back onto the number, until it reads as a
 * carrier's own format.
 */
export function splitNumber(number: string, label: string | undefined): { number: string; label?: string } {
  const words = (label ?? "").split(/\s+/).filter(Boolean);
  let n = number.trim();
  while (words.length && /\d/.test(words[0]!) && !/[a-z]/.test(words[0]!) && !guessParcel(n)?.distinctive) n += ` ${words.shift()}`;
  const rest = words.join(" ");
  return { number: n, ...(rest ? { label: rest } : {}) };
}

function describeTrip(p: Trip): string {
  const tz = p.timeZone;
  const late = p.departureEstimated && p.departureEstimated !== p.departure;
  return [
    `- ${p.label ? `${p.label} · ` : ""}${p.title}${routeOf(p) ? ` ${routeOf(p)}` : ""}: ${p.statusLabel}${p.delayMin ? ` (+${p.delayMin} min)` : ""}`,
    `  departure: ${formatDayTime(p.departure, tz, "en")}${late ? `, expected ${formatTime(leavesAt(p), tz, "en")}` : ""} (${tz})`,
    [p.terminal ? `terminal ${p.terminal}` : "", p.gate ? `${p.kind === "flight" ? "gate" : "platform"} ${p.gate}` : "", p.seat ? `seat ${p.seat}` : "", p.reference ? `booking ${p.reference}` : ""]
      .filter(Boolean)
      .join(", ")
      .replace(/^(.)/, "  $1"),
    p.lastInfo ? `  last information: ${p.lastInfo}` : "",
    p.error ? `  last check failed: ${p.error}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

const optString = (a: Record<string, unknown>, k: string) => (typeof a[k] === "string" && (a[k] as string).trim() ? (a[k] as string).trim() : undefined);

export class ToolInputError extends Error {}

/** The `nuo` MCP tools of src/scan/tools.ts; each answer is text the agent relays, cards included. */
export class ScanTools {
  constructor(
    private products: ProductLookup,
    private parcels: Parcels,
    private trips?: Trips,
    private paperwork?: PaperworkTools,
  ) {}

  private tripNotes(p: Trip): string {
    const sourceKey: Record<TripKind, string> = { flight: "NUO_AERODATABOX_KEY", train: "NUO_SNCF_API_KEY" };
    return [
      !this.trips?.configured(p.kind)
        ? `No ${p.kind} status source is set on the gateway (${sourceKey[p.kind]}): the trip is in the agenda with its scheduled times and the « Leave now » alert, without live status.`
        : "The gateway asks its status from 48 h before the departure on, and notifies a delay, a gate or platform, a cancellation.",
      p.error ? `The status source did not answer: ${p.error}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  }

  async call(name: string, a: Record<string, unknown>): Promise<string> {
    if (PAPERWORK_TOOL_NAMES.has(name)) {
      if (!this.paperwork) throw new ToolInputError("paperwork is not available");
      try {
        return this.paperwork.call(name, a);
      } catch (e) {
        throw e instanceof PaperworkInputError ? new ToolInputError(e.message) : e;
      }
    }
    switch (name) {
      case "parcel_track": {
        if (typeof a.number !== "string" || !a.number.trim()) throw new ToolInputError("number is required");
        const p = await this.parcels.add(splitNumber(a.number, typeof a.label === "string" ? a.label : undefined));
        const notes = [
          !this.parcels.trackingConfigured
            ? "No tracking key is set on the gateway (NUO_LAPOSTE_OKAPI_KEY, NUO_SHIP24_API_KEY, NUO_SEVENTEENTRACK_API_KEY): the parcel is saved with the carrier's link, without an automatic status."
            : "",
          p.error ? `The carrier did not answer: ${p.error}` : "",
          "The gateway checks the parcel again every 2 hours and notifies each change of status.",
        ].filter(Boolean);
        return `${parcelCard(p)}\n${notes.join("\n")}`;
      }
      case "parcel_list": {
        const all = this.parcels.list({ includeDone: a.all === true });
        if (!all.length) return a.all === true ? "No tracked parcel." : "No parcel on its way. (all=true to see the delivered parcels.)";
        return `${all.length} parcel(s):\n${all.map(describeParcel).join("\n")}`;
      }
      case "trip_track": {
        if (!this.trips) throw new ToolInputError("trips are not available");
        const kind = a.kind === "flight" || a.kind === "train" ? a.kind : undefined;
        if (!kind) throw new ToolInputError("kind must be flight or train");
        const number = optString(a, "number");
        const departure = optString(a, "departure");
        if (!number || !departure) throw new ToolInputError("number and departure are required");
        const { trip } = await this.trips.add({
          kind,
          number,
          departure,
          arrival: optString(a, "arrival"),
          timeZone: optString(a, "time_zone"),
          from: optString(a, "from"),
          fromCode: optString(a, "from_code"),
          to: optString(a, "to"),
          toCode: optString(a, "to_code"),
          carrier: optString(a, "carrier"),
          terminal: optString(a, "terminal"),
          seat: optString(a, "seat"),
          reference: optString(a, "reference"),
          label: optString(a, "label"),
          source: "bot",
        });
        return `${tripCard(trip)}\n${this.tripNotes(trip)}`;
      }
      case "trip_list": {
        if (!this.trips) throw new ToolInputError("trips are not available");
        const all = this.trips.list({ includeDone: a.all === true });
        if (!all.length) return a.all === true ? "No trip followed." : "No flight or train to come. (all=true to see the past ones.)";
        return `${all.length} trip(s):\n${all.map(describeTrip).join("\n")}`;
      }
      case "trip_mail_scan": {
        if (!this.trips) throw new ToolInputError("trips are not available");
        if (!this.trips.mailScan) return "No Google account with Gmail is connected (Nuo app: Settings › Google Accounts), or the scan is turned off (NUO_TRIPS_MAIL_SCAN=0).";
        const found = await this.trips.scanMail();
        if (!found.length) return "No new flight or train in the recent booking mails. Trips already followed:\n" + (this.trips.list().map(describeTrip).join("\n") || "none");
        return `${found.length} new trip(s) followed:\n${found.map((p) => tripCard(p)).join("\n")}`;
      }
      case "product_lookup": {
        const code = typeof a.barcode === "string" ? a.barcode.replace(/\D/g, "") : "";
        if (code.length < 8) throw new ToolInputError("barcode is required (8 to 14 digits)");
        const product = a.kind === "food" ? await this.products.food(code) : a.kind === "cosmetic" ? await this.products.cosmeticAnywhere(code) : await this.products.any(code);
        if (!product) return `Code ${code} is in neither Open Food Facts nor Open Beauty Facts. Ask the user what the product is, or for a photo of the label.`;
        if (product.kind === "food") {
          return `::product ${JSON.stringify({ barcode: code })}\nFood: ${product.name}${product.brand ? ` (${product.brand})` : ""}.`;
        }
        return `${cosmeticCard(product)}\n${cosmeticSummary(product)}`;
      }
      default:
        throw new ToolInputError(`unknown tool ${name}`);
    }
  }
}

export function cosmeticSummary(p: CosmeticProduct): string {
  const a = p.analysis;
  if (a.score === undefined) return `Cosmetic: ${p.name}. No ingredients in Open Beauty Facts: no score possible.`;
  const flagged = a.ingredients.filter((i) => i.risk !== "none");
  const lines = flagged.map((i) => `- ${i.name}: ${i.risk} risk (${i.reason})`);
  return [`Cosmetic: ${p.name}${p.brand ? ` (${p.brand})` : ""}, score ${a.score}/100.`, ...(lines.length ? ["Risky ingredients:", ...lines] : ["No risky ingredient found."])].join("\n");
}
