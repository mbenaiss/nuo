import { parseArgs } from "node:util";
import { localGateway } from "../browser/cli";

export const MAC_USAGE = `  bun run src/cli.ts mac-status
    The user's computers that run the Nuo companion: online or not, and what the user lets the bots use there.
  bun run src/cli.ts mac-browser [--mac <name>]
    Starts the Chrome of that computer when it is not running and prints a DevTools endpoint on this machine, for
    \`playwright-cli attach --cdp=<endpoint>\` or Playwright connectOverCDP.
  bun run src/cli.ts mac-login-needed --site <name> [--url <login page>] [--mac <name>] [--timeout <seconds>]
    Like browser-login-needed, for that computer's Chrome.
  bun run src/cli.ts mac-exec [--mac <name>] [--cwd <dir>] [--timeout <seconds>] [--stdin] -- '<command>'
    Runs a shell command there, prints its output as it comes and exits with its code. --stdin passes this command's input on.`;

async function request(method: string, path: string, body?: unknown): Promise<Response> {
  const g = localGateway();
  const res = await fetch(g.url + path, {
    method,
    headers: { authorization: `Bearer ${g.token}`, ...(body === undefined ? {} : { "content-type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
    // A command may run for hours without writing a line.
    timeout: false,
  } as RequestInit);
  if (res.ok) return res;
  const text = await res.text();
  let error = text;
  try {
    error = JSON.parse(text).error ?? text;
  } catch {}
  throw new Error(error || `HTTP ${res.status}`);
}

/** Lines of a stream, whatever the chunks they came in. */
export async function* lines(stream: AsyncIterable<Uint8Array>): AsyncGenerator<string> {
  const decoder = new TextDecoder();
  let rest = "";
  for await (const chunk of stream) {
    rest += decoder.decode(chunk, { stream: true });
    const parts = rest.split("\n");
    rest = parts.pop()!;
    for (const p of parts) if (p) yield p;
  }
  if (rest) yield rest;
}

/** One argument is a whole command line; several are one command's words, kept as they were given. */
export function shellLine(words: string[]): string {
  if (words.length <= 1) return words[0] ?? "";
  return words.map((w) => (/^[A-Za-z0-9_@%+=:,./~-]+$/.test(w) ? w : `'${w.replaceAll("'", "'\\''")}'`)).join(" ");
}

/** The program exits right after the last line: what a pipe had not taken yet would be lost. */
const written = (to: NodeJS.WriteStream, base64: string) => new Promise<void>((resolve) => void to.write(Buffer.from(base64, "base64"), () => resolve()));

export async function macCommand(cmd: string, argv: string[]): Promise<number> {
  switch (cmd) {
    case "mac-status": {
      const all = (await (await request("GET", "/api/companions")).json()) as { name: string; online: boolean; access: Record<string, boolean> }[];
      if (!all.length) console.log("no computer is paired (Nuo app, Settings > Computers)");
      for (const c of all) {
        const on = Object.entries(c.access).filter(([, v]) => v).map(([k]) => k);
        console.log(`${c.name}  ${c.online ? "online" : "offline"}  access: ${on.join(", ") || "none"}`);
      }
      return 0;
    }
    case "mac-browser": {
      const { values } = parseArgs({ args: argv, options: { mac: { type: "string" } }, strict: true });
      const r = (await (await request("POST", "/api/companions/browser", { companion: values.mac })).json()) as { endpoint: string };
      console.log(r.endpoint);
      return 0;
    }
    case "mac-login-needed": {
      const { values } = parseArgs({ args: argv, options: { mac: { type: "string" }, site: { type: "string" }, url: { type: "string" }, timeout: { type: "string" } }, strict: true });
      if (!values.site) throw new Error("--site is required");
      const r = (await (await request("POST", "/api/companions/login-requests", { companion: values.mac, site: values.site, url: values.url })).json()) as { id: string; site: string; companion: string; name: string };
      console.log(`Notification "Login needed on ${r.site}" sent; the user logs in on ${r.name} or from the Nuo app, then taps Done.`);
      const deadline = Date.now() + (Number(values.timeout) || 900) * 1000;
      while (Date.now() < deadline) {
        await Bun.sleep(3000);
        const s = (await (await request("GET", `/api/companions/${r.companion}/login-requests/${r.id}`)).json()) as { status: string };
        if (s.status === "done") {
          console.log("The user is done: now check that the session is logged in.");
          return 0;
        }
      }
      console.log("Timed out: the user did not log in.");
      return 3;
    }
    case "mac-exec": {
      const cut = argv.indexOf("--");
      const { values } = parseArgs({ args: cut < 0 ? argv : argv.slice(0, cut), options: { mac: { type: "string" }, cwd: { type: "string" }, timeout: { type: "string" }, stdin: { type: "boolean", default: false } }, strict: true });
      const command = cut < 0 ? "" : shellLine(argv.slice(cut + 1));
      if (!command) throw new Error("give the command after --");
      const stdin = values.stdin ? Buffer.from(await Bun.stdin.bytes()).toString("base64") : undefined;
      const res = await request("POST", "/api/companions/exec", { companion: values.mac, command, cwd: values.cwd, stdin, ...(values.timeout ? { timeoutSec: Number(values.timeout) } : {}) });
      for await (const l of lines(res.body!)) {
        const m = JSON.parse(l) as { out?: string; err?: string; code?: number; error?: string };
        if (m.out) await written(process.stdout, m.out);
        if (m.err) await written(process.stderr, m.err);
        if (m.error) throw new Error(m.error);
        if (m.code !== undefined) return m.code;
      }
      throw new Error("the gateway hung up");
    }
  }
  throw new Error(`unknown command ${cmd}`);
}
