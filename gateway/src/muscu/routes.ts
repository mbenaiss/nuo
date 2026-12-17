import { HttpError } from "../bots/service";
import { t } from "../i18n/language";
import { MuscuInputError, PHOTO_PREFIX, type Muscu } from "./service";
import { WOD_TOOL_NAMES } from "./wods";

type Ctx = { req: Request; params: string[]; url: URL };
export type MuscuRoute = [string, RegExp, (ctx: Ctx) => unknown];

const PHOTO_ROUTE = new RegExp(`^${PHOTO_PREFIX.replace(/\//g, "\\/")}(.+)$`);

async function json(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new HttpError(400, "invalid JSON body");
  }
}

function asHttp<T>(run: () => T): T {
  try {
    return run();
  } catch (e) {
    if (e instanceof MuscuInputError) throw new HttpError(400, e.message);
    throw e;
  }
}

/** Paired app: the Muscu screen. */
/** `finished`: a session or a WOD was saved (the goals count it). */
export function muscuRoutes(m: Muscu, finished?: () => void): MuscuRoute[] {
  return [
    ["GET", /^\/api\/muscu$/, () => m.list()],
    ["GET", /^\/api\/muscu\/exercises$/, ({ url }) => asHttp(() => m.searchExercises(url.searchParams.get("q")))],
    ["GET", /^\/api\/muscu\/workouts$/, ({ url }) => asHttp(() => m.workouts(url.searchParams.get("day")))],
    [
      "GET",
      PHOTO_ROUTE,
      ({ params }) => {
        const file = m.photo(params[0]!);
        if (!file) throw new HttpError(404, t("muscu.photoNotFound"));
        // The photos change only with the fitness repo: a day in the app's URL cache spares the gym's network.
        return new Response(Bun.file(file), { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=86400" } });
      },
    ],
    [
      "POST",
      /^\/api\/muscu\/sessions$/,
      async ({ req }) => {
        const body = await json(req);
        const done = asHttp(() => m.finish(body));
        finished?.();
        return done;
      },
    ],
    [
      "POST",
      /^\/api\/muscu\/wods\/results$/,
      async ({ req }) => {
        const body = await json(req);
        const done = asHttp(() => m.finishWod(body));
        finished?.();
        return done;
      },
    ],
  ];
}

/** For the profile's `nuo` MCP server (local token): the coach's `timed_wod_*` tools. */
export function muscuLocalRoutes(m: Muscu): MuscuRoute[] {
  return [
    [
      "POST",
      /^\/api\/muscu\/tools\/([a-z_]+)$/,
      async ({ req, params }) => {
        if (!WOD_TOOL_NAMES.has(params[0]!)) throw new HttpError(404, `unknown muscu tool ${params[0]}`);
        const body = await json(req);
        const args = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
        return { text: asHttp(() => m.wodTool(params[0]!, args)) };
      },
    ],
  ];
}
