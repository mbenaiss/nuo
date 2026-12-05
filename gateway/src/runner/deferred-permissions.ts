import type { Database } from "bun:sqlite";
import type { PermissionOption, PermissionRequest, ToolRule } from "../protocol";
import type { RelayToolCall } from "../relay/whitelist";

/** Permission cards nobody answered in time: the call was refused, the card stays answerable (src/runner/runner.ts). */
export const deferredPermissionsMigration = `
  CREATE TABLE deferred_permissions (
    request_id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    options TEXT NOT NULL,
    tool TEXT,
    remember TEXT,
    untrusted INTEGER NOT NULL DEFAULT 0,
    asked_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );
  CREATE INDEX deferred_permissions_conversation ON deferred_permissions (conversation_id, asked_at);
`;

export interface DeferredPermission {
  requestId: string;
  conversationId: string;
  title: string;
  /** The once options only: the agent's own « always » lasted the session whose call was refused. */
  options: PermissionOption[];
  /** The call as the agent asked it, to tell it later what was decided and let that same call through once. */
  tool?: RelayToolCall;
  /** What the card may remember for its tool, on which bot, as offered when it was asked. */
  remember?: { botId: string; key: string; rules: ToolRule[] };
  /** Asked by work the owner did not prompt in the app (a mail, a webhook): the turn it starts stays so. */
  untrusted: boolean;
  askedAt: string;
  expiresAt: string;
}

interface Row {
  request_id: string;
  conversation_id: string;
  title: string;
  options: string;
  tool: string | null;
  remember: string | null;
  untrusted: number;
  asked_at: string;
  expires_at: string;
}

function fromRow(r: Row): DeferredPermission {
  return {
    requestId: r.request_id,
    conversationId: r.conversation_id,
    title: r.title,
    options: JSON.parse(r.options),
    ...(r.tool ? { tool: JSON.parse(r.tool) } : {}),
    ...(r.remember ? { remember: JSON.parse(r.remember) } : {}),
    untrusted: r.untrusted === 1,
    askedAt: r.asked_at,
    expiresAt: r.expires_at,
  };
}

/** As the apps get it: a `permission.request` with `deferred` and the time it was first asked. */
export function deferredRequest(d: DeferredPermission): PermissionRequest {
  return {
    requestId: d.requestId,
    title: d.title,
    options: d.options,
    ...(d.remember ? { tool: d.remember.key, rules: d.remember.rules } : {}),
    deferred: true,
    askedAt: d.askedAt,
  };
}

export class DeferredPermissions {
  constructor(
    private db: Database,
    private now: () => number = Date.now,
  ) {}

  add(d: DeferredPermission) {
    this.db
      .query(
        `INSERT OR REPLACE INTO deferred_permissions (request_id, conversation_id, title, options, tool, remember, untrusted, asked_at, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        d.requestId,
        d.conversationId,
        d.title,
        JSON.stringify(d.options),
        d.tool ? JSON.stringify(d.tool) : null,
        d.remember ? JSON.stringify(d.remember) : null,
        d.untrusted ? 1 : 0,
        d.askedAt,
        d.expiresAt,
      );
  }

  get(requestId: string): DeferredPermission | undefined {
    this.dropExpired();
    const r = this.db.query("SELECT * FROM deferred_permissions WHERE request_id = ?").get(requestId) as Row | null;
    return r ? fromRow(r) : undefined;
  }

  /** Oldest first; every conversation when none is given. */
  list(conversationId?: string): DeferredPermission[] {
    this.dropExpired();
    const rows = conversationId
      ? this.db.query("SELECT * FROM deferred_permissions WHERE conversation_id = ? ORDER BY asked_at, rowid").all(conversationId)
      : this.db.query("SELECT * FROM deferred_permissions ORDER BY asked_at, rowid").all();
    return (rows as Row[]).map(fromRow);
  }

  /** True for the caller that took it: two devices may answer the same card. */
  take(requestId: string): boolean {
    return this.db.query("DELETE FROM deferred_permissions WHERE request_id = ?").run(requestId).changes > 0;
  }

  dropExpired() {
    this.db.query("DELETE FROM deferred_permissions WHERE expires_at <= ?").run(new Date(this.now()).toISOString());
  }
}
