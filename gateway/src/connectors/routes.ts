import { HttpError } from "../bots/service";
import type { AuthContext, AuthEventType, AuthService } from "../auth/service";
import type { Device } from "../store/store";
import { appHeader } from "../compat/app-names";
import { t } from "../i18n/language";
import type { RemoteServices } from "../remote-mcp/service";
import type { Connectors, ConnectorView } from "./service";

type Ctx = { req: Request; params: string[]; url: URL; device: Device; ip: string; auth: AuthContext };
export type ConnectorsRoute = [string, RegExp, (ctx: Ctx) => unknown];

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 20;

/**
 * Paired app only. Anyone of the gateway's profiles sees which services are connected (never a value); only the
 * owner's devices change a key, each change signed by the device's Face ID bound action key, logged and pushed to
 * every device. Unlike the secrets folder this works away from home too: a key here only lets the gateway call a
 * service on the user's behalf, and the person connecting a service from a conversation is rarely at home.
 */
export function connectorsRoutes(c: Connectors, auth: AuthService, owner: boolean, remote?: RemoteServices, now: () => number = Date.now): ConnectorsRoute[] {
  /** The address of such a service is the gateway's, the sign-in this profile's: here the two meet. */
  const own = (v: ConnectorView): ConnectorView => {
    const signIn = remote?.view(v.id);
    return signIn ? { ...v, connected: signIn.state === "signed_in", signIn, ...(remote!.redirectUri ? { redirectUri: remote!.redirectUri } : {}) } : v;
  };
  const by = (d: Device) => ({ deviceId: d.id, deviceName: d.name });
  const signIns = (): RemoteServices => {
    if (!remote) throw new HttpError(404, t("connectors.unknown"));
    return remote;
  };
  const recent = new Map<string, number[]>();

  const guarded = async (type: AuthEventType, ctx: Ctx, run: (body: Record<string, unknown>) => unknown): Promise<unknown> => {
    const method = ctx.req.method;
    const text = method === "DELETE" ? "" : await ctx.req.text();
    const id = ctx.params[0]!.slice(0, 40);
    const info = { ip: ctx.ip, deviceId: ctx.device.id, deviceName: ctx.device.name, detail: id };
    const refuse = (status: number, error: string, extra: Record<string, unknown> = {}) => {
      auth.event(type, false, { ...info, detail: `${id}: ${error}` });
      return Response.json({ error, ...extra }, { status });
    };
    if (!owner) return refuse(403, t("connectors.ownerOnly"));
    const at = now();
    const times = (recent.get(ctx.device.id) ?? []).filter((x) => at - x < RATE_WINDOW_MS);
    if (times.length >= RATE_MAX) return refuse(429, "too many changes, try again later");
    if (!auth.hasActionKey(ctx.device.id)) return refuse(403, "this device has no Face ID key yet", { actionKey: true });
    const nonce = appHeader(ctx.req.headers, "action-nonce");
    const signature = nonce && ctx.req.headers.get(`x-${nonce.name}-action-signature`);
    const denied = auth.verifyAction(ctx.auth, nonce?.value, signature, method, ctx.url.pathname + ctx.url.search, text);
    if (denied) return refuse(denied.status, denied.error, { action: true });
    times.push(at);
    recent.set(ctx.device.id, times);

    let body: Record<string, unknown> = {};
    if (text) {
      try {
        const b = JSON.parse(text);
        if (b && typeof b === "object" && !Array.isArray(b)) body = b as Record<string, unknown>;
        else throw new Error();
      } catch {
        return refuse(400, "invalid JSON body");
      }
    }
    try {
      const out = run(body);
      // The names of the keys, never their values.
      const keys = Object.keys((body.values as Record<string, unknown> | undefined) ?? {}).join(", ");
      auth.event(type, true, { ...info, detail: keys ? `${id}: ${keys}` : id });
      auth.alert(t(type === "connector_clear" ? "connectors.alert.cleared" : "connectors.alert.changed"), t("connectors.alertBody", { connector: (out as { title?: string }).title ?? id, device: ctx.device.name }));
      return out;
    } catch (e) {
      auth.event(type, false, { ...info, detail: `${id}: ${e instanceof HttpError ? e.message : "error"}` });
      throw e;
    }
  };

  return [
    [
      "GET",
      /^\/api\/connectors$/,
      () => {
        const all = c.list();
        const list = { ...all, connectors: all.connectors.map(own) };
        // Another profile's devices see the services, but the keys are the owner's to change.
        return owner ? list : { ...list, editable: false };
      },
    ],
    ["PUT", /^\/api\/connectors\/([a-z0-9-]+)$/, (ctx) => guarded("connector_update", ctx, (b) => own(c.save(ctx.params[0]!, b.values)))],
    ["DELETE", /^\/api\/connectors\/([a-z0-9-]+)$/, (ctx) => guarded("connector_clear", ctx, () => {
      const cleared = c.clear(ctx.params[0]!);
      if (remote?.knows(cleared.id)) remote.signOut(cleared.id, by(ctx.device));
      return own(cleared);
    })],
    // Signing in changes no key of the gateway: any paired device of the profile does it for that profile alone, as for
    // a Google account. The service's own page asks who the user is.
    ["POST", /^\/api\/connectors\/([a-z0-9-]+)\/sign-in$/, ({ params, device }) => signIns().begin(params[0]!, device.id)],
    [
      "POST",
      /^\/api\/connectors\/([a-z0-9-]+)\/sign-in\/complete$/,
      async ({ req, params, device }) => {
        const back = await req.json().catch(() => undefined);
        if (!back || typeof back !== "object" || Array.isArray(back)) throw new HttpError(400, "invalid JSON body");
        await signIns().complete(params[0]!, by(device), back as Record<string, unknown>);
        return own(c.get(params[0]!));
      },
    ],
    [
      "DELETE",
      /^\/api\/connectors\/([a-z0-9-]+)\/sign-in$/,
      ({ params, device }) => {
        signIns().signOut(params[0]!, by(device));
        return own(c.get(params[0]!));
      },
    ],
  ];
}
