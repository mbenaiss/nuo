import { HttpError } from "../bots/service";
import { GoalError, type Goals } from "./service";
import { GOAL_TOOL_NAMES } from "./tools";

type Ctx = { req: Request; params: string[]; url: URL };
export type GoalRoute = [string, RegExp, (ctx: Ctx) => unknown];

/** For the profile's `nuo` MCP server (local token); `bot` is the bot that calls. */
export function goalLocalRoutes(goals: Goals): GoalRoute[] {
  return [
    [
      "POST",
      /^\/api\/goals\/tools\/([a-z_]+)$/,
      async ({ req, params, url }) => {
        const name = params[0]!;
        if (!GOAL_TOOL_NAMES.has(name)) throw new HttpError(404, `unknown goal tool ${name}`);
        const args = await req.json().catch(() => undefined);
        if (!args || typeof args !== "object" || Array.isArray(args)) throw new HttpError(400, "invalid JSON body");
        try {
          return { text: await goals.call(url.searchParams.get("bot") || undefined, name, args as Record<string, unknown>) };
        } catch (e) {
          if (e instanceof GoalError) throw new HttpError(400, e.message);
          throw e;
        }
      },
    ],
  ];
}
