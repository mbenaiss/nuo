import { RateLimiter } from "../hooks/public";
import type { PushRequest, PushResult, PushTransport } from "./apns";

export interface RelayLimits {
  windowMs: number;
  perToken: number;
  perIp: number;
  /** APNs refuses a payload over 4 KB; anything larger is not a push of the apps. */
  maxPayloadBytes: number;
}

export const DEFAULT_RELAY_LIMITS: RelayLimits = { windowMs: 60 * 60 * 1000, perToken: 600, perIp: 6000, maxPayloadBytes: 4096 };

export interface RelayOptions {
  /** NUO_PUSH_RELAY_HOSTS: hostnames that serve `POST /v1/push` and nothing else. */
  hosts?: Set<string>;
  limits?: Partial<RelayLimits>;
  now?: () => number;
}

export function relayHostsFromEnv(env: Record<string, string | undefined> = process.env): Set<string> {
  return new Set(
    (env.NUO_PUSH_RELAY_HOSTS ?? "")
      .split(",")
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean),
  );
}

const TOKEN = /^[0-9a-f]{64,200}$/;
const ENVIRONMENTS = new Set(["development", "production"]);
const TYPES = new Set(["alert", "background", "liveactivity"]);

/**
 * The push relay (NUO_PUSH_RELAY_HOSTS), run by the gateway that holds the App Store apps' APNs key: other gateways
 * send their pushes here because APNs only accepts them signed with that key. It forwards to APNs under its own
 * topic, whatever the caller asks, never logs a payload, and answers with APNs' verdict so the caller forgets dead
 * tokens. Knowing a device token is the only way to reach a device through it, and each token and address is
 * rate limited.
 */
export class PushRelaySite {
  readonly hosts: Set<string>;
  private limits: RelayLimits;
  private limiter: RateLimiter;

  constructor(
    private transport: PushTransport | undefined,
    o: RelayOptions = {},
  ) {
    this.hosts = transport ? (o.hosts ?? new Set()) : new Set();
    this.limits = { ...DEFAULT_RELAY_LIMITS, ...o.limits };
    this.limiter = new RateLimiter(this.limits.windowMs, o.now ?? Date.now);
  }

  async handle(req: Request, path: string, ip: string): Promise<Response> {
    if (!this.transport || req.method !== "POST" || path !== "/v1/push") return reply(404, { ok: false, reason: "not found" });
    if (!this.limiter.take(`ip:${ip}`, this.limits.perIp)) return reply(429, { ok: false, reason: "too many requests" });
    const raw = await req.text();
    if (raw.length > this.limits.maxPayloadBytes * 2) return reply(413, { ok: false, reason: "payload too large" });
    const push = parse(raw);
    if (!push) return reply(400, { ok: false, reason: "invalid push" });
    if (Buffer.byteLength(JSON.stringify(push.body)) > this.limits.maxPayloadBytes) return reply(413, { ok: false, reason: "payload too large" });
    if (!this.limiter.take(`token:${push.token}`, this.limits.perToken)) return reply(429, { ok: false, reason: "too many requests" });
    const result: PushResult = await this.transport.deliver(push, "relay");
    return reply(200, result);
  }
}

function parse(raw: string): PushRequest | undefined {
  let v: Record<string, unknown>;
  try {
    v = JSON.parse(raw);
  } catch {
    return undefined;
  }
  if (!v || typeof v !== "object") return undefined;
  const token = typeof v.token === "string" ? v.token.toLowerCase() : "";
  if (!TOKEN.test(token)) return undefined;
  if (typeof v.environment !== "string" || !ENVIRONMENTS.has(v.environment)) return undefined;
  if (typeof v.type !== "string" || !TYPES.has(v.type)) return undefined;
  if (v.priority !== "5" && v.priority !== "10") return undefined;
  // APNs drops a background push sent with priority 10.
  if (v.type === "background" && v.priority !== "5") return undefined;
  if (!v.body || typeof v.body !== "object" || Array.isArray(v.body)) return undefined;
  if (v.collapseId !== undefined && (typeof v.collapseId !== "string" || v.collapseId.length > 64)) return undefined;
  return {
    environment: v.environment as PushRequest["environment"],
    token,
    type: v.type as PushRequest["type"],
    priority: v.priority,
    body: v.body as Record<string, unknown>,
    ...(typeof v.collapseId === "string" && v.collapseId ? { collapseId: v.collapseId } : {}),
  };
}

function reply(status: number, body: Partial<PushResult>): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
}
