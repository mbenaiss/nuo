import { connect as tcpConnect, type Socket } from "node:net";
import { CompanionChrome } from "./chrome";
import { signLink, type CompanionConfig } from "./config";
import { KILL_GRACE_MS, loginShell, openPty, shellEnv, startFolder } from "./pty";
import { CHANNEL_FEATURE, decodeData, encodeData, parseMessage, PING_MS, programName, STDERR, STDOUT, terminalSize, WIRE_VERSION, type ChannelSpec, type CompanionFeature, type CompanionMessage, type GatewayMessage } from "./wire";

const SILENCE_MS = 2.5 * PING_MS;
const MIN_RETRY_MS = 1000;
const MAX_RETRY_MS = 60_000;
/** The gateway answers but does not want this computer: asking every minute would only fill its security log. */
const REFUSED_RETRY_MS = 10 * 60_000;
/** A gateway that restarts also drops a connection it was about to accept. */
const REFUSALS = 3;
const HIGH_WATER = 1024 * 1024;
/** What a terminal printed last, kept while the link is too slow to follow it. */
const HELD_BYTES = 256 * 1024;
const DRAIN_AFTER_EXIT_MS = 1000;
/** A server left in the background may print without a pause: what the shell itself wrote has left long before. */
const MAX_DRAIN_MS = 3000;

interface Open {
  write(data: Uint8Array): void;
  resize?(cols: number, rows: number): void;
  pause?(on: boolean): void;
  /** Settles once what it started is gone. */
  close(): void | Promise<unknown>;
}

/**
 * A channel's way back, through the link that opened it only: channel numbers start again with each link, and a
 * process that outlives its own must not write into whatever took its number.
 */
interface Outlet {
  data(data: Uint8Array, stream?: number): void;
  closed(end: { code?: number; error?: string }): void;
}

type Outcome = "removed" | "refused" | "lost";

export interface AgentOptions {
  chrome: CompanionChrome;
  log?: (line: string) => void;
  /** Tests replace the login shell. */
  shell?: string[];
  retryMs?: number;
}

/** This computer's side of the link: dials the gateway, and runs what it asks within what this computer accepts. */
export class CompanionAgent {
  private ws?: WebSocket;
  private channels = new Map<number, Open>();
  private ending = new Set<Promise<unknown>>();
  private stopped = false;
  private wake?: () => void;

  constructor(
    private config: CompanionConfig,
    private o: AgentOptions,
  ) {}

  private log(line: string) {
    this.o.log?.(line);
  }

  /** Stays connected until `stop`, or until the user removes this computer in the app. */
  async run(): Promise<"stopped" | "removed"> {
    const min = this.o.retryMs ?? MIN_RETRY_MS;
    let wait = min;
    let refused = 0;
    while (!this.stopped) {
      const at = Date.now();
      const outcome = await this.session().catch((e): Outcome => {
        this.log(`cannot reach ${this.config.url}: ${(e as Error).message}`);
        return "lost";
      });
      if (this.stopped) break;
      if (outcome === "removed") {
        await Promise.all(this.ending);
        return "removed";
      }
      if (Date.now() - at > MAX_RETRY_MS) wait = min;
      refused = outcome === "refused" ? refused + 1 : 0;
      await this.sleep(refused >= REFUSALS ? REFUSED_RETRY_MS : wait * (0.8 + Math.random() * 0.4));
      wait = Math.min(wait * 2, MAX_RETRY_MS);
    }
    // The program exits next: a command that ignores the polite signal would stay behind.
    await Promise.all(this.ending);
    return "stopped";
  }

  stop() {
    this.stopped = true;
    this.ws?.close(1000, "companion stopped");
    this.closeAll();
    this.wake?.();
  }

