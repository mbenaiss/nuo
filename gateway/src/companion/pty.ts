import { existsSync, statSync } from "node:fs";
import { homedir, userInfo } from "node:os";
import { commandPath, expandHome } from "../scheduler/command";

export const KILL_GRACE_MS = 3000;
/** Kept from the service's environment; the rest (the gateway's secrets among it) never reaches a shell. */
const KEPT_ENV = ["USER", "LOGNAME", "LANG", "LC_ALL", "TZ", "TMPDIR", "SSH_AUTH_SOCK", "XDG_RUNTIME_DIR", "DBUS_SESSION_BUS_ADDRESS"];

export interface Pty {
  write(data: Uint8Array): void;
  resize(cols: number, rows: number): void;
  /** Hangs up, like closing a terminal window. */
  close(): void;
  /** Settles once the shell is gone. */
  readonly exited: Promise<unknown>;
}

export interface PtyOptions {
  cols: number;
  rows: number;
  cwd?: string;
  /** Tests replace the user's login shell. */
  command?: string[];
  onData(data: Uint8Array): void;
  onExit(code: number): void;
}

export function shellEnv(): Record<string, string> {
  const env: Record<string, string> = { HOME: homedir(), PATH: commandPath(), SHELL: loginShell() };
  for (const k of KEPT_ENV) if (process.env[k]) env[k] = process.env[k]!;
  // A service starts without a locale, and the shell would then mangle accents.
  if (!env.LANG && !env.LC_ALL) env.LANG = process.platform === "darwin" ? "en_US.UTF-8" : "C.UTF-8";
  return env;
}

export function loginShell(): string {
  let shell: string | null = null;
  try {
    shell = userInfo().shell;
  } catch {}
  return [shell, "/bin/zsh", "/bin/bash"].find((s) => s && existsSync(s)) ?? "/bin/sh";
}

/** The folder a shell or a command starts in; throws when it does not exist. */
export function startFolder(cwd: string | undefined): string {
  const dir = expandHome(cwd || "~");
  if (!statSync(dir, { throwIfNoEntry: false })?.isDirectory()) throw new Error(`folder not found: ${cwd}`);
  return dir;
}

export function openPty(o: PtyOptions): Pty {
  let closed = false;
  const proc = Bun.spawn(o.command ?? [loginShell(), "-l"], {
    cwd: startFolder(o.cwd),
    env: { ...shellEnv(), TERM: "xterm-256color", COLORTERM: "truecolor", TERM_PROGRAM: "Nuo" },
    terminal: { cols: o.cols, rows: o.rows, data: (_, data) => o.onData(data) },
  });
  const terminal = proc.terminal!;
  void proc.exited.then(async (code) => {
    // The last bytes the shell wrote can still be on their way when it has exited.
    await Bun.sleep(20);
    if (!terminal.closed) terminal.close();
    closed = true;
    o.onExit(code);
  });
  const signal = (s: NodeJS.Signals) => {
    try {
      process.kill(-proc.pid, s);
    } catch {
      proc.kill(s);
    }
  };
  return {
    exited: proc.exited,
    write: (data) => void (closed || terminal.closed || terminal.write(data)),
    resize: (cols, rows) => void (closed || terminal.closed || terminal.resize(cols, rows)),
    close() {
      if (closed) return;
      closed = true;
      signal("SIGHUP");
      setTimeout(() => proc.exitCode === null && proc.signalCode === null && signal("SIGKILL"), KILL_GRACE_MS).unref();
    },
  };
}
