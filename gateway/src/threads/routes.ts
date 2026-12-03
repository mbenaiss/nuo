import { HttpError } from "../bots/service";
import type { StoredConversation } from "../store/store";
import type { Threads } from "./service";

type Ctx = { req: Request; params: string[] };
export type ThreadRoute = [string, RegExp, (ctx: Ctx) => unknown];

const IDS_MAX = 1000;

async function body(req: Request): Promise<Record<string, unknown>> {
  try {
    const b = await req.json();
    if (b && typeof b === "object" && !Array.isArray(b)) return b as Record<string, unknown>;
  } catch {}
  throw new HttpError(400, "invalid JSON body");
}

/** The paired app only: no scope of a narrow token names these routes (src/auth/policy.ts). */
export function threadRoutes(t: Threads, conversation: (id: string) => StoredConversation): ThreadRoute[] {
  return [
    ["PATCH", /^\/api\/conversations\/([^/]+)$/, async ({ req, params }) => t.update(conversation(params[0]!), await body(req))],
    [
      "POST",
      /^\/api\/conversations\/read$/,
      async ({ req }) => {
        const { ids } = await body(req);
        if (ids !== undefined && !(Array.isArray(ids) && ids.length <= IDS_MAX && ids.every((id) => typeof id === "string"))) throw new HttpError(400, "ids must be a list of conversation ids");
        t.markRead(ids as string[] | undefined);
        return new Response(null, { status: 204 });
      },
    ],
  ];
}
