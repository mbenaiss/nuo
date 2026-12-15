import { createHash, randomBytes } from "node:crypto";
import { HttpError } from "../bots/service";
import { newId, now as isoNow } from "../store/store";
import { openPty } from "./pty";
import type { Companions } from "./service";
import { terminalSize } from "./wire";

/** The app's socket on a terminal. */
export interface TerminalSink {
  send(data: string | Uint8Array): unknown;
  getBufferedAmount(): number;
  close(code: number, reason: string): void;
}

/** Kept so that a terminal reopened on another screen, or after the phone slept, shows where it was. */
export const REPLAY_BYTES = 512 * 1024;
/** A viewer this far behind is not sent more: it gets the replay once it has caught up. */
const LAG_BYTES = 4 * 1024 * 1024;
const CAUGHT_UP_BYTES = 256 * 1024;
const MAX_TERMINALS = 12;
const DETACHED_TTL_MS = 12 * 3600 * 1000;
const SWEEP_MS = 60_000;
export const GATEWAY_TARGET = "gateway";
/** Long enough to open the socket after the Face ID, too short to be worth stealing. */
export const TICKET_TTL_MS = 30_000;
const MAX_TICKETS = 64;
const ticketHash = (ticket: string) => createHash("sha256").update(ticket).digest("hex");

export interface TerminalInfo {
  id: string;
  target: string;
  targetName: string;
  cols: number;
  rows: number;
  createdAt: string;
}

interface Session extends TerminalInfo {
  deviceId: string;
  io: { write(d: Uint8Array): void; resize(cols: number, rows: number): void; close(): void };
  replay: Uint8Array[];
  replayBytes: number;
  viewers: Map<TerminalSink, { lagging: boolean }>;
  detachedAt?: number;
}

export interface TerminalOptions {
  now?: () => number;
  /** Tests replace the login shell of the gateway's own terminals. */
  command?: string[];
  /** False once a device is revoked, also from the command line, where nothing calls `killDevice`. */
  deviceExists?: (deviceId: string) => boolean;
}

const publicInfo = ({ id, target, targetName, cols, rows, createdAt }: Session): TerminalInfo => ({ id, target, targetName, cols, rows, createdAt });

/**
 * Terminals the app opened, on the gateway machine or on a companion. A session belongs to the device that opened it
 * and outlives its socket: the app reconnects every few minutes, and a phone puts its sockets to sleep.
 */
export class Terminals {
  private sessions = new Map<string, Session>();
  private tickets = new Map<string, { id: string; deviceId: string; expires: number }>();
  private sweeper?: ReturnType<typeof setInterval>;
  private readonly now: () => number;

  constructor(
    private companions: Companions,
    private gatewayName: () => string,
    private o: TerminalOptions = {},
  ) {
    this.now = o.now ?? Date.now;
  }

  start() {
    this.sweeper ??= setInterval(() => this.sweep(), SWEEP_MS);
    this.sweeper.unref?.();
  }

  open(b: Record<string, unknown>, deviceId: string): TerminalInfo {
    if (this.sessions.size >= MAX_TERMINALS) throw new HttpError(409, `${MAX_TERMINALS} terminals at most: close one first`);
    const target = typeof b.target === "string" && b.target ? b.target : GATEWAY_TARGET;
    const cwd = typeof b.cwd === "string" && b.cwd ? b.cwd.slice(0, 1024) : undefined;
    const run = typeof b.run === "string" ? b.run.trim() : "";
    if (run.length > 2000 || /[\x00-\x1f\x7f]/.test(run)) throw new HttpError(400, "run must be one line of 2000 characters at most");
    const { cols, rows } = terminalSize(b.cols, b.rows);
    const id = newId();
    const onData = (d: Uint8Array) => this.output(id, d);
    let io: Session["io"];
    let targetName: string;
    if (target === GATEWAY_TARGET) {
      targetName = this.gatewayName();
      try {
        io = openPty({ cols, rows, cwd, command: this.o.command, onData, onExit: (code) => this.ended(id, { code }) });
      } catch (e) {
        throw new HttpError(400, (e as Error).message);
      }
    } else {
      targetName = this.companions.get(target).name;
      io = this.companions.open(target, { kind: "pty", cols, rows, ...(cwd ? { cwd } : {}) }, { onData, onClose: (end) => this.ended(id, end) });
    }
    const s: Session = { id, target, targetName, cols, rows, createdAt: isoNow(), deviceId, io, replay: [], replayBytes: 0, viewers: new Map(), detachedAt: this.now() };
    this.sessions.set(id, s);
    // Typed, not executed instead of the shell: stopping it leaves the user at a prompt of that folder.
    if (run) io.write(new TextEncoder().encode(`${run}\r`));
    return publicInfo(s);
  }

  list(deviceId: string): TerminalInfo[] {
    return [...this.sessions.values()].filter((s) => s.deviceId === deviceId).map(publicInfo);
  }

  /** Another device's terminal does not exist for this one. */
  private own(id: string, deviceId: string): Session {
    const s = this.sessions.get(id);
    if (!s || s.deviceId !== deviceId) throw new HttpError(404, "terminal not found");
    return s;
  }

