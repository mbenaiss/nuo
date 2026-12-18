import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir, networkInterfaces, platform } from "node:os";
import { join } from "node:path";
import { Database } from "bun:sqlite";

/** The installed gateway as the setup sees it: its service, its address, its health, its 2FA. */

const HOME = homedir();
export const NUO_HOME = process.env.NUO_HOME || join(HOME, "nuo");
export const APP_DIR = join(NUO_HOME, "app");
const UNIT = "nuo-gateway.service";
const LABEL = "local.nuo.gateway";
const UNIT_FILE = join(HOME, ".config/systemd/user", UNIT);
const PLIST = join(HOME, "Library/LaunchAgents", `${LABEL}.plist`);

export type ServiceKind = "systemd" | "launchd" | "none";

export function serviceKind(): ServiceKind {
  if (platform() === "darwin" && existsSync(PLIST)) return "launchd";
  if (platform() === "linux" && existsSync(UNIT_FILE)) return "systemd";
  return "none";
}

const uid = () => process.getuid?.() ?? 0;
const userEnv = () => ({ ...process.env, XDG_RUNTIME_DIR: process.env.XDG_RUNTIME_DIR || `/run/user/${uid()}` });

function launchdDomain(): string {
  return spawnSync("launchctl", ["print", `gui/${uid()}`], { stdio: "ignore" }).status === 0 ? `gui/${uid()}` : `user/${uid()}`;
}

export function restartCommand(): string[] | undefined {
  switch (serviceKind()) {
    case "systemd":
      return ["systemctl", "--user", "restart", UNIT];
    case "launchd":
      return ["launchctl", "kickstart", "-k", `${launchdDomain()}/${LABEL}`];
    default:
      return undefined;
  }
}

export function logsCommand(lines = 200, follow = true): string[] | undefined {
  const f = follow ? ["-f"] : [];
  switch (serviceKind()) {
    case "systemd":
      return ["journalctl", "--user", "-u", UNIT, "-n", String(lines), "--no-pager", ...f];
    case "launchd":
      return ["tail", "-n", String(lines), ...f, join(HOME, "Library/Logs/nuo-gateway.log")];
    default:
      return undefined;
  }
}

export function serviceActive(): boolean | undefined {
  switch (serviceKind()) {
    case "systemd":
      return spawnSync("systemctl", ["--user", "is-active", "--quiet", UNIT], { env: userEnv() }).status === 0;
    case "launchd":
      return spawnSync("launchctl", ["print", `${launchdDomain()}/${LABEL}`], { stdio: "ignore" }).status === 0;
    default:
      return undefined;
  }
}

/** Restarts the service; false when there is none to restart. */
export function restart(): boolean {
  const cmd = restartCommand();
  if (!cmd) return false;
  const r = spawnSync(cmd[0]!, cmd.slice(1), { env: userEnv(), stdio: ["ignore", "ignore", "pipe"] });
  if (r.status !== 0) throw new Error(r.stderr?.toString().trim() || `${cmd.join(" ")} failed`);
  return true;
}

export function localUrl(env: Record<string, string>): string {
  const port = /^\d+$/.test(env.NUO_PORT ?? "") ? env.NUO_PORT : "8790";
  const host = !env.NUO_HOST || env.NUO_HOST === "0.0.0.0" || env.NUO_HOST === "::" ? "127.0.0.1" : env.NUO_HOST;
  return `http://${host.includes(":") ? `[${host}]` : host}:${port}`;
}

export type AgentInfo = { id: string; name: string; available: boolean; authenticated: boolean };
export type Health = { ok: boolean; version?: string; agents?: AgentInfo[] };

export async function health(env: Record<string, string>, timeoutMs = 3000): Promise<Health | undefined> {
  try {
    const r = await fetch(`${localUrl(env)}/api/health`, { signal: AbortSignal.timeout(timeoutMs) });
    return r.ok ? ((await r.json()) as Health) : undefined;
  } catch {
    return undefined;
  }
}

export async function waitHealthy(env: Record<string, string>, seconds = 60): Promise<Health> {
  for (let i = 0; i < seconds; i++) {
    const h = await health(env, 1500);
    if (h?.ok) return h;
    await Bun.sleep(1000);
  }
  throw new Error(`no answer on ${localUrl(env)}/api/health`);
}

const BRIDGE = /^(docker|br-|veth|virbr|lxcbr|lxdbr|incusbr|podman|cni|flannel|cali|vxlan|utun|awdl|llw|bridge|anpi|ap\d)/;
const PRIVATE = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/;

/** Addresses a phone on the same network or VPN can use: private IPv4 of real interfaces. */
export function lanAddresses(): string[] {
  const out: string[] = [];
  for (const [name, addrs] of Object.entries(networkInterfaces())) {
    if (BRIDGE.test(name)) continue;
    for (const a of addrs ?? []) if (a.family === "IPv4" && !a.internal && PRIVATE.test(a.address)) out.push(a.address);
  }
  return [...new Set(out)];
}

/** 2FA and paired devices of the owner, read from nuo.db without changing it. */
export function ownerAuth(): { totp: boolean; devices: number } {
  const file = join(process.env.NUO_DATA_DIR || join(NUO_HOME, "data"), "nuo.db");
  if (!existsSync(file)) return { totp: false, devices: 0 };
  const db = new Database(file, { readonly: true });
  try {
    const totp = !!db.query("SELECT 1 FROM auth_totp WHERE id = 1").get();
    const devices = (db.query("SELECT count(*) AS n FROM devices").get() as { n: number }).n;
    return { totp, devices };
  } catch {
    return { totp: false, devices: 0 };
  } finally {
    db.close();
  }
}

/** Where the apps reach the gateway: its public URL, its LAN (and VPN) addresses, localhost for the Mac app on a Mac. */
export function gatewayUrls(env: Record<string, string>): string[] {
  const port = /^\d+$/.test(env.NUO_PORT ?? "") ? env.NUO_PORT : "8790";
  const urls: string[] = [];
  if (env.NUO_PUBLIC_URL) urls.push(env.NUO_PUBLIC_URL);
  if (env.NUO_HOST === "127.0.0.1") urls.push(localUrl(env));
  else for (const a of lanAddresses()) urls.push(`http://${a}:${port}`);
  if (IS_MAC && env.NUO_HOST !== "127.0.0.1") urls.push(`http://localhost:${port}`);
  return urls;
}

/** Runs one of the gateway's own commands (bun run …) and returns what it printed; its errors go to stderr. */
export function gatewayCli(args: string[]): { ok: boolean; out: string } {
  const r = spawnSync(process.execPath, ["run", ...args], { cwd: APP_DIR, stdio: ["ignore", "pipe", "inherit"], env: process.env, encoding: "utf8" });
  return { ok: r.status === 0, out: r.stdout ?? "" };
}

export function which(bin: string): string | undefined {
  const r = spawnSync("sh", ["-c", `command -v "$1"`, "sh", bin], { encoding: "utf8" });
  return r.status === 0 ? r.stdout.trim() : undefined;
}

export const IS_MAC = platform() === "darwin";
