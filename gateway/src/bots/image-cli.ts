import { readFileSync, statSync } from "node:fs";
import { parseArgs } from "node:util";
import { localGateway } from "../browser/cli";
import { MAX_LOGO_BYTES } from "./logo";

export const BOT_IMAGE_USAGE = `  bun run src/cli.ts bot-image <slug|name|id> <image file>
  bun run src/cli.ts bot-image <slug|name|id> --remove
    Sets (or removes) the image shown instead of the bot's emoji: a PNG, JPEG or WebP file of 1 MB at most and 2048 px
    on a side (crop it to a square and scale it to about 512 px first). It is a new version of the bot with a short
    note, so it can be rolled back, and it changes the draft too. The emoji stays as the fallback.`;

/** Goes through the running gateway (its local token), so that the same checks apply and the apps see the change. */
export async function botImageCommand(argv: string[], resolveBot: (ref: string) => string | undefined): Promise<number> {
  const { values, positionals } = parseArgs({ args: argv, options: { remove: { type: "boolean", default: false } }, allowPositionals: true, strict: true });
  const [ref, file] = positionals;
  if (!ref || (values.remove ? file !== undefined : !file) || positionals.length > 2) throw new Error(BOT_IMAGE_USAGE);
  const botId = resolveBot(ref);
  if (!botId) throw new Error(`unknown bot "${ref}"`);
  const g = localGateway();
  const call = async (method: string, path: string, body: BodyInit, type: string) => {
    const res = await fetch(g.url + path, { method, headers: { authorization: `Bearer ${g.token}`, "content-type": type }, body, signal: AbortSignal.timeout(60_000) });
    const text = await res.text();
    const data = text ? JSON.parse(text) : undefined;
    if (!res.ok) throw new Error(`${data?.error ?? text} (${res.status})`);
    return data;
  };
  let logo = "";
  if (!values.remove) {
    const size = statSync(file!).size;
    if (size > MAX_LOGO_BYTES) throw new Error(`${file} is ${Math.round(size / 1024)} KB: 1024 KB at most. Scale it down (about 512 px) and try again.`);
    logo = (await call("POST", "/api/bot-logos", readFileSync(file!), "application/octet-stream")).logo;
  }
  await call("PUT", `/api/bots/${encodeURIComponent(botId)}/logo`, JSON.stringify({ logo }), "application/json");
  console.log(values.remove ? `removed the image of ${ref}` : `set the image of ${ref}: ${logo}`);
  return 0;
}
