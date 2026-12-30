import { HttpError } from "../bots/service";
import type { Favorites } from "./service";

type Ctx = { req: Request; params: string[]; url: URL };
export type FavoriteRoute = [string, RegExp, (ctx: Ctx) => unknown];

/** Paired app: the heart of the cards and the Favorites screen. */
export function favoriteRoutes(f: Favorites): FavoriteRoute[] {
  return [
    ["GET", /^\/api\/favorites$/, () => ({ favorites: f.list() })],
    [
      "PUT",
      /^\/api\/favorites$/,
      async ({ req }) => {
        const b = await req.json().catch(() => undefined);
        if (!b || typeof b !== "object" || Array.isArray(b)) throw new HttpError(400, "invalid JSON body");
        return f.add(b as Record<string, unknown>);
      },
    ],
    [
      "DELETE",
      /^\/api\/favorites$/,
      ({ url }) => {
        const key = url.searchParams.get("key");
        if (!key) throw new HttpError(400, "key is required");
        f.remove(key);
        return new Response(null, { status: 204 });
      },
    ],
  ];
}