  private sleep(ms: number) {
    return new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, ms);
      this.wake = () => {
        clearTimeout(timer);
        resolve();
      };
    });
  }

  private async session(): Promise<Outcome> {
    const res = await fetch(`${this.config.url}/api/auth/challenge`, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { nonce } = (await res.json()) as { nonce: string };
    if (this.stopped) return "lost";
    const headers = { "x-nuo-companion": this.config.id, "x-nuo-nonce": nonce, "x-nuo-signature": signLink(this.config, nonce) };
    const ws = new WebSocket(`${this.config.url.replace(/^http/, "ws")}/api/companions/link`, { headers } as unknown as string[]);
    ws.binaryType = "arraybuffer";
    this.ws = ws;
    return await new Promise<Outcome>((resolve) => {
      let opened = false;
      let lastHeard = Date.now();
      let ping: ReturnType<typeof setInterval> | undefined;
      let settled = false;
      const end = (outcome: Outcome) => {
        if (settled) return;
        settled = true;
        clearInterval(ping);
        if (this.ws === ws) this.ws = undefined;
        this.closeAll();
        resolve(outcome);
      };
      ws.onopen = () => {
        opened = true;
        lastHeard = Date.now();
        this.log(`connected to ${this.config.url}`);
        this.send({ t: "hello", version: WIRE_VERSION, platform: process.platform, allows: this.config.allows });
        ping = setInterval(() => {
          // After a sleep the socket often looks open and is dead.
          if (Date.now() - lastHeard > SILENCE_MS) {
            ws.close();
            return end("lost");
          }
          this.send({ t: "ping" });
        }, PING_MS);
      };
      ws.onmessage = (e) => {
        lastHeard = Date.now();
        this.receive(e.data as string | ArrayBuffer);
      };
      ws.onerror = () => {};
      ws.onclose = (e) => {
        this.log(opened ? `disconnected (${e.code}${e.reason ? ` ${e.reason}` : ""})` : "the gateway refused the connection");
        // 4409: another companion runs with this same identity.
        end(e.code === 4401 ? "removed" : !opened || e.code === 4409 ? "refused" : "lost");
      };
    });
  }

  private send(m: CompanionMessage, ws = this.ws) {
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m));
  }

  private outlet(ch: number): Outlet {
    const ws = this.ws;
    const live = () => !!ws && this.ws === ws && this.channels.has(ch);
    return {
      data: (data, stream = STDOUT) => {
        if (live() && ws!.readyState === WebSocket.OPEN) ws!.send(encodeData(ch, data, stream) as Uint8Array<ArrayBuffer>);
      },
      closed: (end) => {
        if (!live()) return;
        this.channels.delete(ch);
        this.send({ t: "closed", ch, ...end });
      },
    };
  }

  private get buffered() {
    return this.ws?.bufferedAmount ?? 0;
  }

  private async drained() {
    while (this.ws && this.buffered > HIGH_WATER) await Bun.sleep(20);
  }

  private receive(raw: string | ArrayBuffer) {
    if (typeof raw !== "string") {
      const frame = decodeData(new Uint8Array(raw));
      if (frame) this.channels.get(frame.ch)?.write(frame.data);
      return;
    }
    const m = parseMessage<GatewayMessage>(raw);
    switch (m?.t) {
      case "open":
        return this.open(m.ch, m.spec);
      case "resize": {
        const { cols, rows } = terminalSize(m.cols, m.rows);
        return this.channels.get(m.ch)?.resize?.(cols, rows);
      }
      case "pause":
        return this.channels.get(m.ch)?.pause?.(m.pause === true);
      case "close": {
        const c = this.channels.get(m.ch);
        this.channels.delete(m.ch);
        return void (c && this.end(c));
      }
      case "call": {
        const ws = this.ws;
        return void this.call(m.method).then(
          () => this.send({ t: "result", id: m.id }, ws),
          (e) => this.send({ t: "result", id: m.id, error: (e as Error).message }, ws),
        );
      }
    }
  }

  private refuse(feature: CompanionFeature) {
    if (!this.config.allows.includes(feature)) throw new Error(`"${feature}" is not allowed on this computer (nuo-companion allow ${feature})`);
  }

  private async call(method: string) {
    this.refuse("browser");
    if (method === "browser.start") await this.o.chrome.start();
    else if (method === "browser.stop") await this.o.chrome.stop();
    else throw new Error(`unknown method ${method}`);
  }

  private end(c: Open) {
    const gone = c.close();
    if (!gone) return;
    const settled = gone.finally(() => this.ending.delete(settled));
    this.ending.add(settled);
  }

  private closeAll() {
    const open = [...this.channels.values()];
    this.channels.clear();
    for (const c of open) this.end(c);
  }

  private open(ch: number, spec: ChannelSpec) {
    try {
      const feature = CHANNEL_FEATURE[spec?.kind];
      if (!feature) throw new Error("unknown kind of channel: update the companion");
      this.refuse(feature);
      this.channels.set(ch, spec.kind === "pty" ? this.pty(this.outlet(ch), spec) : spec.kind === "cdp" ? this.cdp(this.outlet(ch)) : this.exec(this.outlet(ch), spec));
    } catch (e) {
      this.channels.delete(ch);
      this.send({ t: "closed", ch, error: (e as Error).message });
    }
  }

  private pty(out: Outlet, spec: Extract<ChannelSpec, { kind: "pty" }>): Open {
    this.log("terminal opened");
    const { cols, rows } = terminalSize(spec.cols, spec.rows);
    const held = new HeldOutput(HELD_BYTES);
    let waiting = false;
    const flush = () => {
      const rest = held.take();
      if (rest) out.data(rest);
    };
    const io = openPty({
      cols,
      rows,
      cwd: spec.cwd,
      command: this.o.shell,
      onData: (d) => {
        if (!waiting && this.buffered <= HIGH_WATER) return out.data(d);
        held.push(d);
        if (waiting) return;
        waiting = true;
        void this.drained().then(() => {
          waiting = false;
          flush();
        });
      },
      onExit: (code) => {
        flush();
        out.closed({ code });
      },
    });
    return {
      write: io.write,
      resize: io.resize,
      close: () => {
        io.close();
        return Promise.race([io.exited, Bun.sleep(KILL_GRACE_MS + 500)]);
      },
    };
  }

  private cdp(out: Outlet): Open {
    let socket: Socket | undefined;
    let ended = false;
    const early: Uint8Array[] = [];
    void this.o.chrome.port().then((port) => {
      if (ended) return;
      if (!port) return out.closed({ error: "Chrome is not running" });
      const s = tcpConnect(port, "127.0.0.1");
      socket = s;
      for (const d of early.splice(0)) s.write(d);
      s.on("data", (d: Buffer) => {
        out.data(d);
        if (this.buffered <= HIGH_WATER) return;
        s.pause();
        void this.drained().then(() => s.resume());
      });
      s.on("error", () => {});
      s.on("close", () => out.closed({}));
    });
    return {
      // Copied: the frame's buffer belongs to the message.
      write: (d) => void (socket ? socket.write(d.slice()) : early.push(d.slice())),
      close: () => {
        ended = true;
        socket?.destroy();
      },
    };
  }

  private exec(out: Outlet, spec: Extract<ChannelSpec, { kind: "exec" }>): Open {
    this.log(`command: ${programName(spec.command)}`);
    const proc = Bun.spawn([loginShell(), "-lc", spec.command], { cwd: startFolder(spec.cwd), env: shellEnv(), stdin: spec.stdin ? "pipe" : "ignore", stdout: "pipe", stderr: "pipe", detached: true });
    const signal = (s: NodeJS.Signals) => {
      try {
        process.kill(-proc.pid, s);
      } catch {
        proc.kill(s);
      }
    };
    const running = () => {
      try {
        return process.kill(-proc.pid, 0);
      } catch {
        return false;
      }
    };
    const terminate = async () => {
      signal("SIGTERM");
      const deadline = Date.now() + KILL_GRACE_MS;
      while (Date.now() < deadline) {
        if (!running()) return;
        await Bun.sleep(50);
      }
      signal("SIGKILL");
    };
    let timedOut = false;
    const timer = spec.timeoutSec
      ? setTimeout(() => {
          timedOut = true;
          void terminate();
        }, spec.timeoutSec * 1000)
      : undefined;
    let lastOutput = Date.now();
    let paused = false;
    const pump = async (stream: ReadableStream<Uint8Array>, which: number) => {
      for await (const d of stream) {
        lastOutput = Date.now();
        out.data(d, which);
        await this.drained();
        while (paused) await Bun.sleep(20);
      }
    };
    const output = Promise.all([pump(proc.stdout, STDOUT), pump(proc.stderr, STDERR)]).catch(() => {});
    void proc.exited.then(async (code) => {
      clearTimeout(timer);
      // A background child that kept the pipes would hold the command open long after its shell is gone.
      let drained = false;
      void output.then(() => (drained = true));
      lastOutput = Date.now();
      // Only the time when the output can leave counts: a slow reader still gets everything.
      for (let free = 0; !drained && free < MAX_DRAIN_MS; ) {
        await Promise.race([output, Bun.sleep(100)]);
        if (paused || this.buffered > HIGH_WATER) lastOutput = Date.now();
        else if (Date.now() - lastOutput > DRAIN_AFTER_EXIT_MS) break;
        else free += 100;
      }
      out.closed(timedOut ? { error: `timed out after ${spec.timeoutSec} s: command stopped` } : { code });
    });
    const stdin = proc.stdin as Bun.FileSink | undefined;
    return {
      write(d) {
        if (!stdin) return;
        // A command that stopped reading (`head`) closes its input: the rest goes nowhere.
        try {
          if (!d.byteLength) return void Promise.resolve(stdin.end()).catch(() => {});
          stdin.write(d.slice());
          void Promise.resolve(stdin.flush()).catch(() => {});
        } catch {}
      },
      pause: (on) => void (paused = on),
      close() {
        clearTimeout(timer);
        paused = false;
        if (proc.exitCode === null && proc.signalCode === null) return terminate();
      },
    };
  }
}

/** The end of what a terminal printed while it could not be sent, cut at a line so that it starts outside an escape sequence. */
export class HeldOutput {
  private chunks: Uint8Array[] = [];
  private bytes = 0;
  private cut = false;

  constructor(private max: number) {}

  push(d: Uint8Array) {
    // Copied: the PTY reuses its buffer.
    this.chunks.push(d.slice());
    this.bytes += d.byteLength;
    while (this.chunks.length > 1 && this.bytes - this.chunks[0]!.byteLength >= this.max) {
      this.bytes -= this.chunks.shift()!.byteLength;
      this.cut = true;
    }
  }

  take(): Uint8Array | undefined {
    if (!this.bytes) return undefined;
    const all = Buffer.concat(this.chunks);
    const from = this.cut ? all.indexOf(0x0a) + 1 : 0;
    this.chunks = [];
    this.bytes = 0;
    this.cut = false;
    return all.subarray(from);
  }
}
