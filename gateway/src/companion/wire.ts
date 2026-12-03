/**
 * The link between the gateway and a companion (the program that runs on the user's Mac, src/companion/main.ts).
 * The companion dials out; the gateway then opens channels on it. Control messages are JSON text, channel bytes are
 * binary: a 5-byte header, then the payload.
 */

export const COMPANION_FEATURES = ["browser", "terminal", "commands"] as const;
export type CompanionFeature = (typeof COMPANION_FEATURES)[number];
export const isFeature = (v: unknown): v is CompanionFeature => (COMPANION_FEATURES as readonly unknown[]).includes(v);

/** What a channel carries, and the access the user must have turned on for it. */
export const CHANNEL_FEATURE = { pty: "terminal", cdp: "browser", exec: "commands" } as const satisfies Record<string, CompanionFeature>;
export type ChannelKind = keyof typeof CHANNEL_FEATURE;

export type ChannelSpec =
  | { kind: "pty"; cols: number; rows: number; cwd?: string }
  /** One TCP connection to the DevTools port of the companion's own Chrome, never to another port. */
  | { kind: "cdp" }
  /** With `stdin`, the gateway sends the input as data; an empty frame ends it. */
  | { kind: "exec"; command: string; cwd?: string; timeoutSec?: number; stdin?: boolean };

export type GatewayMessage =
  | { t: "open"; ch: number; spec: ChannelSpec }
  | { t: "resize"; ch: number; cols: number; rows: number }
  /** The reader of a command is behind: its output waits on the computer until `pause` is false. */
  | { t: "pause"; ch: number; pause: boolean }
  | { t: "close"; ch: number }
  | { t: "call"; id: number; method: "browser.start" | "browser.stop" }
  | { t: "pong" };

export type CompanionMessage =
  | { t: "hello"; version: number; platform: string; allows: CompanionFeature[] }
  | { t: "closed"; ch: number; code?: number; error?: string }
  | { t: "result"; id: number; error?: string }
  | { t: "ping" };

export const WIRE_VERSION = 1;
export const PING_MS = 30_000;

/** Which output of a command a frame holds; the other channels only use the first. */
export const STDOUT = 1;
export const STDERR = 2;
const HEADER_BYTES = 5;

export function encodeData(ch: number, data: Uint8Array, stream = STDOUT): Uint8Array {
  const out = new Uint8Array(HEADER_BYTES + data.byteLength);
  new DataView(out.buffer).setUint32(0, ch, true);
  out[4] = stream;
  out.set(data, HEADER_BYTES);
  return out;
}

export function decodeData(raw: Uint8Array): { ch: number; stream: number; data: Uint8Array } | undefined {
  if (raw.byteLength < HEADER_BYTES) return undefined;
  return { ch: new DataView(raw.buffer, raw.byteOffset).getUint32(0, true), stream: raw[4]!, data: raw.subarray(HEADER_BYTES) };
}

export function parseMessage<T extends { t: string }>(raw: string): T | undefined {
  try {
    const m = JSON.parse(raw);
    return m && typeof m === "object" && typeof m.t === "string" ? (m as T) : undefined;
  } catch {
    return undefined;
  }
}

/** Signed by the companion's key to open the link; the nonce is the gateway's, used once. */
export const companionMessage = (id: string, nonce: string) => `nuo-companion:v1:${id}:${nonce}`;

/** A command's program, to log it: the rest of the line may hold a secret, and so may the variables set before it. */
export function programName(command: string): string {
  const line = command.replace(/^\s*(?:[A-Za-z_]\w*=(?:"(?:\\.|[^"\\$`])*"|'[^']*'|\\.|[^\s"'\\$`()])*\s+)*/, "");
  return /^[\w@%+:,./~-]{1,60}(?=\s|$)/.exec(line)?.[0] ?? "shell";
}

export const terminalSize = (cols: unknown, rows: unknown): { cols: number; rows: number } => {
  const clamp = (v: unknown, min: number, max: number, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback);
  return { cols: clamp(cols, 2, 500, 80), rows: clamp(rows, 2, 300, 24) };
};
