import { createPrivateKey, sign, type KeyObject } from "node:crypto";
import { readFileSync } from "node:fs";
import http2 from "node:http2";
import type { Device } from "../store/store";
import { APP_NAME, appCategory, appLink, appNameFor } from "../compat/app-names";

/** Screen the app opens on tap; the app's `NotificationDestination` reads it back. */
export type PushDestination =
  | { kind: "conversation"; id: string; botId: string }
  | { kind: "bot"; id: string }
  /** `runId`: the run (task_runs) the alert is about, when there is one. */
  | { kind: "task"; id: string; botId: string; runId?: string }
  | { kind: "reminder"; id: string }
  | { kind: "booking"; id: string }
  /** `id`: the computer whose browser it is, the gateway's own without it. */
  | { kind: "browser"; id?: string }
  | { kind: "settings" }
  | { kind: "link"; url: string }
  | { kind: "home" };

/** What a held push counts as in the morning digest. */
export type DigestKind = "task" | "mail" | "approval" | "parcel" | "other";

export interface PushPayload {
  title: string;
  body: string;
  destination: PushDestination;
  botId?: string;
  conversationId?: string;
  taskId?: string;
  runId?: string;
  /** Same id as the app's local notification for this answer, so iOS shows it once. */
  messageId?: string;
  reminderId?: string;
  bookingId?: string;
  /** `nuo://` link read by app versions that predate `destination`. */
  url?: string;
  /** The alert history entry kept for this push. */
  alertId?: string;
  /** Notification category of the app; defaults to nuo.answer with a conversation, nuo.alert (no reply) without. */
  category?: string;
  /** Background work the user did not just ask for: held during the quiet hours, then summed up in one digest. Never reaches APNs. */
  defer?: DigestKind;
}

/** Remote update of a Live Activity; `contentState` must decode as the app's `ContentState`. */
export interface LiveActivityPush {
  event: "update" | "end";
  contentState: Record<string, unknown>;
  alert?: { title: string; body: string };
  dismissalDate?: number; // unix seconds
}

export interface LiveActivityTarget {
  pushToken: string;
  environment: "development" | "production";
  /** The push relay the app named when it registered the activity. */
  relay?: string;
}

export interface Pusher {
  send(device: Device, payload: PushPayload): Promise<void>;
  sendLiveActivity(target: LiveActivityTarget, payload: LiveActivityPush): Promise<boolean>;
  /** Silent push that wakes the app in the background with `data` (no alert); false when APNs refused it. */
  sendBackground(device: Device, data: Record<string, unknown>): Promise<boolean>;
  close(): void;
}

export interface ApnsConfig {
  keyPath: string;
  keyId: string;
  teamId: string;
  topic: string;
}

const HOSTS = { production: "https://api.push.apple.com", development: "https://api.sandbox.push.apple.com" } as const;
const JWT_TTL_MS = 50 * 60 * 1000;

export function apnsConfigFromEnv(env = process.env): ApnsConfig | undefined {
  const { APNS_KEY_PATH, APNS_KEY_ID, APNS_TEAM_ID, APNS_TOPIC } = env;
  if (!APNS_KEY_PATH || !APNS_KEY_ID || !APNS_TEAM_ID || !APNS_TOPIC) return undefined;
  return { keyPath: APNS_KEY_PATH, keyId: APNS_KEY_ID, teamId: APNS_TEAM_ID, topic: APNS_TOPIC };
}

export type ApnsEnvironment = "development" | "production";
export type PushType = "alert" | "background" | "liveactivity";

/** One push, without its topic: whoever holds the APNs key derives it from the app's bundle id and the type. */
export interface PushRequest {
  environment: ApnsEnvironment;
  token: string;
  type: PushType;
  priority: "5" | "10";
  body: Record<string, unknown>;
  collapseId?: string;
}

/** APNs' verdict; `invalid` means the token will never work again and should be forgotten. */
export interface PushResult {
  ok: boolean;
  invalid: boolean;
  status: number;
  reason: string;
}

/** Delivers a push: straight to APNs with the app's key, or through the push relay of the app's publisher. */
export interface PushTransport {
  deliver(r: PushRequest, label: string): Promise<PushResult>;
  close(): void;
}

/**
 * NUO_PUSH_RELAY_URL: empty, each app's own relay (the one it names with its token); a URL, that relay for every app;
 * `off`, no relay at all. Only read when the gateway has no APNs key.
 */
