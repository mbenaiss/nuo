import { generateKeyPairSync, sign, createPrivateKey } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { COMPANION_FEATURES, companionMessage, isFeature, type CompanionFeature } from "./wire";

export interface CompanionConfig {
  url: string;
  id: string;
  name: string;
  /** PKCS8, base64: this computer's identity for the gateway, readable by this user only. */
  privateKey: string;
  /** What this computer accepts, whatever the app says. */
  allows: CompanionFeature[];
}

export function companionDir(env: Record<string, string | undefined> = process.env): string {
  if (env.NUO_COMPANION_DIR) return env.NUO_COMPANION_DIR;
  return process.platform === "darwin" ? join(homedir(), "Library/Application Support/Nuo Companion") : join(homedir(), ".config/nuo-companion");
}

const file = (dir: string) => join(dir, "config.json");

export function readConfig(dir: string): CompanionConfig | undefined {
  if (!existsSync(file(dir))) return undefined;
  const c = JSON.parse(readFileSync(file(dir), "utf8")) as CompanionConfig;
  return { ...c, allows: (Array.isArray(c.allows) ? c.allows : []).filter(isFeature) };
}

export function writeConfig(dir: string, c: CompanionConfig) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  chmodSync(dir, 0o700);
  const tmp = `${file(dir)}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(c, null, 2)}\n`, { mode: 0o600 });
  renameSync(tmp, file(dir));
}

export const removeConfig = (dir: string) => rmSync(file(dir), { force: true });

export function newKeys(): { privateKey: string; publicKey: string } {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  return {
    privateKey: privateKey.export({ format: "der", type: "pkcs8" }).toString("base64"),
    publicKey: publicKey.export({ format: "der", type: "spki" }).toString("base64"),
  };
}

export function signLink(c: Pick<CompanionConfig, "id" | "privateKey">, nonce: string): string {
  const key = createPrivateKey({ key: Buffer.from(c.privateKey, "base64"), format: "der", type: "pkcs8" });
  return sign("sha256", Buffer.from(companionMessage(c.id, nonce)), key).toString("base64");
}

/**
 * Whoever answers at this address gets a shell here: without TLS, anyone on the same network could pretend to be the
 * gateway. Plain http is for a gateway on this very machine, or when the user says so (a VPN that encrypts already).
 */
export function gatewayUrl(raw: string, insecure = false): string {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new Error(`not a URL: ${raw}`);
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error("the gateway's address starts with https://");
  if (u.username || u.password) throw new Error("the gateway's address must not hold a user or a password");
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
  if (u.protocol === "http:" && !loopback && !insecure) {
    throw new Error("this address is not encrypted: use https, or add --insecure-http if you reach it through a VPN that encrypts (Tailscale, WireGuard)");
  }
  return u.origin;
}

export const DEFAULT_ALLOWS: CompanionFeature[] = [...COMPANION_FEATURES];
