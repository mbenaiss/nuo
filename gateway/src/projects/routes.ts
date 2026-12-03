import { HttpError } from "../bots/service";
import type { Projects } from "./service";

type Ctx = { req: Request; params: string[]; url: URL };
export type ProjectRoute = [string, RegExp, (ctx: Ctx) => unknown];

async function body(req: Request): Promise<Record<string, unknown>> {
  try {
    const b = await req.json();
    if (b && typeof b === "object" && !Array.isArray(b)) return b as Record<string, unknown>;
  } catch {}
  throw new HttpError(400, "invalid JSON body");
}

const created = (v: unknown) => Response.json(v, { status: 201 });

/**
 * `/api/projects` is the projects of the reminders (src/data/).
 * The paired app only (src/api/server.ts). A conversation is moved with `PATCH /api/conversations/:id` (src/threads/).
 */
export function projectRoutes(p: Projects): ProjectRoute[] {
  return [
    ["GET", /^\/api\/conversation-projects$/, () => p.list()],
    ["POST", /^\/api\/conversation-projects$/, async ({ req }) => created(p.create(await body(req)))],
    ["GET", /^\/api\/conversation-projects\/([^/]+)$/, ({ params }) => p.get(params[0]!)],
    ["PATCH", /^\/api\/conversation-projects\/([^/]+)$/, async ({ req, params }) => p.update(params[0]!, await body(req))],
    [
      "DELETE",
      /^\/api\/conversation-projects\/([^/]+)$/,
      ({ params }) => {
        p.delete(params[0]!);
        return new Response(null, { status: 204 });
      },
    ],
    [
      "POST",
      /^\/api\/conversation-projects\/([^/]+)\/files$/,
      async ({ req, params, url }) => {
        const number = (key: string) => (url.searchParams.has(key) ? Number(url.searchParams.get(key) || "NaN") : undefined);
        const out = await p.addFile(params[0]!, {
          name: url.searchParams.get("name"),
          mime: req.headers.get("content-type"),
          bytes: new Uint8Array(await req.arrayBuffer()),
          upload: url.searchParams.get("upload") ?? undefined,
          offset: number("offset"),
          size: number("size"),
        });
        return "received" in out ? out : created(out);
      },
    ],
    [
      "GET",
      /^\/api\/conversation-projects\/([^/]+)\/files\/([^/]+)$/,
      ({ req, params }) => {
        const { file, path } = p.file(params[0]!, params[1]!);
        const headers = { "content-type": file.mime, "cache-control": "private, max-age=3600", "accept-ranges": "bytes" };
        const range = /^bytes=(\d+)-(\d+)$/.exec(req.headers.get("range") ?? "");
        if (!range) return new Response(Bun.file(path), { headers });
        const [start, end] = [Number(range[1]), Math.min(Number(range[2]), file.size - 1)];
        if (start > end) return new Response(null, { status: 416, headers: { "content-range": `bytes */${file.size}` } });
        return new Response(Bun.file(path).slice(start, end + 1), { status: 206, headers: { ...headers, "content-range": `bytes ${start}-${end}/${file.size}` } });
      },
    ],
    ["DELETE", /^\/api\/conversation-projects\/([^/]+)\/files\/([^/]+)$/, ({ params }) => p.deleteFile(params[0]!, params[1]!)],
  ];
}