export function pushRelaySettingFromEnv(env = process.env): string | undefined {
  const raw = (env.NUO_PUSH_RELAY_URL ?? "").trim();
  return raw === "off" ? "off" : raw.replace(/\/+$/, "") || undefined;
}

/**
 * Pushes go straight to APNs with the gateway's own key; without one, through the relay of the app's publisher,
 * which the app names with its token (`relaySetting` overrides or turns that off).
 */
export function createPusher(config: ApnsConfig | undefined, onInvalidToken: (deviceId: string) => void, relaySetting?: string, fetchFn: typeof fetch = fetch): Pusher {
  const direct = config ? new ApnsTransport(config) : undefined;
  const relays = new Map<string, RelayTransport>();
  let logged = false;
  const pick = (relay?: string): PushTransport | undefined => {
    if (direct) return direct;
    const url = relaySetting === "off" ? undefined : (relaySetting ?? relay);
    if (!url) {
      if (!logged) console.log("[push] no APNs key (APNS_*) and no push relay for this app; push disabled");
      logged = true;
      return undefined;
    }
    let t = relays.get(url);
    if (!t) relays.set(url, (t = new RelayTransport(url, fetchFn)));
    return t;
  };
  return new TransportPusher(pick, onInvalidToken, () => direct?.close());
}

export class TransportPusher implements Pusher {
  constructor(
    private pick: (relay?: string) => PushTransport | undefined,
    private onInvalidToken: (deviceId: string) => void,
    private onClose: () => void = () => {},
  ) {}

  async send(device: Device, p: PushPayload): Promise<void> {
    const transport = this.pick(device.pushRelay);
    if (!device.apnsToken || !transport) return;
    const r = await transport.deliver(
      { environment: env(device.apnsEnv), token: device.apnsToken, type: "alert", priority: "10", body: apnsBodyFor(device, p), ...(p.messageId ? { collapseId: p.messageId.slice(0, 64) } : {}) },
      device.name,
    );
    if (r.invalid) this.onInvalidToken(device.id);
  }

  async sendBackground(device: Device, data: Record<string, unknown>): Promise<boolean> {
    const transport = this.pick(device.pushRelay);
    if (!device.apnsToken || !transport) return false;
    // APNs drops a background push sent with priority 10 or with an alert.
    const r = await transport.deliver(
      { environment: env(device.apnsEnv), token: device.apnsToken, type: "background", priority: "5", body: { aps: { "content-available": 1 }, ...data } },
      device.name,
    );
    if (r.invalid) this.onInvalidToken(device.id);
    return r.ok;
  }

  async sendLiveActivity(t: LiveActivityTarget, p: LiveActivityPush): Promise<boolean> {
    const transport = this.pick(t.relay);
    if (!transport) return false;
    const aps: Record<string, unknown> = {
      timestamp: Math.floor(Date.now() / 1000),
      event: p.event,
      "content-state": p.contentState,
    };
    if (p.alert) aps.alert = { ...p.alert, sound: "default" };
    if (p.dismissalDate !== undefined) aps["dismissal-date"] = p.dismissalDate;
    const priority = p.event === "end" || p.alert ? "10" : "5";
    const r = await transport.deliver({ environment: t.environment, token: t.pushToken, type: "liveactivity", priority, body: { aps } }, "live activity");
    return r.ok;
  }

  close() {
    this.onClose();
  }
}

function env(value: string | undefined): ApnsEnvironment {
  return value === "development" ? "development" : "production";
}

/** HTTP/2 to APNs, signed with the app's key (`APNS_*`). */
export class ApnsTransport implements PushTransport {
  private key: KeyObject;
  private jwt?: { token: string; at: number };
  private sessions = new Map<string, http2.ClientHttp2Session>();

  constructor(private config: ApnsConfig) {
    this.key = createPrivateKey(readFileSync(config.keyPath));
  }

  private token(): string {
    if (this.jwt && Date.now() - this.jwt.at < JWT_TTL_MS) return this.jwt.token;
    const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const input = `${b64({ alg: "ES256", kid: this.config.keyId })}.${b64({ iss: this.config.teamId, iat: Math.floor(Date.now() / 1000) })}`;
    const sig = sign("sha256", Buffer.from(input), { key: this.key, dsaEncoding: "ieee-p1363" }).toString("base64url");
    this.jwt = { token: `${input}.${sig}`, at: Date.now() };
    return this.jwt.token;
  }

  private session(host: string): http2.ClientHttp2Session {
    const existing = this.sessions.get(host);
    if (existing && !existing.closed && !existing.destroyed) return existing;
    const s = http2.connect(host);
    s.on("error", (e) => console.warn(`[push] connection error: ${e.message}`));
    s.on("close", () => this.sessions.delete(host));
    s.unref();
    this.sessions.set(host, s);
    return s;
  }

