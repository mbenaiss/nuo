#!/usr/bin/env bun
import { existsSync } from "node:fs";
import { hostname } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { CompanionAgent } from "./agent";
import { CompanionChrome, findChrome } from "./chrome";
import { companionDir, DEFAULT_ALLOWS, gatewayUrl, newKeys, readConfig, removeConfig, writeConfig } from "./config";
import { COMPANION_FEATURES, isFeature } from "./wire";

const USAGE = `nuo-companion: lets your Nuo gateway use this computer (its browser, a terminal, commands).

  nuo-companion pair --url https://nuo.example.com [--code ABCDE-FGHJK] [--name "MacBook"] [--insecure-http]
    Links this computer. The code comes from the Nuo app, Settings > Computers. Everything stays off until you turn it
    on there.
  nuo-companion run
    Stays connected to the gateway.
  nuo-companion status
  nuo-companion allow <browser|terminal|commands>
  nuo-companion deny <browser|terminal|commands>
    What this computer accepts, whatever the app says. Applies when the companion restarts.
  nuo-companion unpair
    Forgets the gateway on this computer. Also remove it in the app.`;

const die = (message: string): never => {
  console.error(message);
  process.exit(1);
};

const dir = companionDir();
const chromeDir = join(dir, "chrome");

async function pair(argv: string[]) {
  const { values } = parseArgs({ args: argv, options: { url: { type: "string" }, code: { type: "string" }, name: { type: "string" }, "insecure-http": { type: "boolean", default: false } }, strict: true });
  if (!values.url) die(USAGE);
  if (readConfig(dir)) die("this computer is already linked: run `nuo-companion unpair` first");
  const url = gatewayUrl(values.url!, values["insecure-http"]);
  const code = values.code ?? prompt("Code shown in the Nuo app (Settings > Computers):") ?? "";
  if (!code.trim()) die("a code is needed");
  const keys = newKeys();
  const name = values.name ?? hostname().replace(/\.(local|lan|home)$/, "");
  const res = await fetch(`${url}/api/companions/pair`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ code, name, publicKey: keys.publicKey }),
    signal: AbortSignal.timeout(20_000),
  });
  const body = (await res.json().catch(() => ({}))) as { id?: string; name?: string; error?: string };
  if (!res.ok || !body.id) die(`the gateway refused: ${body.error ?? `HTTP ${res.status}`}${res.status === 401 || res.status === 404 ? " (this computer must be at home or on the VPN)" : ""}`);
  writeConfig(dir, { url, id: body.id!, name: body.name ?? name, privateKey: keys.privateKey, allows: DEFAULT_ALLOWS });
  console.log(`Linked as "${body.name ?? name}". Now turn on what you want in the Nuo app, Settings > Computers.`);
}

async function run() {
  const config = readConfig(dir);
  if (!config) {
    console.log("this computer is not linked: run `nuo-companion pair`");
    // Not an error: launchd would start it again every few seconds after the app removed this computer.
    process.exit(0);
  }
  const agent = new CompanionAgent(config, { chrome: new CompanionChrome(chromeDir), log: (l) => console.log(`${new Date().toISOString()} ${l}`) });
  for (const s of ["SIGINT", "SIGTERM"] as const) process.on(s, () => agent.stop());
  if ((await agent.run()) === "removed") {
    removeConfig(dir);
    console.log("this computer was removed in the Nuo app");
  }
  process.exit(0);
}

async function status() {
  const c = readConfig(dir);
  if (!c) return console.log("not linked");
  const port = await new CompanionChrome(chromeDir).port();
  console.log(`linked to ${c.url} as "${c.name}"\naccepts: ${c.allows.join(", ") || "nothing"}\nbrowser: ${findChrome() ?? "Google Chrome not found"}${port ? " (running)" : ""}`);
}

function allow(feature: string | undefined, on: boolean) {
  const c = readConfig(dir) ?? die("this computer is not linked yet");
  if (!isFeature(feature)) return die(`one of: ${COMPANION_FEATURES.join(", ")}`);
  writeConfig(dir, { ...c, allows: COMPANION_FEATURES.filter((f) => (f === feature ? on : c.allows.includes(f))) });
  console.log(`${feature} ${on ? "allowed" : "refused"}; restart the companion to apply`);
}

const [cmd, ...rest] = process.argv.slice(2);
try {
  if (cmd === "pair") await pair(rest);
  else if (cmd === "run") await run();
  else if (cmd === "status") await status();
  else if (cmd === "allow" || cmd === "deny") allow(rest[0], cmd === "allow");
  else if (cmd === "unpair") {
    if (existsSync(dir)) removeConfig(dir);
    console.log("unlinked; also remove this computer in the Nuo app, Settings > Computers");
  } else {
    console.log(USAGE);
    process.exit(cmd ? 2 : 0);
  }
} catch (e) {
  die(`error: ${(e as Error).message}`);
}
