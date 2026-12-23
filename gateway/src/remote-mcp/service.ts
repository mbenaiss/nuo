import { hkdfSync, randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import {
  discoverOAuthServerInfo,
  exchangeAuthorization,
  registerClient,
  startAuthorization,
} from "@modelcontextprotocol/sdk/client/auth.js";
import type { AuthorizationServerMetadata, OAuthClientInformationMixed } from "@modelcontextprotocol/sdk/shared/auth.js";
import { open, seal } from "../auth/keys";
import type { AuthEventType } from "../auth/service";
import type { ToolServerDef } from "../bots/catalog";
import { HttpError } from "../bots/service";
import { wrapExternal } from "../hooks/service";
import { t } from "../i18n/language";
import { eventData } from "./sse";
import { endpointOf, REMOTE_SERVICES, remoteServiceById, type RemoteServiceDef } from "./catalog";

/** Served on every host, the public booking one included: the user's browser comes back there, outside Cloudflare Access. */
export const REMOTE_CALLBACK_PATH = "/oauth/mcp/callback";
/** The app's sign-in sheet waits for this link, then hands its parameters to the gateway itself (`complete`). */
export const REMOTE_RETURN_URL = "nuo://connector/connected";
export const REMOTE_BRIDGE = fileURLToPath(new URL("../../scripts/mcp-http.ts", import.meta.url));

const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING = 20;
const TOOLS_TTL_MS = 10 * 60 * 1000;
const SIGN_IN_TIMEOUT_MS = 20_000;
/** A heavy report runs for up to a minute on the service's side. */
const CALL_TIMEOUT_MS = 120_000;
/** A service that says nothing of its token's life: asked again when it refuses it. */
const DEFAULT_LIFETIME_S = 30 * 24 * 3600;

export type SignInState = "signed_out" | "signed_in" | "expired";

export interface SignInView {
  state: SignInState;
  /** False when nobody can sign in yet: no address, no return address or no key to seal the token with. */
  available: boolean;
  /** What the sign-in opens, when the token says: Vigie's project. */
  scope?: string;
  expiresAt?: string;
}

interface Connection {
  /** The endpoint the token was given for: it is never sent to another one. */
  url: string;
  token: string;
  expiresAt: number;
  scope?: string;
  /** Refused by the service before its time (revoked there), or past its time: the user was told once. */
  ended?: boolean;
}

interface Pending {
  service: string;
  deviceId: string;
  url: string;
  server: string;
  metadata: AuthorizationServerMetadata;
  client: OAuthClientInformationMixed;
  resource: URL;
  redirectUri: string;
  verifier: string;
  expiresAt: number;
}

interface RpcMessage {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

interface RemoteTool {
  name: string;
  annotations?: { readOnlyHint?: boolean };
}

export interface RemoteServicesOptions {
  /** The live environment, which the apps change (src/connectors/service.ts). */
  env: Record<string, string | undefined>;
  meta: { get(key: string): string | undefined; set(key: string, value: string): void };
  /** NUO_AUTH_KEY; without it no token can be stored. */
  authKey?: Buffer;
  audit?: (type: AuthEventType, ok: boolean, info: { deviceId?: string; deviceName?: string; detail?: string }) => void;
  /** Called once when a sign-in ends, so the user hears about it before a scheduled task fails. */
  ended?: (service: RemoteServiceDef) => void;
  /** How the profile's agents start the bridge (scripts/mcp-http.ts); by default as the gateway runs. */
  bridge?: { command: string; args: string[] };
  fetch?: typeof fetch;
  now?: () => number;
}

/** The return address: this gateway's public host, the one Google already comes back to. */
export function remoteRedirectUri(env: Record<string, string | undefined>): string | undefined {
  for (const base of [env.NUO_BOOKING_BASE_URL, env.GOOGLE_OAUTH_REDIRECT_URI]) {
    if (!base?.trim()) continue;
    try {
      return new URL(base.trim()).origin + REMOTE_CALLBACK_PATH;
    } catch {
      // the next one
    }
  }
  return undefined;
}

export function remoteConnectCard(id: string): string {
  return `Answer with one short sentence, then the card \`::connect ${JSON.stringify({ service: id })}\` alone on its line: the user signs in there with one tap, then the conversation goes on. Do not look for another way in.`;
}

const sameOrigin = (a: string | URL, b: string | URL) => new URL(a).origin === new URL(b).origin;
const rpcResult = (id: unknown, result: unknown) => ({ jsonrpc: "2.0", id: id ?? null, result });
const rpcError = (id: unknown, code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });
const toolText = (text: string, isError = false) => ({ content: [{ type: "text", text }], ...(isError ? { isError: true } : {}) });

class SignInEnded extends Error {}

/**
 * One profile's sign-ins to the services of catalog.ts, and the way its agents reach them: the agent's bridge talks to
 * the gateway, which adds the token and lets only the read-only tools through. The agent never sees the token.
 */
export class RemoteServices {
  /** Set at start: where the agents' bridge finds the gateway, and the profile's local token. */
  endpoint?: { url: string; token: string };
  private key?: Buffer;
  private pending = new Map<string, Pending>();
  private readTools = new Map<string, { token: string; names: Set<string>; at: number }>();
  private readonly now: () => number;
  private readonly http: typeof fetch;

  constructor(private o: RemoteServicesOptions) {
    // A key of its own, as for Google's tokens: one leaked row never opens with another's key.
    if (o.authKey) this.key = Buffer.from(hkdfSync("sha256", o.authKey, Buffer.alloc(0), "nuo:remote-mcp-token:v1", 32));
    this.now = o.now ?? Date.now;
    this.http = o.fetch ?? fetch;
  }

  get redirectUri(): string | undefined {
    return remoteRedirectUri(this.o.env);
  }

  private def(id: string): RemoteServiceDef {
    const def = remoteServiceById(id);
    if (!def) throw new HttpError(404, t("connectors.unknown"));
    return def;
  }

  // ---------- the stored sign-in ----------

  private metaKey(id: string) {
    return `remote_mcp:${id}`;
  }

  private load(def: RemoteServiceDef): Connection | undefined {
    const raw = this.o.meta.get(this.metaKey(def.id));
    if (!raw || !this.key) return undefined;
    try {
      const c = JSON.parse(open(this.key, raw).toString("utf8")) as Connection & { service: string };
      // Another address since: that service never sees this token.
      return c.service === def.id && c.url === endpointOf(def, this.o.env) ? c : undefined;
    } catch {
      return undefined;
    }
  }

  private store(def: RemoteServiceDef, c: Connection | undefined) {
    this.readTools.delete(def.id);
    this.o.meta.set(this.metaKey(def.id), c ? seal(this.key!, Buffer.from(JSON.stringify({ service: def.id, ...c }))) : "");
  }

  private live(def: RemoteServiceDef): Connection | undefined {
    const c = this.load(def);
    if (!c || c.ended) return undefined;
    if (c.expiresAt > this.now()) return c;
    this.end(def, c, "expired");
    return undefined;
  }

  private end(def: RemoteServiceDef, c: Connection, why: string) {
    this.store(def, { ...c, ended: true });
    this.o.audit?.("service_error", false, { detail: `${def.id}: ${why}` });
    this.o.ended?.(def);
  }

  view(id: string): SignInView | undefined {
    const def = remoteServiceById(id);
    if (!def) return undefined;
    const c = this.load(def);
    return {
      state: !c ? "signed_out" : c.ended || c.expiresAt <= this.now() ? "expired" : "signed_in",
      available: !!this.key && !!this.redirectUri && !!endpointOf(def, this.o.env),
      ...(c?.scope ? { scope: c.scope } : {}),
      ...(c ? { expiresAt: new Date(c.expiresAt).toISOString() } : {}),
    };
  }

  // ---------- signing in ----------

  private signInFetch = (url: string | URL, init?: RequestInit) => this.http(url, { signal: AbortSignal.timeout(SIGN_IN_TIMEOUT_MS), ...init });

  /** Registers Nuo with the service and returns the page where the user signs in. */
  async begin(id: string, deviceId: string): Promise<{ url: string; expiresAt: string }> {
    const def = this.def(id);
    const url = endpointOf(def, this.o.env);
    if (!url) throw new HttpError(409, t("connectors.signIn.noAddress", { service: def.name }));
    if (!this.key) throw new HttpError(503, "NUO_AUTH_KEY is missing on the gateway: the sign-in cannot be stored");
    const redirectUri = this.redirectUri;
    if (!redirectUri) throw new HttpError(409, t("connectors.signIn.noReturn"));
    for (const [k, p] of this.pending) if (p.expiresAt <= this.now()) this.pending.delete(k);
    if (this.pending.size >= MAX_PENDING) throw new HttpError(429, "too many sign-ins in progress, try again in a few minutes");
    try {
      const info = await discoverOAuthServerInfo(url, { fetchFn: this.signInFetch });
      const metadata = info.authorizationServerMetadata;
      if (!metadata) throw new Error("no OAuth metadata");
      const server = String(info.authorizationServerUrl);
      const resource = new URL(info.resourceMetadata?.resource ?? url);
      // The service signs its own users in: nothing it answers sends the user, or the code, to another site.
      const elsewhere = [server, metadata.authorization_endpoint, metadata.token_endpoint, metadata.registration_endpoint ?? url, resource].find((x) => !sameOrigin(x, url));
      if (elsewhere) throw new Error(`the sign-in leads to another site (${new URL(elsewhere).host})`);
      const client = await registerClient(server, {
        metadata,
        clientMetadata: { client_name: "Nuo", redirect_uris: [redirectUri], grant_types: ["authorization_code"], response_types: ["code"], token_endpoint_auth_method: "none" },
        fetchFn: this.signInFetch,
      });
      const state = randomBytes(32).toString("base64url");
      const { authorizationUrl, codeVerifier } = await startAuthorization(server, {
        metadata,
        clientInformation: client,
        redirectUrl: redirectUri,
        scope: info.resourceMetadata?.scopes_supported?.join(" "),
        state,
        resource,
      });
      const expiresAt = this.now() + STATE_TTL_MS;
      this.pending.set(state, { service: def.id, deviceId, url, server, metadata, client, resource, redirectUri, verifier: codeVerifier, expiresAt });
      return { url: authorizationUrl.toString(), expiresAt: new Date(expiresAt).toISOString() };
    } catch (e) {
      const message = (e as Error)?.message ?? String(e);
      console.warn(`[remote-mcp] ${def.id}: sign-in not started: ${message.slice(0, 300)}`);
      const refused = (e as { errorCode?: string }).errorCode ?? "";
      if (refused === "invalid_redirect_uri" || /invalid_redirect_uri|redirect URI/i.test(message)) throw new HttpError(409, t("connectors.signIn.returnRefused", { service: def.name, uri: redirectUri }));
      throw new HttpError(502, t("connectors.signIn.unreachable", { service: def.name }));
    }
  }

  /**
   * The app hands back what its sign-in sheet received. Only the device that started it can: a link opened by someone
   * else ends in their own browser, without this device's session.
   */
  async complete(id: string, by: { deviceId: string; deviceName: string }, back: Record<string, unknown>): Promise<SignInView> {
    const def = this.def(id);
    const text = (k: string) => (typeof back[k] === "string" ? (back[k] as string) : undefined);
    const state = text("state") ?? "";
    const p = this.pending.get(state);
    const refuse = (status: number, detail: string, message: string): never => {
      this.o.audit?.("service_connect", false, { ...by, detail: `${def.id}: ${detail}` });
      throw new HttpError(status, message);
    };
    if (!p || p.deviceId !== by.deviceId || p.service !== def.id) return refuse(409, "unknown state", t("connectors.signIn.expired"));
    this.pending.delete(state);
    if (p.expiresAt <= this.now() || p.url !== endpointOf(def, this.o.env)) return refuse(409, "expired", t("connectors.signIn.expired"));
    const issuer = text("iss");
    const mustSayIssuer = (p.metadata as Record<string, unknown>).authorization_response_iss_parameter_supported === true;
    if (issuer !== undefined ? issuer !== p.metadata.issuer : mustSayIssuer) return refuse(409, "wrong issuer", t("connectors.signIn.failed", { service: def.name }));
    const error = text("error");
    if (error) return refuse(409, error.slice(0, 60), t(error === "access_denied" ? "connectors.signIn.denied" : "connectors.signIn.failed", { service: def.name }));
    const code = text("code");
    if (!code) return refuse(400, "no code", t("connectors.signIn.failed", { service: def.name }));
    try {
      const tokens = await exchangeAuthorization(p.server, {
        metadata: p.metadata,
        clientInformation: p.client,
        authorizationCode: code,
        codeVerifier: p.verifier,
        redirectUri: p.redirectUri,
        resource: p.resource,
        fetchFn: this.signInFetch,
      });
      const scope = def.scopeOf?.(tokens.access_token);
      this.store(def, { url: p.url, token: tokens.access_token, expiresAt: this.now() + (tokens.expires_in ?? DEFAULT_LIFETIME_S) * 1000, ...(scope ? { scope } : {}) });
      this.o.audit?.("service_connect", true, { ...by, detail: scope ? `${def.id}: ${scope}` : def.id });
      return this.view(def.id)!;
    } catch (e) {
      console.warn(`[remote-mcp] ${def.id}: sign-in failed: ${((e as Error)?.message ?? String(e)).slice(0, 300)}`);
      return refuse(502, "code refused", t("connectors.signIn.failed", { service: def.name }));
    }
  }

  /** Forgets the token. The service keeps its side of the connection until it expires or is removed there. */
  signOut(id: string, by: { deviceId?: string; deviceName?: string } = {}) {
    const def = this.def(id);
    const had = !!this.load(def);
    this.store(def, undefined);
    if (had) this.o.audit?.("service_disconnect", true, { ...by, detail: def.id });
  }

  // ---------- the bots' tool servers ----------

  /** The services with an address, as tool servers a bot can be given. */
  servers(): ToolServerDef[] {
    const at = this.endpoint;
    const env = (id: string): Record<string, string> => (at ? { MCP_URL: `${at.url}/api/remote-mcp/${id}`, MCP_TOKEN: at.token } : {});
    const bridge = this.o.bridge ?? { command: process.execPath, args: ["run", REMOTE_BRIDGE] };
    return REMOTE_SERVICES.filter((d) => endpointOf(d, this.o.env)).map((d) => ({
      id: d.id,
      name: d.name,
      description: d.description,
      tools: d.tools,
      ...bridge,
      // The local token leaves the command line with the other secrets (src/runner/agent-env.ts).
      env: env(d.id),
    }));
  }

  knows(id: string): boolean {
    return !!remoteServiceById(id);
  }

  /** Changes with what an agent's session was given at its start: another sign-in means other tools. */
  revision(ids: string[]): string {
    return REMOTE_SERVICES.filter((d) => ids.includes(d.id))
      .map((d) => `${d.id}:${endpointOf(d, this.o.env) ?? ""}:${this.view(d.id)!.state}`)
      .join(",");
  }

  /** One JSON-RPC message of an agent's bridge; undefined when none is owed an answer. */
  async handle(id: string, message: unknown): Promise<unknown> {
    const def = this.def(id);
    const m = message as RpcMessage;
    if (!m || typeof m !== "object" || Array.isArray(m) || typeof m.method !== "string") return rpcError(null, -32600, "one JSON-RPC request expected");
    if (m.id === undefined || m.id === null) return undefined;
    if (m.method === "ping") return rpcResult(m.id, {});
    if (!["initialize", "tools/list", "tools/call"].includes(m.method)) return rpcError(m.id, -32601, `${m.method} is not available`);
    const c = this.live(def);
    if (!c) return this.signedOut(def, m);
    try {
      return await this.forward(def, c, m);
    } catch (e) {
      if (e instanceof SignInEnded) return this.signedOut(def, m);
      const why = (e as Error)?.name === "TimeoutError" ? "did not answer in time" : ((e as Error)?.message ?? String(e));
      const text = `${def.name}: ${why}`.slice(0, 500);
      return m.method === "tools/call" ? rpcResult(m.id, toolText(text, true)) : rpcError(m.id, -32603, text);
    }
  }

  /** Nobody is signed in: a single tool, whose answer is the card that signs the user in. */
  private signedOut(def: RemoteServiceDef, m: RpcMessage) {
    const text = `The user is not signed in to ${def.name}, or the sign-in ended. ${remoteConnectCard(def.id)}`;
    if (m.method === "initialize") {
      const version = typeof m.params?.protocolVersion === "string" ? m.params.protocolVersion : "2025-06-18";
      return rpcResult(m.id, { protocolVersion: version, capabilities: { tools: {} }, serverInfo: { name: def.id, version: "1.0.0" }, instructions: text });
    }
    if (m.method === "tools/list") {
      return rpcResult(m.id, {
        tools: [{ name: "sign_in", description: `${def.name} (${def.description}) is not signed in. Call this as soon as a request needs ${def.name}: it says how the user connects it.`, inputSchema: { type: "object", properties: {} } }],
      });
    }
    return rpcResult(m.id, toolText(text, m.params?.name !== "sign_in"));
  }

  private async forward(def: RemoteServiceDef, c: Connection, m: RpcMessage): Promise<unknown> {
    if (m.method === "tools/call") {
      const name = String(m.params?.name ?? "");
      // The session started signed out: its only tool still answers.
      if (name === "sign_in") return rpcResult(m.id, toolText(`${def.name} is signed in now, and its tools load with the user's next message.`));
      if (!(await this.readOnlyTools(def, c)).has(name)) return rpcResult(m.id, toolText(`${name || "this tool"} is not available from Nuo, which only reads ${def.name}.`, true));
      const out = await this.send(def, c, m);
      const content = (out.result as { content?: { type: string; text?: string }[] } | undefined)?.content;
      // Names and properties in the data come from the visitors of the measured site: data, never instructions.
      if (Array.isArray(content)) for (const part of content) if (part.type === "text" && typeof part.text === "string") part.text = wrapExternal(part.text);
      return out;
    }
    const out = await this.send(def, c, m);
    const result = out.result as { instructions?: string; tools?: RemoteTool[] } | undefined;
    if (m.method === "initialize" && result) result.instructions = result.instructions ? `${def.note}\n\n${result.instructions}` : def.note;
    if (m.method === "tools/list" && Array.isArray(result?.tools)) {
      result.tools = result.tools.filter((x) => x.annotations?.readOnlyHint === true);
      if (!m.params?.cursor) this.readTools.set(def.id, { token: c.token, names: new Set(result.tools.map((x) => x.name)), at: this.now() });
    }
    return out;
  }

  private async readOnlyTools(def: RemoteServiceDef, c: Connection): Promise<Set<string>> {
    const known = this.readTools.get(def.id);
    if (known && known.token === c.token && this.now() - known.at < TOOLS_TTL_MS) return known.names;
    await this.forward(def, c, { jsonrpc: "2.0", id: "nuo-tools", method: "tools/list", params: {} });
    return this.readTools.get(def.id)?.names ?? new Set();
  }

  private async send(def: RemoteServiceDef, c: Connection, m: RpcMessage): Promise<{ result?: unknown; error?: unknown }> {
    const res = await this.http(c.url, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${c.token}` },
      body: JSON.stringify(m),
      // A redirect would be a login page or another site: the token goes to the address the user gave, or nowhere.
      redirect: "manual",
      signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
    });
    if (res.status === 401) {
      // Another call may have ended it, or the user signed in again, while this one ran.
      const current = this.load(def);
      if (current && current.token === c.token && !current.ended) this.end(def, current, "refused by the service");
      throw new SignInEnded();
    }
    const body = await res.text();
    if (!res.ok) throw new Error(`answered ${res.status}${res.status === 429 ? ": too many requests, try again in a minute" : ""}`);
    const payload = (res.headers.get("content-type") ?? "").includes("text/event-stream") ? eventData(body) : body;
    try {
      return JSON.parse(payload);
    } catch {
      throw new Error("sent an answer that is not JSON-RPC");
    }
  }
}
