import type { Zone } from "../auth/network";
import type { AuthContext, AuthService } from "../auth/service";
import { HttpError } from "../bots/service";
import { appHeader } from "../compat/app-names";
import { t as i18n } from "../i18n/language";
import { safeUrl } from "../browser/manager";
import type { Device } from "../store/store";
import type { Channel } from "./link";
import type { CompanionDeps, Companions } from "./service";
import type { Terminals } from "./terminals";
import { programName, STDERR } from "./wire";

type Ctx = { req: Request; params: string[]; url: URL; device: Device; ip: string; zone: Zone; auth: AuthContext };
type LocalCtx = { req: Request; params: string[]; url: URL };
export type CompanionRoute = [string, RegExp, (ctx: Ctx) => unknown];
export type CompanionLocalRoute = [string, RegExp, (ctx: LocalCtx) => unknown];

const MAX_COMMAND = 32 * 1024;
const MAX_STDIN = 8 * 1024 * 1024;
const STDIN_CHUNK = 64 * 1024;
/** More than this waiting to leave, and the rest of the input waits too. */
const HIGH_WATER = 1024 * 1024;
const DEFAULT_TIMEOUT_SEC = 600;
const MAX_TIMEOUT_SEC = 24 * 3600;

function parse(text: string): Record<string, unknown> {
  try {
    const b = JSON.parse(text);
    if (b && typeof b === "object" && !Array.isArray(b)) return b as Record<string, unknown>;
  } catch {}
  throw new HttpError(400, "invalid JSON body");
}

const body = async (req: Request) => parse(await req.text());

const noContent = () => new Response(null, { status: 204 });
const lanOnly = (error: string) => Response.json({ error, lanOnly: true }, { status: 403 });

/**
 * The paired app only. A shell reads every secret of its machine, so opening one follows the secrets' rule: a fresh
 * Face ID (src/auth/policy.ts), from home or the VPN unless the owner decided otherwise. Where they did
 * (NUO_TERMINAL_REMOTE=1), what comes from the internet is held to more than at home: opening a terminal and joining
 * one each carry a signature of that exact call by the device's Face ID key, which no passcode and no token replaces,
 * and every device is told.
 */
export function companionRoutes(c: Companions, t: Terminals, terminalsRemote: boolean, audit: CompanionDeps["audit"], auth: Pick<AuthService, "hasActionKey" | "verifyAction" | "alert">): CompanionRoute[] {
  const by = (ctx: Ctx) => ({ ip: ctx.ip, deviceId: ctx.device.id, deviceName: ctx.device.name });
  const away = (ctx: Ctx) => ctx.zone === "internet" && !terminalsRemote;
  /**
   * The refusal of a call the Face ID key did not sign, with its method, path and body; nothing when it did. `forged`:
   * it carried a signature that does not hold, which the security log keeps (an app first asks without one, to learn
   * whether a face is needed here before it shows the prompt: that is no event).
   */
  const unsigned = (ctx: Ctx, text: string): { res: Response; forged: boolean } | undefined => {
    const refuse = (error: string, extra: Record<string, unknown>, status = 403, forged = false) => ({ res: Response.json({ error, ...extra }, { status }), forged });
    // That key is set up from home only: a stolen token and passcode away from home cannot plant one.
    if (!auth.hasActionKey(ctx.device.id)) return refuse("this device has no Face ID key yet: set it up from home or the VPN", { actionKey: true });
    const nonce = appHeader(ctx.req.headers, "action-nonce");
    const signature = nonce && ctx.req.headers.get(`x-${nonce.name}-action-signature`);
    if (!nonce || !signature) return refuse("away from home, a terminal takes a signature of this device's Face ID key", { action: true });
    const denied = auth.verifyAction(ctx.auth, nonce.value, signature, ctx.req.method, ctx.url.pathname + ctx.url.search, text);
    return denied && refuse(denied.error, { action: true }, denied.status, true);
  };
  return [
    ["GET", /^\/api\/companions$/, () => c.list()],
    [
      "POST",
      /^\/api\/companions\/codes$/,
      (ctx) => (ctx.zone === "internet" ? lanOnly("a computer can only be added from home or the VPN") : Response.json(c.createCode(), { status: 201 })),
    ],
    ["PATCH", /^\/api\/companions\/([^/]+)$/, async (ctx) => c.update(ctx.params[0]!, await body(ctx.req), by(ctx))],
    [
      "DELETE",
      /^\/api\/companions\/([^/]+)$/,
      (ctx) => {
        c.remove(ctx.params[0]!, by(ctx));
        return noContent();
      },
    ],
    ["GET", /^\/api\/terminals$/, ({ device }) => t.list(device.id)],
    ["POST", /^\/api\/terminals$/, async (ctx) => {
        if (away(ctx)) return lanOnly("a terminal can only be opened from home or the VPN");
        const text = await ctx.req.text();
        const remote = ctx.zone === "internet";
        const refused = remote ? unsigned(ctx, text) : undefined;
        if (refused) {
          if (refused.forged) audit("terminal_open", false, { ...by(ctx), detail: "internet: invalid Face ID signature" });
          return refused.res;
        }
        const opened = t.open(parse(text), ctx.device.id);
        audit("terminal_open", true, { ...by(ctx), detail: remote ? `${opened.targetName} (internet)` : opened.targetName });
        // Never silent: the owner at home learns at once that a shell opened from elsewhere.
        if (remote) auth.alert(i18n("terminal.remoteTitle"), i18n("terminal.remoteBody", { name: opened.targetName, device: ctx.device.name, ip: ctx.ip }));
        return Response.json(opened, { status: 201 });
      }],
    [
      "POST",
      /^\/api\/terminals\/([^/]+)\/tickets$/,
      async (ctx) => {
        if (away(ctx)) return lanOnly("a terminal can only be used from home or the VPN");
        const id = ctx.params[0]!;
        if (!t.has(id, ctx.device.id)) throw new HttpError(404, "terminal not found");
        const refused = unsigned(ctx, await ctx.req.text());
        if (refused) {
          if (refused.forged) audit("terminal_attach", false, { ...by(ctx), detail: "invalid Face ID signature" });
          return refused.res;
        }
        const ticket = t.ticket(id, ctx.device.id);
        audit("terminal_attach", true, { ...by(ctx), detail: t.list(ctx.device.id).find((s) => s.id === id)?.targetName });
        return Response.json(ticket, { status: 201 });
      },
    ],
    [
      "DELETE",
      /^\/api\/terminals\/([^/]+)$/,
      ({ params, device }) => {
        t.kill(params[0]!, device.id);
        return noContent();
      },
    ],
  ];
}

