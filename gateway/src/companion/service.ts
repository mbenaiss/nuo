import { randomInt } from "node:crypto";
import type { Database } from "bun:sqlite";
import { cfAccessFromEnv } from "../auth/cfaccess";
import { normalizePublicKey, sha256, verifyP256 } from "../auth/keys";
import type { AuthEventType } from "../auth/service";
import { HttpError } from "../bots/service";
import { BrowserManager, type LoginNotifier } from "../browser/manager";
import { newId, now as isoNow } from "../store/store";
import { CompanionLink, type Channel, type ChannelHandlers, type LinkSocket } from "./link";
import { CdpTunnel } from "./tunnel";
import { CHANNEL_FEATURE, COMPANION_FEATURES, companionMessage, type ChannelKind, type ChannelSpec, type CompanionFeature } from "./wire";

export const DEFAULT_TUNNEL_PORT = 9333;
export const CODE_TTL_MS = 10 * 60 * 1000;
/** Wrong codes within the life of a code before every pending one is dropped. */
export const MAX_CODE_FAILURES = 10;
const MAX_COMPANIONS = 8;
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export interface Companion {
  id: string;
  name: string;
  platform?: string;
  online: boolean;
  createdAt: string;
  lastSeenAt?: string;
  /** What the user turned on in the app; everything is off after pairing. */
  access: Record<CompanionFeature, boolean>;
  /** What the Mac itself accepts; known while it is online. */
  allows?: CompanionFeature[];
}

interface Row {
  id: string;
  name: string;
  public_key: string;
  platform: string | null;
  slot: number;
  browser: number;
  terminal: number;
  commands: number;
  created_at: string;
  last_seen_at: string | null;
}

export interface CompanionOptions {
  /** NUO_TERMINAL_REMOTE=1: terminals also open from outside the home network and the VPN. */
  terminalsRemote?: boolean;
  /** Tests replace the login shell of the gateway's own terminals. */
  shell?: string[];
  /** First loopback port of the browser tunnels, one per companion (NUO_COMPANION_CDP_PORT). */
  tunnelPort?: number;
  now?: () => number;
}

export interface CompanionDeps {
  db: Database;
  audit: (type: AuthEventType, ok: boolean, info: { ip?: string; deviceId?: string; deviceName?: string; detail?: string }) => void;
  /** Tells every device of the owner: a new way into one of their machines is never silent. */
  paired: (name: string) => void;
  loginNeeded: (companion: { id: string; name: string }) => LoginNotifier;
  /** The bots' instructions name the Macs they can use. */
  changed: () => void;
}

/** The owner's other computers: pairing, what each may be used for, and the links of those that are connected. */
export class Companions {
  private links = new Map<string, CompanionLink>();
  private codes = new Map<string, number>();
  private failures = 0;
  private browsers = new Map<string, { manager: BrowserManager; tunnel: CdpTunnel }>();
  private readonly now: () => number;

  constructor(
    private d: CompanionDeps,
    private o: CompanionOptions = {},
  ) {
    this.now = o.now ?? Date.now;
  }

  // Pairing

  createCode(): { code: string; expiresAt: string } {
    this.dropExpiredCodes();
    let code = "";
    for (let i = 0; i < 10; i++) code += CODE_ALPHABET[randomInt(0, CODE_ALPHABET.length)];
    const expires = this.now() + CODE_TTL_MS;
    this.codes.clear();
    this.failures = 0;
    this.codes.set(sha256(code), expires);
    return { code: `${code.slice(0, 5)}-${code.slice(5)}`, expiresAt: new Date(expires).toISOString() };
  }

  pair(b: Record<string, unknown>, ip: string): { id: string; name: string } {
    this.dropExpiredCodes();
    const name = (typeof b.name === "string" ? b.name.replace(/[\x00-\x1f\x7f]/g, " ").trim().slice(0, 60) : "") || "Mac";
    const hash = sha256(String(b.code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, ""));
    if (!this.codes.has(hash)) {
      if (++this.failures >= MAX_CODE_FAILURES) this.codes.clear();
      this.d.audit("companion_pair", false, { ip, deviceName: name, detail: "wrong or expired code" });
      throw new HttpError(401, "wrong or expired code");
    }
    let key: string;
    try {
      key = normalizePublicKey(String(b.publicKey ?? ""));
    } catch {
      throw new HttpError(400, "publicKey must be a P-256 public key (base64 SPKI)");
    }
    const rows = this.rows();
    if (rows.length >= MAX_COMPANIONS) throw new HttpError(409, `${MAX_COMPANIONS} computers at most: remove one first`);
    this.codes.delete(hash);
    const used = new Set(rows.map((r) => r.slot));
    let slot = 0;
    while (used.has(slot)) slot++;
    const id = newId();
    this.d.db.query("INSERT INTO companions (id, name, public_key, slot, created_at) VALUES (?, ?, ?, ?, ?)").run(id, name, key, slot, isoNow());
    this.d.audit("companion_pair", true, { ip, deviceName: name });
    this.d.paired(name);
    return { id, name };
  }

