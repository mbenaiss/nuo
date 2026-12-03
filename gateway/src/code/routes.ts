import { HttpError } from "../bots/service";
import type { Conversation } from "../protocol";
import type { CodeProjects, Scope } from "./service";

type Ctx = { req: Request; params: string[]; url: URL };
export type CodeRoute = [string, RegExp, (ctx: Ctx) => unknown];

async function body(req: Request): Promise<Record<string, unknown>> {
  try {
    const b = await req.json();
    if (b && typeof b === "object" && !Array.isArray(b)) return b as Record<string, unknown>;
  } catch {}
  throw new HttpError(400, "invalid JSON body");
}

const noContent = () => new Response(null, { status: 204 });
const created = (v: unknown) => Response.json(v, { status: 201 });
const scope = (url: URL): Scope => (url.searchParams.get("scope") === "uncommitted" ? "uncommitted" : "branch");

/** The paired app of the owner only (src/api/server.ts). */
export function codeRoutes(
  c: CodeProjects,
  conversation: (id: string) => Conversation | undefined,
  /** Another part of the gateway shows this repository: it is told once `change` is made. */
  announced: <T>(id: string, change: () => T) => T = (_, change) => change(),
): CodeRoute[] {
  const path = (url: URL) => url.searchParams.get("path");
  return [
    ["GET", /^\/api\/code\/projects$/, () => c.list()],
    ["POST", /^\/api\/code\/projects$/, async ({ req }) => created(await c.add(await body(req)))],
    ["PATCH", /^\/api\/code\/projects\/([^/]+)$/, async ({ req, params }) => {
      const change = await body(req);
      return announced(params[0]!, () => c.update(params[0]!, change));
    }],
    [
      "DELETE",
      /^\/api\/code\/projects\/([^/]+)$/,
      ({ params }) => {
        announced(params[0]!, () => c.remove(params[0]!));
        return noContent();
      },
    ],
    ["GET", /^\/api\/code\/projects\/([^/]+)\/worktrees$/, ({ params }) => c.worktrees(params[0]!)],
    ["POST", /^\/api\/code\/projects\/([^/]+)\/worktrees$/, async ({ req, params }) => created(await c.createWorktree(params[0]!, await body(req)))],
    [
      "DELETE",
      /^\/api\/code\/projects\/([^/]+)\/worktrees$/,
      async ({ params, url }) => {
        await c.removeWorktree(params[0]!, path(url), url.searchParams.get("force") === "1");
        return noContent();
      },
    ],
    ["GET", /^\/api\/code\/projects\/([^/]+)\/changes$/, ({ params, url }) => c.changes(params[0]!, path(url), scope(url))],
    ["GET", /^\/api\/code\/projects\/([^/]+)\/diff$/, ({ params, url }) => c.diff(params[0]!, path(url), scope(url), url.searchParams.get("file"))],
    ["GET", /^\/api\/code\/projects\/([^/]+)\/preview$/, ({ params, url }) => c.previewAnswers(params[0]!, url.searchParams.get("wait") === "1")],
    ["GET", /^\/api\/code\/projects\/([^/]+)\/pull-request$/, ({ params, url }) => c.pullRequest(params[0]!, path(url))],
    [
      "PUT",
      /^\/api\/code\/conversations\/([^/]+)$/,
      async ({ req, params }) => {
        await c.attach(params[0]!, await body(req));
        return conversation(params[0]!);
      },
    ],
  ];
}