/**
 * For the bots that have a shell on the gateway (local token, `cli.ts mac-*`), and for them only: no tool of the `nuo`
 * MCP server leads here, so a read-only bot never reaches a Mac and an `ask` bot shows a card for each command.
 */
export function companionLocalRoutes(c: Companions, audit: (detail: string) => void): CompanionLocalRoute[] {
  return [
    ["GET", /^\/api\/companions$/, () => c.list()],
    [
      "POST",
      /^\/api\/companions\/browser$/,
      async ({ req }) => {
        const b = await body(req);
        const mac = c.resolve(b.companion);
        const m = await c.browser(mac.id);
        await m.ensure();
        return { endpoint: m.endpoint, name: mac.name };
      },
    ],
    [
      "POST",
      /^\/api\/companions\/login-requests$/,
      async ({ req }) => {
        const b = await body(req);
        if (b.url && !safeUrl(String(b.url))) throw new HttpError(400, "url must be an http(s) URL");
        const mac = c.resolve(b.companion);
        const m = await c.browser(mac.id);
        await m.ensure();
        return Response.json({ ...m.requestLogin(b), companion: mac.id, name: mac.name }, { status: 201 });
      },
    ],
    ["GET", /^\/api\/companions\/([^/]+)\/login-requests\/([^/]+)$/, async ({ params }) => (await c.browser(params[0]!)).login(params[1]!)],
    [
      "POST",
      /^\/api\/companions\/exec$/,
      async ({ req }) => {
        const b = await body(req);
        const command = typeof b.command === "string" ? b.command.trim() : "";
        if (!command || command.length > MAX_COMMAND) throw new HttpError(400, `command must be 1 to ${MAX_COMMAND} characters`);
        const timeout = b.timeoutSec === undefined ? DEFAULT_TIMEOUT_SEC : Number(b.timeoutSec);
        if (!Number.isFinite(timeout) || timeout < 1 || timeout > MAX_TIMEOUT_SEC) throw new HttpError(400, `timeoutSec must be 1 to ${MAX_TIMEOUT_SEC}`);
        const mac = c.resolve(b.companion);
        const cwd = typeof b.cwd === "string" && b.cwd ? b.cwd : undefined;
        const stdin = typeof b.stdin === "string" ? Buffer.from(b.stdin, "base64") : undefined;
        if (stdin && stdin.byteLength > MAX_STDIN) throw new HttpError(413, `the input of a command is ${MAX_STDIN / 1024 / 1024} MB at most`);
        const res = exec(c, mac.id, { command, ...(cwd ? { cwd } : {}), timeoutSec: timeout }, stdin);
        audit(`${mac.name}: ${programName(command)}`);
        return res;
      },
    ],
  ];
}

/** One JSON object per line as the command writes: `{out}`, `{err}` in base64, then `{code}` or `{error}`. Hanging up stops it. */
function exec(c: Companions, id: string, spec: { command: string; cwd?: string; timeoutSec: number }, stdin?: Uint8Array): Response {
  let channel: Channel | undefined;
  const encoder = new TextEncoder();
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  let done = false;
  let paused = false;
  const line = (o: Record<string, unknown>) => {
    if (done) return;
    controller.enqueue(encoder.encode(`${JSON.stringify(o)}\n`));
    if (paused || (controller.desiredSize ?? 1) > 0) return;
    paused = true;
    channel?.pause(true);
  };
  const stream = new ReadableStream<Uint8Array>(
    {
      start: (k) => void (controller = k),
      pull: () => {
        if (!paused) return;
        paused = false;
        channel?.pause(false);
      },
      cancel: () => {
        done = true;
        channel?.close();
      },
    },
    new ByteLengthQueuingStrategy({ highWaterMark: HIGH_WATER }),
  );
  channel = c.open(
    id,
    { kind: "exec", ...spec, ...(stdin ? { stdin: true } : {}) },
    {
      onData: (data, which) => {
        line({ [which === STDERR ? "err" : "out"]: Buffer.from(data).toString("base64") });
      },
      onClose: (end) => {
        line(end.error ? { error: end.error } : { code: end.code ?? 1 });
        if (done) return;
        done = true;
        controller.close();
      },
    },
  );
  if (stdin) void feed(channel, stdin, () => done);
  return new Response(stream, { headers: { "content-type": "application/x-ndjson" } });
}

async function feed(channel: Channel, input: Uint8Array, ended: () => boolean) {
  for (let i = 0; i < input.byteLength && !ended(); i += STDIN_CHUNK) {
    while (channel.buffered > HIGH_WATER && !ended()) await Bun.sleep(20);
    channel.write(input.subarray(i, i + STDIN_CHUNK));
  }
  channel.write(new Uint8Array(0));
}
