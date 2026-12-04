import { randomUUID } from "node:crypto";
import { isValidTimeZone, zonedToUtc } from "../scheduler/cron";

/** What the bot asked cannot be made into a card; the message tells it what to change. */
export class PassInputError extends Error {}

/** The Pass Type ID certificate's own names: Wallet refuses a card that carries others. */
export interface PassIdentity {
  passTypeIdentifier: string;
  teamIdentifier: string;
}

export interface PassDraft {
  title: string;
  serialNumber: string;
  json: Record<string, unknown>;
}

const DEFAULT_TIMEZONE = "Europe/Paris";
const DEFAULT_BACKGROUND = "#1C1C1E";
const KINDS: Record<string, string> = { generic: "generic", store_card: "storeCard", event: "eventTicket", coupon: "coupon" };
const CODES: Record<string, string> = { qr: "PKBarcodeFormatQR", aztec: "PKBarcodeFormatAztec", pdf417: "PKBarcodeFormatPDF417", code128: "PKBarcodeFormatCode128" };
/** Wallet silently drops the fields past these. */
const PLACES: Record<string, { key: string; max: number; length: number }> = {
  header: { key: "headerFields", max: 3, length: 60 },
  primary: { key: "primaryFields", max: 1, length: 120 },
  secondary: { key: "secondaryFields", max: 4, length: 120 },
  auxiliary: { key: "auxiliaryFields", max: 4, length: 120 },
  back: { key: "backFields", max: 20, length: 2000 },
};
const MAX_CODE = 1000;

const text = (v: unknown): string => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");

function bounded(v: unknown, name: string, max: number): string {
  const s = text(v);
  if (s.length > max) throw new PassInputError(`${name} is too long: ${max} characters at most`);
  return s;
}

function oneOf<T>(v: unknown, name: string, choices: Record<string, T>, fallback: string): T {
  const key = text(v) || fallback;
  if (!Object.hasOwn(choices, key)) throw new PassInputError(`${name} must be one of ${Object.keys(choices).join(", ")}`);
  return choices[key]!;
}

function rgb(v: unknown): [number, number, number] {
  const hex = (text(v) || DEFAULT_BACKGROUND).replace(/^#/, "");
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex;
  if (!/^[0-9a-f]{6}$/i.test(full)) throw new PassInputError('background_color must be a hexadecimal color such as "#0A5C36"');
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number];
}

/** WCAG relative luminance, so the text stays readable on any color the bot picks. */
function luminance(color: [number, number, number]): number {
  const [r, g, b] = color.map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function instant(v: unknown, name: string, timezone: string): string | undefined {
  const s = text(v);
  if (!s) return undefined;
  const local = s.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::\d{2})?$/);
  const at = local ? zonedToUtc(+local[1]!, +local[2]!, +local[3]!, +local[4]!, +local[5]!, timezone) : /T.*(?:Z|[+-]\d{2}:?\d{2})$/.test(s) ? Date.parse(s) : NaN;
  if (!Number.isFinite(at)) throw new PassInputError(`invalid ${name} "${s}": use YYYY-MM-DDTHH:MM, e.g. 2026-12-18T20:30`);
  return new Date(at).toISOString().replace(/\.\d{3}Z$/, "Z");
}

function fieldsOf(v: unknown): Record<string, unknown[]> {
  if (v === undefined || v === null) return {};
  if (!Array.isArray(v)) throw new PassInputError("fields must be an array of {label, value, place}");
  const out: Record<string, unknown[]> = {};
  for (const [i, raw] of v.entries()) {
    const f = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const place = text(f.place) || "secondary";
    const spec = oneOf(place, `fields[${i}].place`, PLACES, "secondary");
    const value = bounded(f.value, `fields[${i}].value`, spec.length);
    if (!value) throw new PassInputError(`fields[${i}] has no value`);
    const list = (out[spec.key] ??= []);
    if (list.length >= spec.max) throw new PassInputError(`${spec.max} "${place}" field${spec.max > 1 ? "s" : ""} at most: put the others elsewhere, "back" for the details`);
    list.push({ key: `${place}${list.length + 1}`, label: bounded(f.label, `fields[${i}].label`, 60), value });
  }
  return out;
}

function codeOf(v: unknown): Record<string, unknown> | undefined {
  if (v === undefined || v === null) return undefined;
  if (typeof v !== "object" || Array.isArray(v)) throw new PassInputError("code must be an object {format, value, text}");
  const c = v as Record<string, unknown>;
  // Not trimmed: a code is scanned as it is.
  const message = typeof c.value === "number" ? String(c.value) : typeof c.value === "string" ? c.value : "";
  if (!message.trim()) throw new PassInputError("code.value is required");
  if (message.length > MAX_CODE) throw new PassInputError(`code.value is too long: ${MAX_CODE} characters at most`);
  const format = oneOf(c.format, "code.format", CODES, "qr");
  if (format === CODES.code128 && !/^[\x20-\x7e]+$/.test(message)) throw new PassInputError("a code128 only holds plain ASCII characters: use qr");
  const altText = bounded(c.text, "code.text", 60);
  return { format, message, messageEncoding: /^[\x00-\xff]*$/.test(message) ? "iso-8859-1" : "utf-8", ...(altText ? { altText } : {}) };
}

/** The card's `pass.json`, from the arguments of `wallet_pass_create`. */
export function draftPass(a: Record<string, unknown>, identity: PassIdentity): PassDraft {
  const title = bounded(a.title, "title", 40);
  if (!title) throw new PassInputError("title is required");
  const id = text(a.id);
  if (id && !/^[A-Za-z0-9-]{1,64}$/.test(id)) throw new PassInputError("id must be the id wallet_pass_create returned");
  const timezone = text(a.timezone) || DEFAULT_TIMEZONE;
  if (!isValidTimeZone(timezone)) throw new PassInputError(`unknown time zone "${timezone}"`);
  const fields = fieldsOf(a.fields);
  const code = codeOf(a.code);
  if (!code && !Object.keys(fields).length) throw new PassInputError("the card would be empty: give fields, a code, or both");
  const background = rgb(a.background_color);
  const ink = luminance(background) > 0.179 ? "rgb(0, 0, 0)" : "rgb(255, 255, 255)";
  const date = instant(a.date, "date", timezone);
  const expires = instant(a.expires, "expires", timezone);
  const serialNumber = id || randomUUID();
  return {
    title,
    serialNumber,
    json: {
      formatVersion: 1,
      ...identity,
      serialNumber,
      organizationName: title,
      description: bounded(a.description, "description", 120) || title,
      logoText: title,
      backgroundColor: `rgb(${background.join(", ")})`,
      foregroundColor: ink,
      labelColor: ink,
      ...(code ? { barcodes: [code] } : {}),
      ...(date ? { relevantDates: [{ date }] } : {}),
      ...(expires ? { expirationDate: expires } : {}),
      [oneOf(a.kind, "kind", KINDS, "generic")]: fields,
    },
  };
}