  deliver(r: PushRequest, label: string): Promise<PushResult> {
    const topic = r.type === "liveactivity" ? `${this.config.topic}.push-type.liveactivity` : this.config.topic;
    return new Promise((resolve) => {
      const req = this.session(HOSTS[r.environment]).request({
        ":method": "POST",
        ":path": `/3/device/${r.token}`,
        authorization: `bearer ${this.token()}`,
        "apns-topic": topic,
        "apns-push-type": r.type,
        "apns-priority": r.priority,
        "content-type": "application/json",
        ...(r.collapseId ? { "apns-collapse-id": r.collapseId } : {}),
      });
      let status = 0;
      let data = "";
      req.setEncoding("utf8");
      req.on("response", (h) => (status = Number(h[":status"])));
      req.on("data", (c) => (data += c));
      req.on("end", () => {
        if (status === 200) return resolve({ ok: true, invalid: false, status, reason: "" });
        const reason = safeReason(data);
        console.warn(`[push] ${label}: HTTP ${status} ${reason}`);
        resolve({ ok: false, invalid: isInvalidToken(status, reason), status, reason });
      });
      req.on("error", (e) => {
        console.warn(`[push] ${label}: ${e.message}`);
        resolve({ ok: false, invalid: false, status: 0, reason: e.message });
      });
      req.end(JSON.stringify(r.body));
    });
  }

  close() {
    for (const s of this.sessions.values()) s.close();
  }
}

export function isInvalidToken(status: number, reason: string): boolean {
  return status === 410 || reason === "BadDeviceToken" || reason === "Unregistered";
}

/** The push relay of the App Store apps' publisher: only it holds the key APNs accepts for their bundle id. */
export class RelayTransport implements PushTransport {
  constructor(
    private baseUrl: string,
    private fetchFn: typeof fetch = fetch,
  ) {}

  async deliver(r: PushRequest, label: string): Promise<PushResult> {
    try {
      const res = await this.fetchFn(`${this.baseUrl}/v1/push`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(r),
        signal: AbortSignal.timeout(15_000),
      });
      const out = (await res.json().catch(() => ({}))) as Partial<PushResult>;
      if (!res.ok || !out.ok) console.warn(`[push] ${label}: relay HTTP ${res.status} ${out.reason ?? ""}`);
      return { ok: res.ok && out.ok === true, invalid: res.ok && out.invalid === true, status: out.status ?? res.status, reason: out.reason ?? "" };
    } catch (e) {
      console.warn(`[push] ${label}: relay unreachable: ${(e as Error).message}`);
      return { ok: false, invalid: false, status: 0, reason: "relay unreachable" };
    }
  }

  close() {}
}

/** Only a notification about a conversation can be answered inline: the app's reply needs that conversation. */
function defaultCategory(p: PushPayload): string {
  return p.conversationId ? "nuo.answer" : "nuo.alert";
}

export function apnsBodyFor(device: Device, p: PushPayload): Record<string, unknown> {
  return apnsBody(p, appNameFor(device.appNaming));
}

/**
 * The flat ids stay next to `destination`: inline replies need them, and older app versions route on them. `appName`:
 * the name the device's app knows, for the category (it decides the notification's buttons) and the links.
 */
export function apnsBody(p: PushPayload, appName = APP_NAME): Record<string, unknown> {
  const destination = p.destination.kind === "link" ? { ...p.destination, url: appLink(p.destination.url, appName) } : p.destination;
  return {
    aps: { alert: { title: p.title, body: p.body }, sound: "default", category: appCategory(p.category ?? defaultCategory(p), appName), ...(p.botId ? { "thread-id": p.botId } : {}) },
    destination,
    ...(p.botId ? { botId: p.botId } : {}),
    ...(p.conversationId ? { conversationId: p.conversationId } : {}),
    ...(p.taskId ? { taskId: p.taskId } : {}),
    ...(p.runId ? { runId: p.runId } : {}),
    ...(p.reminderId ? { reminderId: p.reminderId } : {}),
    ...(p.bookingId ? { bookingId: p.bookingId } : {}),
    ...(p.url ? { url: appLink(p.url, appName) } : {}),
    ...(p.alertId ? { alertId: p.alertId } : {}),
  };
}

function safeReason(data: string): string {
  try {
    return JSON.parse(data).reason ?? "";
  } catch {
    return "";
  }
}