  private dropExpiredCodes() {
    for (const [h, exp] of this.codes) if (exp < this.now()) this.codes.delete(h);
  }

  // Registry

  private rows(): Row[] {
    return this.d.db.query("SELECT * FROM companions ORDER BY created_at, slot").all() as Row[];
  }

  private row(id: string): Row {
    const r = this.d.db.query("SELECT * FROM companions WHERE id = ?").get(id) as Row | null;
    if (!r) throw new HttpError(404, "computer not found");
    return r;
  }

  private view(r: Row): Companion {
    const link = this.links.get(r.id);
    return {
      id: r.id,
      name: r.name,
      ...(r.platform ? { platform: r.platform } : {}),
      online: !!link,
      createdAt: r.created_at,
      ...(r.last_seen_at ? { lastSeenAt: r.last_seen_at } : {}),
      access: { browser: !!r.browser, terminal: !!r.terminal, commands: !!r.commands },
      ...(link ? { allows: [...link.allows] } : {}),
    };
  }

  list(): Companion[] {
    return this.rows().map((r) => this.view(r));
  }

  get(id: string): Companion {
    return this.view(this.row(id));
  }

  /** By id or name, or the only one: what an agent's command line means by `--mac`. */
  resolve(ref: unknown): Companion {
    const all = this.list();
    if (typeof ref === "string" && ref) {
      const found = all.find((c) => c.id === ref) ?? all.find((c) => c.name.toLowerCase() === ref.toLowerCase());
      if (!found) throw new HttpError(404, `no computer named "${ref.slice(0, 60)}"`);
      return found;
    }
    if (!all.length) throw new HttpError(404, "no computer is paired: the user adds one in the Nuo app, Settings > Computers");
    if (all.length > 1) throw new HttpError(400, `several computers are paired, name one: ${all.map((c) => c.name).join(", ")}`);
    return all[0]!;
  }

  update(id: string, b: Record<string, unknown>, by: { ip: string; deviceId: string; deviceName: string }): Companion {
    const r = this.row(id);
    if (b.name !== undefined) {
      const name = typeof b.name === "string" ? b.name.replace(/[\x00-\x1f\x7f]/g, " ").trim().slice(0, 60) : "";
      if (!name) throw new HttpError(400, "name must not be empty");
      this.d.db.query("UPDATE companions SET name = ? WHERE id = ?").run(name, id);
    }
    const changes: string[] = [];
    for (const f of COMPANION_FEATURES) {
      const v = b[f];
      if (v === undefined) continue;
      if (typeof v !== "boolean") throw new HttpError(400, `${f} must be a boolean`);
      if (v === !!r[f]) continue;
      this.d.db.query(`UPDATE companions SET ${f} = ? WHERE id = ?`).run(v ? 1 : 0, id);
      changes.push(`${f} ${v ? "on" : "off"}`);
      if (!v) this.turnedOff(id, f);
    }
    if (changes.length) this.d.audit("companion_access", true, { ...by, detail: `${r.name}: ${changes.join(", ")}` });
    this.d.changed();
    return this.get(id);
  }

  private turnedOff(id: string, f: CompanionFeature) {
    const link = this.links.get(id);
    for (const [kind, feature] of Object.entries(CHANNEL_FEATURE)) if (feature === f) link?.closeKind(kind as ChannelKind);
    if (f !== "browser") return;
    this.closeBrowser(id);
    void link?.call("browser.stop").catch(() => {});
  }

  remove(id: string, by: { ip: string; deviceId: string; deviceName: string }) {
    const r = this.row(id);
    this.d.db.query("DELETE FROM companions WHERE id = ?").run(id);
    this.closeBrowser(id);
    const link = this.links.get(id);
    this.links.delete(id);
    link?.disconnect(4401, "removed");
    this.d.audit("companion_remove", true, { ...by, detail: r.name });
    this.d.changed();
  }

  // Links

