import { HttpError } from "../bots/service";
import { decodeData, encodeData, isFeature, parseMessage, type ChannelSpec, type CompanionFeature, type CompanionMessage, type GatewayMessage } from "./wire";

/** The companion's socket as the link uses it (a Bun ServerWebSocket, or a fake in tests). */
export interface LinkSocket {
  send(data: string | Uint8Array): unknown;
  close(code?: number, reason?: string): void;
  getBufferedAmount(): number;
}

export interface ChannelHandlers {
  onData(data: Uint8Array, stream: number): void;
  onClose(end: { code?: number; error?: string }): void;
}

export interface Channel {
  readonly spec: ChannelSpec;
  /** Bytes still waiting to leave on the link. */
  readonly buffered: number;
  write(data: Uint8Array): void;
  resize(cols: number, rows: number): void;
  /** Holds a command's output back while its reader is behind. */
  pause(on: boolean): void;
  close(): void;
}

const CALL_TIMEOUT_MS = 45_000;

/** The gateway's side of one connected companion: the channels it opened there and the calls it waits for. */
export class CompanionLink {
  private channels = new Map<number, ChannelHandlers & { spec: ChannelSpec }>();
  private calls = new Map<number, { resolve: () => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> }>();
  private next = 1;
  private closed = false;
  /** What the Mac itself accepts (its config); the user's switches in the app can only narrow it. */
  allows: ReadonlySet<CompanionFeature> = new Set();
  platform = "";

  constructor(
    private socket: LinkSocket,
    private onHello: () => void = () => {},
  ) {}

  get buffered(): number {
    return this.socket.getBufferedAmount();
  }

  open(spec: ChannelSpec, handlers: ChannelHandlers): Channel {
    if (this.closed) throw new HttpError(503, "the companion is offline");
    const ch = this.next++;
    this.channels.set(ch, { ...handlers, spec });
    this.send({ t: "open", ch, spec });
    const alive = () => this.channels.has(ch);
    const socket = this.socket;
    return {
      spec,
      get buffered() {
        return socket.getBufferedAmount();
      },
      write: (data) => void (alive() && this.socket.send(encodeData(ch, data))),
      resize: (cols, rows) => void (alive() && this.send({ t: "resize", ch, cols, rows })),
      pause: (on) => void (alive() && this.send({ t: "pause", ch, pause: on })),
      close: () => {
        if (this.channels.delete(ch)) this.send({ t: "close", ch });
      },
    };
  }

  call(method: "browser.start" | "browser.stop"): Promise<void> {
    if (this.closed) return Promise.reject(new HttpError(503, "the companion is offline"));
    const id = this.next++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.calls.delete(id);
        reject(new Error(`${method} timed out`));
      }, CALL_TIMEOUT_MS);
      this.calls.set(id, { resolve, reject, timer });
      this.send({ t: "call", id, method });
    });
  }

  receive(raw: string | Uint8Array) {
    if (typeof raw !== "string") {
      const frame = decodeData(raw);
      if (frame) this.channels.get(frame.ch)?.onData(frame.data, frame.stream);
      return;
    }
    const m = parseMessage<CompanionMessage>(raw);
    switch (m?.t) {
      case "hello":
        this.allows = new Set((Array.isArray(m.allows) ? m.allows : []).filter(isFeature));
        this.platform = String(m.platform ?? "").slice(0, 20);
        return this.onHello();
      case "ping":
        return this.send({ t: "pong" });
      case "closed": {
        const c = this.channels.get(m.ch);
        this.channels.delete(m.ch);
        return c?.onClose({ code: typeof m.code === "number" ? m.code : undefined, error: typeof m.error === "string" ? m.error.slice(0, 500) : undefined });
      }
      case "result": {
        const c = this.calls.get(m.id);
        if (!c) return;
        this.calls.delete(m.id);
        clearTimeout(c.timer);
        return m.error ? c.reject(new Error(String(m.error).slice(0, 500))) : c.resolve();
      }
    }
  }

  /** Ends the channels of a kind at once, when the user turns that access off. */
  closeKind(kind: ChannelSpec["kind"]) {
    for (const [ch, c] of this.channels) {
      if (c.spec.kind !== kind) continue;
      this.channels.delete(ch);
      this.send({ t: "close", ch });
      c.onClose({ error: "this access was turned off" });
    }
  }

  /** The socket is gone (or is being replaced): nothing opened through it survives. */
  shutdown(reason = "the companion went offline") {
    if (this.closed) return;
    this.closed = true;
    const channels = [...this.channels.values()];
    this.channels.clear();
    for (const c of channels) c.onClose({ error: reason });
    for (const c of this.calls.values()) {
      clearTimeout(c.timer);
      c.reject(new Error(reason));
    }
    this.calls.clear();
  }

  disconnect(code: number, reason: string) {
    this.shutdown(reason);
    this.socket.close(code, reason);
  }

  private send(m: GatewayMessage) {
    this.socket.send(JSON.stringify(m));
  }
}
