import { backToApp } from "../google/routes";
import { t } from "../i18n/language";
import { REMOTE_RETURN_URL, type RemoteServices } from "./service";

type LocalCtx = { req: Request; params: string[]; url: URL };
export type RemoteLocalRoute = [string, RegExp, (ctx: LocalCtx) => unknown];

/** For the agents' bridge (local token): one JSON-RPC message in, its answer out. */
export function remoteLocalRoutes(remote: RemoteServices): RemoteLocalRoute[] {
  return [
    [
      "POST",
      /^\/api\/remote-mcp\/([a-z0-9-]+)$/,
      async ({ req, params }) => {
        const answer = await remote.handle(params[0]!, await req.json().catch(() => undefined));
        return answer === undefined ? new Response(null, { status: 202 }) : Response.json(answer);
      },
    ],
  ];
}

const RETURNED = ["state", "code", "iss", "error"] as const;
const MAX_VALUE = 4096;

/**
 * GET /oauth/mcp/callback: the user's browser, back from the service, without any gateway credential. Nothing is
 * decided here: what came back goes to the app whose sign-in sheet is open, and that device, signed in to the gateway,
 * finishes (RemoteServices.complete). A link someone else started therefore opens nothing for them.
 */
export function remoteCallback(url: URL): Response {
  const back: Record<string, string> = {};
  for (const k of RETURNED) {
    const v = url.searchParams.get(k);
    if (v && v.length <= MAX_VALUE) back[k] = v;
  }
  if (!back.state || (!back.code && !back.error)) back.error ??= "failed";
  const ok = !back.error;
  return backToApp(back, t(ok ? "connectors.signIn.backTitle" : "google.connectionCancelled"), t(ok ? "connectors.signIn.backText" : "connectors.signIn.cancelledText"), undefined, REMOTE_RETURN_URL);
}
