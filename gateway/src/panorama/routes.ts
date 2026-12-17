import { HttpError } from "../bots/service";
import { describeSituation, type Panorama } from "./service";
import { SITUATION_PATH } from "./tools";

type Ctx = { req: Request; params: string[]; url: URL };
export type PanoramaRoute = [string, RegExp, (ctx: Ctx) => unknown];

async function args(req: Request): Promise<Record<string, unknown>> {
  try {
    const b = await req.json();
    if (b && typeof b === "object" && !Array.isArray(b)) return b as Record<string, unknown>;
  } catch {}
  throw new HttpError(400, "invalid JSON body");
}

/**
 * For the `nuo` MCP server: `situation`. `more` adds what only some callers get (the bot that sees every bot reads
 * who the other bots are).
 */
export function panoramaLocalRoutes(panorama: Panorama, more: (req: Request) => string[] = () => []): PanoramaRoute[] {
  return [["POST", SITUATION_PATH, async ({ req }) => ({ text: describeSituation(await panorama.read(await args(req)), more(req)) })]];
}
