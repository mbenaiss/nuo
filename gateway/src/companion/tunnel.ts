import { createServer, type Server, type Socket } from "node:net";
import type { Channel, CompanionLink } from "./link";

/** Above this much waiting to leave for the companion, the local connection is read no further. */
const HIGH_WATER = 1024 * 1024;
const RETRY_MS = 20;

/**
 * A loopback port of the gateway that reaches the DevTools port of the companion's Chrome: the live view, and
 * `playwright-cli attach --cdp`, work on the Mac's browser as on the gateway's own.
 */
export class CdpTunnel {
  private server?: Server;
  private sockets = new Set<Socket>();

  constructor(
    readonly port: number,
    private link: () => CompanionLink | undefined,
  ) {}

  async listen(): Promise<void> {
    if (this.server) return;
    const server = createServer((s) => this.accept(s));
    this.server = server;
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(this.port, "127.0.0.1", resolve);
    }).catch((e) => {
      this.server = undefined;
      throw e;
    });
    server.on("error", (e) => console.warn(`[companion] tunnel ${this.port}: ${e.message}`));
  }

  close() {
    this.server?.close();
    this.server = undefined;
    for (const s of this.sockets) s.destroy();
    this.sockets.clear();
  }

  private accept(socket: Socket) {
    const link = this.link();
    if (!link) return void socket.destroy();
    this.sockets.add(socket);
    let channel: Channel;
    try {
      channel = link.open({ kind: "cdp" }, { onData: (d) => void (socket.destroyed || socket.write(d)), onClose: () => void socket.end() });
    } catch {
      this.sockets.delete(socket);
      return void socket.destroy();
    }
    const resume = () => {
      if (socket.destroyed) return;
      if (link.buffered > HIGH_WATER) setTimeout(resume, RETRY_MS);
      else socket.resume();
    };
    socket.on("data", (d: Buffer) => {
      channel.write(d);
      if (link.buffered <= HIGH_WATER) return;
      socket.pause();
      setTimeout(resume, RETRY_MS);
    });
    socket.on("error", () => {});
    socket.on("close", () => {
      this.sockets.delete(socket);
      channel.close();
    });
  }
}