  /** The id of the companion whose key signed this fresh nonce; `takeNonce` spends it. */
  authenticate(headers: Headers, takeNonce: (nonce: unknown) => boolean, ip: string): string | undefined {
    const id = headers.get("x-nuo-companion") ?? "";
    const nonce = headers.get("x-nuo-nonce");
    const signature = headers.get("x-nuo-signature");
    const r = this.d.db.query("SELECT * FROM companions WHERE id = ?").get(id) as Row | null;
    if (takeNonce(nonce) && r && signature && verifyP256(r.public_key, companionMessage(id, nonce!), signature)) return id;
    this.d.audit("companion_connect", false, { ip, deviceName: r?.name, detail: r ? "invalid signature" : "unknown computer" });
    return undefined;
  }

  connect(id: string, socket: LinkSocket): CompanionLink {
    // The Mac that comes back from sleep dials again before its old socket is known to be dead.
    this.links.get(id)?.disconnect(4409, "replaced by a newer connection");
    const link: CompanionLink = new CompanionLink(socket, () => {
      this.d.db.query("UPDATE companions SET platform = ?, last_seen_at = ? WHERE id = ?").run(link.platform, isoNow(), id);
    });
    this.links.set(id, link);
    return link;
  }

  disconnected(id: string, link: CompanionLink) {
    link.shutdown();
    if (this.links.get(id) !== link) return;
    this.links.delete(id);
    this.d.db.query("UPDATE companions SET last_seen_at = ? WHERE id = ?").run(isoNow(), id);
  }

  /** The link of a companion that may be used for `feature` now, or the reason it may not. */
  private linkFor(id: string, feature: CompanionFeature): CompanionLink {
    const r = this.row(id);
    if (!r[feature]) throw new HttpError(409, `"${feature}" is off for ${r.name}: the user turns it on in the Nuo app, Settings > Computers`);
    const link = this.links.get(id);
    if (!link) throw new HttpError(503, `${r.name} is offline: it may be asleep, or its Nuo companion stopped`);
    if (!link.allows.has(feature)) throw new HttpError(409, `${r.name} refuses "${feature}" in its own companion settings`);
    return link;
  }

  open(id: string, spec: ChannelSpec, handlers: ChannelHandlers): Channel {
    return this.linkFor(id, CHANNEL_FEATURE[spec.kind]).open(spec, handlers);
  }

  // Browser

  /** The browser of that Mac, driven like the gateway's own; its window also shows on the Mac. */
  async browser(id: string): Promise<BrowserManager> {
    this.linkFor(id, "browser");
    const existing = this.browsers.get(id);
    if (existing) return existing.manager;
    const r = this.row(id);
    const port = (this.o.tunnelPort ?? DEFAULT_TUNNEL_PORT) + r.slot;
    const tunnel = new CdpTunnel(port, () => {
      try {
        return this.linkFor(id, "browser");
      } catch {
        return undefined;
      }
    });
    const manager = new BrowserManager(
      {
        cdpPort: port,
        // The user may be using that window: only they close it.
        idleMs: 0,
        backend: {
          start: () => this.linkFor(id, "browser").call("browser.start"),
          stop: () => this.linkFor(id, "browser").call("browser.stop"),
        },
      },
      this.d.loginNeeded({ id, name: r.name }),
    );
    this.browsers.set(id, { manager, tunnel });
    try {
      await tunnel.listen();
    } catch (e) {
      this.browsers.delete(id);
      throw new HttpError(503, `port ${port} is not free on the gateway: ${(e as Error).message}`);
    }
    manager.start();
    return manager;
  }

  /** The browser a viewer is about to stream, opened by `browser` just before. */
  openedBrowser(id: string | undefined): BrowserManager | undefined {
    return id ? this.browsers.get(id)?.manager : undefined;
  }

  private closeBrowser(id: string) {
    const b = this.browsers.get(id);
    this.browsers.delete(id);
    b?.manager.close();
    b?.tunnel.close();
  }

  close() {
    for (const id of [...this.browsers.keys()]) this.closeBrowser(id);
    for (const link of this.links.values()) link.disconnect(1001, "server shutting down");
    this.links.clear();
  }
}

export function companionOptionsFromEnv(env: Record<string, string | undefined> = process.env): CompanionOptions {
  let terminalsRemote = env.NUO_TERMINAL_REMOTE === "1";
  // A shell from the internet is not left to the tunnel's settings alone: the gateway itself checks that each request
  // passed Cloudflare Access, or terminals stay home.
  if (terminalsRemote && !cfAccessFromEnv(env)) {
    console.warn("[nuo] NUO_TERMINAL_REMOTE=1 is ignored: set NUO_CF_ACCESS_TEAM and NUO_CF_ACCESS_AUD first, so that the gateway checks Cloudflare Access itself (docs/companion.md)");
    terminalsRemote = false;
  }
  return { tunnelPort: Number(env.NUO_COMPANION_CDP_PORT) || undefined, terminalsRemote };
}
