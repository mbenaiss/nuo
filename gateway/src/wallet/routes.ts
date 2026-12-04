import { HttpError } from "../bots/service";
import type { Wallet } from "./service";

type LocalCtx = { req: Request; params: string[]; url: URL };
export type WalletLocalRoute = [string, RegExp, (ctx: LocalCtx) => unknown];

/** For the profile's `nuo` MCP server (local token). */
export function walletLocalRoutes(wallet: Wallet): WalletLocalRoute[] {
  return [
    [
      "POST",
      /^\/api\/wallet\/tools\/([a-z_]+)$/,
      async ({ req, params }) => {
        const args = await req.json().catch(() => undefined);
        if (!args || typeof args !== "object" || Array.isArray(args)) throw new HttpError(400, "invalid JSON body");
        return { text: await wallet.call(params[0]!, args as Record<string, unknown>) };
      },
    ],
  ];
}
