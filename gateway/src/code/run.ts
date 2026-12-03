import { HttpError } from "../bots/service";
import { shellLine } from "../companion/cli";
import { shellEnv, startFolder } from "../companion/pty";
import type { Companions } from "../companion/service";
import { GATEWAY_TARGET } from "../companion/terminals";
import type { Channel } from "../companion/link";
import { STDERR } from "../companion/wire";

export interface RunResult {
  code: number;
  out: string;
  err: string;
  /** The output was longer than `maxBytes`: what is kept is its beginning. */
  truncated: boolean;
}

export interface RunOptions {
  cwd: string;
  timeoutSec?: number;
  maxBytes?: number;
}

/** Runs one program, never through a shell of the gateway, on the machine that holds the project. */
export type Run = (target: string, argv: string[], o: RunOptions) => Promise<RunResult>;

const TIMEOUT_SEC = 30;
const MAX_BYTES = 4 * 1024 * 1024;
const MAX_ERR = 16 * 1024;
/** Nothing waits for a password nobody can type, and reading never takes the lock of a repository an agent works in. */
const ENV = { GIT_TERMINAL_PROMPT: "0", GIT_OPTIONAL_LOCKS: "0", GH_PROMPT_DISABLED: "1", NO_COLOR: "1", LC_ALL: "C" };
/** A login shell may greet before it runs anything. */
const START = "\x1enuo\x1e";

class Collected {
  private parts: Uint8Array[] = [];
  private bytes = 0;
  truncated = false;

  constructor(private max: number) {}

  add(d: Uint8Array): boolean {
    const room = this.max - this.bytes;
    if (d.byteLength > room) this.truncated = true;
    if (room > 0) {
      this.parts.push(d.slice(0, room));
      this.bytes += Math.min(room, d.byteLength);
    }
    return !this.truncated;
  }

  text(): string {
    return Buffer.concat(this.parts).toString("utf8");
  }
}

async function runHere(argv: string[], o: RunOptions): Promise<RunResult> {
  let cwd: string;
  try {
    cwd = startFolder(o.cwd);
  } catch (e) {
    throw new HttpError(404, (e as Error).message);
  }
  let proc: Bun.Subprocess<"ignore", "pipe", "pipe">;
  try {
    proc = Bun.spawn(argv, { cwd, env: { ...shellEnv(), ...ENV }, stdin: "ignore", stdout: "pipe", stderr: "pipe" });
  } catch {
    return { code: 127, out: "", err: `${argv[0]}: command not found`, truncated: false };
  }
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    proc.kill("SIGKILL");
  }, (o.timeoutSec ?? TIMEOUT_SEC) * 1000);
  const out = new Collected(o.maxBytes ?? MAX_BYTES);
  const err = new Collected(MAX_ERR);
  const read = async (s: ReadableStream<Uint8Array>, to: Collected, stop: boolean) => {
    for await (const d of s) if (!to.add(d) && stop) proc.kill("SIGKILL");
  };
  await Promise.all([read(proc.stdout, out, true), read(proc.stderr, err, false)]);
  const code = await proc.exited;
  clearTimeout(timer);
  if (timedOut) throw new HttpError(504, `${argv[0]} took too long`);
  return { code, out: out.text(), err: err.text(), truncated: out.truncated };
}

function runThere(companions: Companions, id: string, argv: string[], o: RunOptions): Promise<RunResult> {
  const env = Object.entries(ENV).map(([k, v]) => `${k}=${v}`);
  const command = `printf '\\036nuo\\036'; exec ${shellLine(["env", ...env, ...argv])}`;
  return new Promise((resolve, reject) => {
    const max = (o.maxBytes ?? MAX_BYTES) + START.length;
    const out = new Collected(max + 64 * 1024);
    const err = new Collected(MAX_ERR);
    let channel: Channel | undefined;
    const finish = (code: number, truncated: boolean) => {
      const text = out.text();
      const at = text.indexOf(START);
      resolve({ code, out: at < 0 ? "" : text.slice(at + START.length), err: err.text(), truncated });
    };
    try {
      channel = companions.open(
        id,
        { kind: "exec", command, cwd: o.cwd, timeoutSec: o.timeoutSec ?? TIMEOUT_SEC },
        {
          onData: (d, which) => {
            if (which === STDERR) return void err.add(d);
            if (out.truncated || out.add(d)) return;
            channel?.close();
            finish(0, true);
          },
          onClose: (end) => {
            if (!end.error) return finish(end.code ?? 1, out.truncated);
            reject(new HttpError(/timed out/.test(end.error) ? 504 : /folder not found/.test(end.error) ? 404 : 503, end.error));
          },
        },
      );
    } catch (e) {
      reject(e as Error);
    }
  });
}

export const runner = (companions: Companions): Run => (target, argv, o) => (target === GATEWAY_TARGET ? runHere(argv, o) : runThere(companions, target, argv, o));
