import { HttpError } from "../bots/service";
import { t } from "../i18n/language";
import { MuscuInputError, PHOTO_PREFIX, type Muscu } from "./service";

type Ctx = { req: Request; params: string[]; url: URL };
export type MuscuRoute = [string, RegExp, (ctx: Ctx) => unknown];

const PHOTO_ROUTE = new RegExp(`^${PHOTO_PREFIX.replace(/\//g, "\\/")}(.+)$`);

function asHttp<T>(run: () => T): T {
  try {
    return run();
  } catch (e) {
    if (e instanceof MuscuInputError) throw new HttpError(400, e.message);
    throw e;
  }
}

/** Paired app: the Muscu screen. */
export function muscuRoutes(m: Muscu): MuscuRoute[] {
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
        let body: unknown;
        try {
          body = await req.json();
        } catch {
          throw new HttpError(400, "invalid JSON body");
        }
        return asHttp(() => m.finish(body));
      },
    ],
  ];
}
