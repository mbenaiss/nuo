import { chmodSync, existsSync, readFileSync, realpathSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

/**
 * The gateway's env file (~/.secrets/nuo.env, linked from ~/nuo/config/env), read and changed line by line so its
 * comments and order stay as the user left them. Values are written so that both readers of the file agree on them:
 * systemd's EnvironmentFile and `bun --env-file` (macOS).
 */

const LINE = (key: string) => new RegExp(`^\\s*(?:export\\s+)?${key}\\s*=(.*)$`);
const COMMENTED = (key: string) => new RegExp(`^\\s*#\\s*${key}\\s*=.*$`);

export function envFilePath(env: Record<string, string | undefined> = process.env): string {
  const home = env.NUO_HOME || join(homedir(), "nuo");
  const linked = join(home, "config", "env");
  if (existsSync(linked)) return realpathSync(linked);
  return env.NUO_SECRETS_FILE || join(homedir(), ".secrets", "nuo.env");
}

function unquote(raw: string): string {
  const v = raw.trim();
  if (v.length >= 2 && ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))) return v.slice(1, -1);
  // An unquoted value ends at a comment, as bun reads it.
  return v.replace(/\s+#.*$/, "");
}

/** Every KEY=value of the text; the last one wins, as for both readers. */
export function parseEnv(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/);
    if (m) out[m[1]!] = unquote(m[2]!);
  }
  return out;
}

/** Why a value cannot be written, or undefined. Quotes, backslashes and `$` read differently in the two readers. */
export function unsupportedValue(value: string): string | undefined {
  if (/[\r\n]/.test(value)) return "a single line only";
  if (/["'\\$`]/.test(value)) return "no quote, backslash, $ or backtick";
  return undefined;
}

function render(key: string, value: string): string {
  return /[\s#]/.test(value) ? `${key}="${value}"` : `${key}=${value}`;
}

/**
 * The text with each key set: its last line replaced, else a commented `# KEY=` line taken over, else appended at
 * the end. An empty value writes `KEY=` (not set, for the gateway).
 */
export function setEnv(text: string, values: Record<string, string>): string {
  const lines = text.split("\n");
  if (lines.at(-1) === "") lines.pop();
  for (const [key, value] of Object.entries(values)) {
    const bad = unsupportedValue(value);
    if (bad) throw new Error(`${key}: ${bad}`);
    let at = -1;
    for (let i = lines.length - 1; i >= 0 && at < 0; i--) if (LINE(key).test(lines[i]!)) at = i;
    if (at < 0) for (let i = 0; i < lines.length && at < 0; i++) if (COMMENTED(key).test(lines[i]!)) at = i;
    if (at >= 0) lines[at] = render(key, value);
    else lines.push(render(key, value));
  }
  return `${lines.join("\n")}\n`;
}

export class EnvFile {
  constructor(readonly path: string = envFilePath()) {}

  read(): Record<string, string> {
    return existsSync(this.path) ? parseEnv(readFileSync(this.path, "utf8")) : {};
  }

  get(key: string): string {
    return this.read()[key] ?? "";
  }

  /** Writes through a temporary file, mode 600: a reader never sees half a file, nor a world-readable one. */
  set(values: Record<string, string>): void {
    const before = existsSync(this.path) ? readFileSync(this.path, "utf8") : "";
    const tmp = join(dirname(this.path), `.nuo.env.${process.pid}.tmp`);
    writeFileSync(tmp, setEnv(before, values), { mode: 0o600 });
    chmodSync(tmp, 0o600);
    renameSync(tmp, this.path);
  }
}
