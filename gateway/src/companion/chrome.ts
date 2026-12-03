import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const START_TIMEOUT_MS = 30_000;
const PROBE_MS = 1500;

const CANDIDATES = ["Google Chrome", "Chromium", "Brave Browser", "Microsoft Edge"].flatMap((name) => ["/Applications", join(homedir(), "Applications")].map((dir) => join(dir, `${name}.app`, "Contents/MacOS", name)));
const LINUX_CANDIDATES = ["google-chrome", "chromium"];

export function findChrome(env: Record<string, string | undefined> = process.env): string | undefined {
  if (env.NUO_COMPANION_CHROME) return env.NUO_COMPANION_CHROME;
  return CANDIDATES.find((p) => existsSync(p)) ?? LINUX_CANDIDATES.map((c) => Bun.which(c)).find((p) => !!p) ?? undefined;
}

/**
 * The companion's own Chrome: a window and a profile apart from the user's everyday one, which Chrome refuses to open
 * to DevTools anyway. The sessions the user opens there stay on this computer.
 */
export class CompanionChrome {
  private starting?: Promise<number>;

  constructor(
    private dir: string,
    private o: { binary?: () => string | undefined; args?: string[] } = {},
  ) {}

  /** The DevTools port Chrome chose, when a Chrome of this profile answers on it. */
  async port(): Promise<number | undefined> {
    let port: number;
    try {
      port = Number(readFileSync(join(this.dir, "DevToolsActivePort"), "utf8").split("\n")[0]);
    } catch {
      return undefined;
    }
    return port && (await this.debuggerUrl(port)) ? port : undefined;
  }

  private async debuggerUrl(port: number): Promise<string | undefined> {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(PROBE_MS) });
      return ((await res.json()) as { webSocketDebuggerUrl?: string }).webSocketDebuggerUrl;
    } catch {
      return undefined;
    }
  }

  start(): Promise<number> {
    this.starting ??= this.boot().finally(() => (this.starting = undefined));
    return this.starting;
  }

  private async boot(): Promise<number> {
    const running = await this.port();
    if (running) return running;
    const bin = (this.o.binary ?? findChrome)();
    if (!bin) throw new Error("Google Chrome is not installed on this computer");
    mkdirSync(this.dir, { recursive: true, mode: 0o700 });
    rmSync(join(this.dir, "DevToolsActivePort"), { force: true });
    const proc = Bun.spawn(
      [
        bin,
        `--user-data-dir=${this.dir}`,
        "--remote-debugging-address=127.0.0.1",
        // Chrome picks a free port and writes it in DevToolsActivePort.
        "--remote-debugging-port=0",
        "--no-first-run",
        "--no-default-browser-check",
        // The window is often behind the others while a bot or the phone drives it.
        "--disable-backgrounding-occluded-windows",
        "--disable-renderer-backgrounding",
        "--disable-background-timer-throttling",
        "--disable-features=CalculateNativeWinOcclusion,Translate,MediaRouter,OptimizationHints",
        "--hide-crash-restore-bubble",
        ...(this.o.args ?? []),
        "about:blank",
      ],
      { stdin: "ignore", stdout: "ignore", stderr: "ignore", detached: true },
    );
    proc.unref();
    const deadline = Date.now() + START_TIMEOUT_MS;
    while (Date.now() < deadline) {
      const port = await this.port();
      if (port) return port;
      await Bun.sleep(200);
    }
    proc.kill();
    throw new Error("Chrome did not start in time");
  }

  async stop(): Promise<void> {
    const port = await this.port();
    const url = port && (await this.debuggerUrl(port));
    if (!url) return;
    await new Promise<void>((resolve) => {
      const ws = new WebSocket(url);
      const done = () => resolve();
      ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: "Browser.close" }));
      ws.onclose = done;
      ws.onerror = done;
      setTimeout(done, 5000).unref();
    });
  }
}
