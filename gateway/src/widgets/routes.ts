import { HttpError } from "../bots/service";
import type { HomeWidgets } from "./service";

type Ctx = { req: Request; params: string[]; url: URL };
export type WidgetRoute = [string, RegExp, (ctx: Ctx) => unknown];

/** For the apps and the widget extension (whose token may only read: src/auth/policy.ts). */
export function widgetRoutes(widgets: HomeWidgets): WidgetRoute[] {
  return [
    ["GET", /^\/api\/home-widgets$/, () => widgets.list()],
    ["GET", /^\/api\/home-widgets\/([^/]+)$/, ({ params }) => widgets.render(params[0]!)],
    [
      "DELETE",
      /^\/api\/home-widgets\/([^/]+)$/,
      ({ params }) => {
        widgets.remove(params[0]!);
        return new Response(null, { status: 204 });
      },
    ],
  ];
}

/** For the profile's `nuo` MCP server (local token); `bot` is the bot that calls. */
export function widgetLocalRoutes(widgets: HomeWidgets): WidgetRoute[] {
  return [
    [
      "POST",
      /^\/api\/widgets\/tools\/([a-z_]+)$/,
      async ({ req, params, url }) => {
        const args = await req.json().catch(() => undefined);
        if (!args || typeof args !== "object" || Array.isArray(args)) throw new HttpError(400, "invalid JSON body");
        const bot = url.searchParams.get("bot");
        if (!bot) throw new HttpError(400, "bot is required");
        return { text: await widgets.call(bot, params[0]!, args as Record<string, unknown>) };
      },
    ],
  ];
}