  has(id: string, deviceId: string): boolean {
    return this.sessions.get(id)?.deviceId === deviceId;
  }

  /**
   * What lets one socket join this terminal from the internet: given for a Face ID (the route checks it), used once.
   * An access token alone, stolen or not, joins nothing from there.
   */
  ticket(id: string, deviceId: string): { ticket: string; expiresAt: string } {
    this.own(id, deviceId);
    const t = this.now();
    for (const [h, k] of this.tickets) if (k.expires < t) this.tickets.delete(h);
    while (this.tickets.size >= MAX_TICKETS) this.tickets.delete(this.tickets.keys().next().value!);
    const ticket = randomBytes(32).toString("base64url");
    this.tickets.set(ticketHash(ticket), { id, deviceId, expires: t + TICKET_TTL_MS });
    return { ticket, expiresAt: new Date(t + TICKET_TTL_MS).toISOString() };
  }

  /** True once, for the terminal and the device the ticket was given to. */
  useTicket(id: string, deviceId: string, ticket: string | undefined): boolean {
    if (!ticket) return false;
    const h = ticketHash(ticket);
    const k = this.tickets.get(h);
    if (!k || k.id !== id || k.deviceId !== deviceId) return false;
    this.tickets.delete(h);
    return k.expires >= this.now();
  }

  kill(id: string, deviceId: string) {
    const s = this.own(id, deviceId);
    s.io.close();
    this.ended(id, {});
  }

  /** A revoked device leaves no shell behind. */
  killDevice(deviceId: string) {
    for (const s of [...this.sessions.values()]) if (s.deviceId === deviceId) this.kill(s.id, deviceId);
  }

  attach(id: string, deviceId: string, sink: TerminalSink) {
    const s = this.own(id, deviceId);
    s.detachedAt = undefined;
    s.viewers.set(sink, { lagging: false });
    this.resync(s, sink);
  }

  detach(id: string, sink: TerminalSink) {
    const s = this.sessions.get(id);
    if (s?.viewers.delete(sink) && !s.viewers.size) s.detachedAt = this.now();
  }

  /** Binary is what the user typed; text is a control message. */
  receive(id: string, raw: string | Uint8Array, sink: TerminalSink) {
    const s = this.sessions.get(id);
    if (!s) return;
    if (typeof raw !== "string") return s.io.write(raw);
    let m: { type?: unknown; cols?: unknown; rows?: unknown };
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    if (m?.type === "ping") return void sink.send(JSON.stringify({ type: "pong" }));
    if (m?.type !== "resize") return;
    const { cols, rows } = terminalSize(m.cols, m.rows);
    if (cols === s.cols && rows === s.rows) return;
    Object.assign(s, { cols, rows });
    s.io.resize(cols, rows);
  }

  /**
   * `reset` tells the app to clear its screen; the next `replay` bytes were already shown once, and the app must not
   * answer the questions (cursor position, colours…) that programs asked in them.
   */
  private resync(s: Session, sink: TerminalSink) {
    sink.send(JSON.stringify({ type: "reset", terminal: publicInfo(s), replay: s.replayBytes }));
    if (s.replayBytes) sink.send(Buffer.concat(s.replay));
  }

  private output(id: string, data: Uint8Array) {
    const s = this.sessions.get(id);
    if (!s) return;
    // Copied: the PTY and the socket reuse their buffers.
    s.replay.push(data.slice());
    s.replayBytes += data.byteLength;
    while (s.replay.length > 1 && s.replayBytes - s.replay[0]!.byteLength >= REPLAY_BYTES) s.replayBytes -= s.replay.shift()!.byteLength;
    for (const [sink, v] of s.viewers) {
      if (v.lagging) continue;
      if (sink.getBufferedAmount() > LAG_BYTES) {
        v.lagging = true;
        this.catchUp(s, sink, v);
      } else sink.send(data);
    }
  }

  private catchUp(s: Session, sink: TerminalSink, v: { lagging: boolean }) {
    setTimeout(() => {
      if (s.viewers.get(sink) !== v) return;
      if (sink.getBufferedAmount() > CAUGHT_UP_BYTES) return this.catchUp(s, sink, v);
      v.lagging = false;
      this.resync(s, sink);
    }, 100);
  }

  private ended(id: string, end: { code?: number; error?: string }) {
    const s = this.sessions.get(id);
    if (!s) return;
    this.sessions.delete(id);
    for (const [h, k] of this.tickets) if (k.id === id) this.tickets.delete(h);
    for (const sink of s.viewers.keys()) {
      sink.send(JSON.stringify({ type: "exit", ...end }));
      sink.close(1000, "terminal closed");
    }
    s.viewers.clear();
  }

  sweep() {
    for (const s of [...this.sessions.values()]) {
      const forgotten = s.detachedAt !== undefined && this.now() - s.detachedAt > DETACHED_TTL_MS;
      if (forgotten || this.o.deviceExists?.(s.deviceId) === false) this.kill(s.id, s.deviceId);
    }
  }

  close() {
    clearInterval(this.sweeper);
    this.sweeper = undefined;
    for (const s of [...this.sessions.values()]) this.kill(s.id, s.deviceId);
  }
}
