import { t } from "../i18n/language";
import type { Device, Store } from "../store/store";
import type { DigestKind, Pusher, PushDestination, PushPayload } from "./apns";

export interface QuietSettings {
  enabled: boolean;
  /** "HH:mm" in `timezone`; the hours may cross midnight (22:00 to 07:30). */
  start: string;
  end: string;
  /** IANA name. The apps send their own when the user changes the setting. */
  timezone: string;
}

export const DEFAULT_QUIET: QuietSettings = { enabled: false, start: "22:00", end: "07:30", timezone: "Europe/Paris" };

const SETTINGS_KEY = "quiet.hours";
const HELD_KEY = "quiet.held";
const HELD_MAX = 500;
const SECURITY_CATEGORY = "nuo.security";
/** Order of the digest line, and of importance when a destination has to be picked. */
const KINDS: DigestKind[] = ["approval", "mail", "task", "parcel", "other"];

interface Held {
  device: string;
  kind: DigestKind;
  destination: PushDestination;
}

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function minutesOf(hhmm: string): number | undefined {
  const m = TIME.exec(hhmm);
  return m ? Number(m[1]) * 60 + Number(m[2]) : undefined;
}

function validZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Throws a message fit for a 400 when a field is wrong; fields left out keep their current value. */
export function mergeQuiet(current: QuietSettings, patch: Record<string, unknown>): QuietSettings {
  const next = { ...current };
  if (patch.enabled !== undefined) {
    if (typeof patch.enabled !== "boolean") throw new Error("enabled must be a boolean");
    next.enabled = patch.enabled;
  }
  for (const k of ["start", "end"] as const) {
    if (patch[k] === undefined) continue;
    if (typeof patch[k] !== "string" || minutesOf(patch[k]) === undefined) throw new Error(`${k} must be a time as HH:mm`);
    next[k] = patch[k];
  }
  if (patch.timezone !== undefined) {
    if (typeof patch.timezone !== "string" || !validZone(patch.timezone)) throw new Error("timezone must be an IANA time zone name");
    next.timezone = patch.timezone;
  }
  if (next.start === next.end) throw new Error("start and end must differ");
  return next;
}

export function isQuietAt(s: QuietSettings, atMs: number): boolean {
  if (!s.enabled) return false;
  const start = minutesOf(s.start);
  const end = minutesOf(s.end);
  if (start === undefined || end === undefined || start === end) return false;
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: s.timezone, hourCycle: "h23", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(atMs));
  const at = Number(parts.find((p) => p.type === "hour")?.value) * 60 + Number(parts.find((p) => p.type === "minute")?.value);
  return start < end ? at >= start && at < end : at >= start || at < end;
}

/** One profile's quiet hours: the setting, and the pushes held until they end (both in the profile's database, so a restart keeps them). */
export class QuietHours {
  constructor(
    private store: Store,
    private inner: Pusher,
    private now: () => number = Date.now,
  ) {}

  settings(): QuietSettings {
    const raw = this.store.getMeta(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_QUIET };
    try {
      return { ...DEFAULT_QUIET, ...(JSON.parse(raw) as Partial<QuietSettings>) };
    } catch {
      return { ...DEFAULT_QUIET };
    }
  }

  update(patch: Record<string, unknown>): QuietSettings {
    const next = mergeQuiet(this.settings(), patch);
    this.store.setMeta(SETTINGS_KEY, JSON.stringify(next));
    void this.release();
    return next;
  }

  quietNow(): boolean {
    return isQuietAt(this.settings(), this.now());
  }

  heldCount(): number {
    return this.held().length;
  }

  private held(): Held[] {
    try {
      const v = JSON.parse(this.store.getMeta(HELD_KEY) ?? "[]");
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  }

  /** True when the push was kept for the digest instead of being sent. */
  hold(device: Device, p: PushPayload): boolean {
    if (!p.defer || p.category === SECURITY_CATEGORY || !this.quietNow()) return false;
    const held = [...this.held(), { device: device.id, kind: p.defer, destination: p.destination }];
    this.store.setMeta(HELD_KEY, JSON.stringify(held.slice(-HELD_MAX)));
    return true;
  }

  /** Sends one digest per device once the quiet hours are over (or switched off). */
  async release(): Promise<void> {
    const held = this.held();
    if (!held.length || this.quietNow()) return;
    this.store.setMeta(HELD_KEY, "[]");
    const lang = this.store.uiLanguage();
    const devices = this.store.devices();
    await Promise.all(
      [...new Set(held.map((h) => h.device))].map((id) => {
        const device = devices.find((d) => d.id === id);
        return device ? this.inner.send(device, digest(held.filter((h) => h.device === id), lang)).catch(() => {}) : undefined;
      }),
    );
  }
}

export function digest(items: Held[], lang: Parameters<typeof t>[2]): PushPayload {
  const counts = KINDS.map((kind) => ({ kind, n: items.filter((i) => i.kind === kind).length })).filter((c) => c.n > 0);
  const body = counts.map((c) => t(`quiet.${c.kind}.${c.n === 1 ? "one" : "other"}` as const, { n: c.n }, lang)).join(", ");
  // One item, or an approval someone waits on, opens where it is; otherwise the home screen.
  const pick = items.length === 1 ? items[0] : items.find((i) => i.kind === "approval");
  return { title: t("quiet.title", {}, lang), body, destination: pick?.destination ?? { kind: "home" } };
}

/** Holds the deferrable pushes of `QuietHours`; everything else, and the payload it lets through, goes to `inner` as it is. */
export function quietPusher(inner: Pusher, quiet: QuietHours): Pusher {
  return {
    send(device, payload) {
      const { defer: _defer, ...rest } = payload;
      if (quiet.hold(device, payload)) return Promise.resolve();
      return inner.send(device, rest);
    },
    sendLiveActivity: (target, payload) => inner.sendLiveActivity(target, payload),
    sendBackground: (device, data) => inner.sendBackground(device, data),
    close: () => inner.close(),
  };
}
