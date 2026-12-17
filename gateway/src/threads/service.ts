import type { Database } from "bun:sqlite";
import { NOTICE_PREFIX } from "../agents/context";
import { HttpError } from "../bots/service";
import { parseFolder } from "../device/folder";
import type { ActiveTurn, Conversation, ConversationStats, ConversationTurn, PromptFolder, ServerEvent } from "../protocol";
import type { Hub } from "../runner/hub";
import type { PromptRecord, ThreadHooks } from "../runner/runner";
import { now, type Store, type StoredConversation } from "../store/store";
import { head } from "../text";
import type { TitleWriter } from "./titles";

const ERROR_MAX = 300;
const QUESTION = /^[ \t]*::question\s*\{/m;
export const MANUAL_TITLE_MAX = 120;
/** A first answer may fail or be a question back: the next ones get a chance, later the subject is known by its title. */
const TITLE_ATTEMPTS = 3;
/** Several things change at once around a turn: the apps get one event for them. */
const NOTIFY_MS = 30;

type TitleSource = "first" | "auto" | "user";

interface Row {
  conversation_id: string;
  title_source: TitleSource | null;
  pinned_at: string | null;
  archived_at: string | null;
  unread_message: string | null;
  turn_message: string | null;
  turn_state: "running" | ConversationTurn["stopReason"] | null;
  turn_ended: string | null;
  turn_error: string | null;
  turn_asks: number;
  folder: string | null;
}

type TurnFields = Pick<Row, "turn_message" | "turn_state" | "turn_ended" | "turn_error" | "turn_asks">;
const NO_TURN: TurnFields = { turn_message: null, turn_state: null, turn_ended: null, turn_error: null, turn_asks: 0 };

/** What the runner knows of a conversation at this instant. */
export interface LiveThreads {
  activeTurn(conversationId: string): ActiveTurn | undefined;
  /** Messages waiting for the running turn (or a compaction) to end. */
  waiting(conversationId: string): number;
  /** The gateway is stopping and will start this turn again. */
  isCut(conversationId: string): boolean;
}

export interface ThreadsDeps {
  store: Store;
  hub: Hub;
  live: LiveThreads;
  titles?: TitleWriter;
  mask?: (text: string) => string;
  projects?: { of(conversationId: string): string | undefined; all(): Map<string, string>; move(conversationId: string, projectId: unknown): void };
}

const THREAD_FIELDS = new Set(["title", "pinned", "archived", "unread", "projectId"]);

/**
 * What a list of conversations shows beyond their title: how the last turn ended, whether its answer was read, pins,
 * archives, the folder. Kept here so every device of the profile agrees and a restart loses nothing; fed by the events
 * the runner broadcasts, so it says exactly what the apps saw. For the paired apps only: never the narrow tokens.
 */
export class Threads implements ThreadHooks {
  private db: Database;
  private errors = new Map<string, string>();
  /** Conversations another bot is asking: that bot reads the answer, it does not wait for the user. */
  private forBots = new Set<string>();
  /** How the conversation stood before the turn that runs: a compaction, which says nothing of it, puts it back. */
  private before = new Map<string, TurnFields>();
  /** Told to the apps, which then list them until they hear otherwise. */
  private told = new Set<string>();
  private pending = new Map<string, Timer>();
  private stopped = false;

  constructor(private d: ThreadsDeps) {
    this.db = d.store.db;
    // A turn still marked as running here was cut by a crash: a clean stop writes how each turn ended.
    this.db
      .query("UPDATE threads SET turn_state = 'interrupted', turn_ended = ?, unread_message = COALESCE(unread_message, turn_message) WHERE turn_state = 'running'")
      .run(now());
    d.hub.observe((e) => this.observe(e));
  }

  // Reading

  /** The conversation as the paired app gets it, in lists and in the `conversation` event. */
  view(c: StoredConversation, row = this.row(c.id), projectId = this.d.projects?.of(c.id)): Conversation {
    const { agentId, agentSessionId, agentSessions, ...base } = c;
    const activeTurn = this.d.live.activeTurn(c.id);
    const waiting = this.d.live.waiting(c.id);
    return {
      ...base,
      ...(activeTurn ? { activeTurn } : {}),
      unread: !!row?.unread_message,
      ...(row?.pinned_at ? { pinnedAt: row.pinned_at } : {}),
      ...(row?.archived_at ? { archivedAt: row.archived_at } : {}),
      ...(row ? this.lastTurn(row) : {}),
      ...(row?.folder ? { folder: JSON.parse(row.folder) as PromptFolder } : {}),
      ...(waiting ? { waiting } : {}),
      ...(projectId ? { projectId } : {}),
    };
  }

  views(list: StoredConversation[]): Conversation[] {
    const rows = this.rows();
    const projects = this.d.projects?.all();
    return list.map((c) => this.view(c, rows.get(c.id), projects?.get(c.id)));
  }

  archived(): Set<string> {
    return new Set((this.db.query("SELECT conversation_id AS id FROM threads WHERE archived_at IS NOT NULL").all() as { id: string }[]).map((r) => r.id));
  }

  stats(conversationId: string): ConversationStats {
    const r = this.db
      .query("SELECT COUNT(*) AS messages, COALESCE(SUM(duration_ms), 0) AS worked FROM messages WHERE conversation_id = ? AND NOT (role = 'assistant' AND substr(text, 1, ?) = ?)")
      .get(conversationId, NOTICE_PREFIX.length, NOTICE_PREFIX) as { messages: number; worked: number };
    return { messages: r.messages, workedMs: r.worked };
  }

  private row(id: string): Row | undefined {
    return (this.db.query("SELECT * FROM threads WHERE conversation_id = ?").get(id) as Row | null) ?? undefined;
  }

  private rows(): Map<string, Row> {
    return new Map((this.db.query("SELECT * FROM threads").all() as Row[]).map((r) => [r.conversation_id, r]));
  }

  private lastTurn(r: Row): { lastTurn?: ConversationTurn } {
    if (!r.turn_state || r.turn_state === "running" || !r.turn_message || !r.turn_ended) return {};
    return { lastTurn: { messageId: r.turn_message, stopReason: r.turn_state, endedAt: r.turn_ended, ...(r.turn_error ? { error: r.turn_error } : {}), ...(r.turn_asks ? { asks: true } : {}) } };
  }

  // Changes asked by the app

  update(c: StoredConversation, body: Record<string, unknown>): Conversation {
    const keys = Object.keys(body).filter((k) => THREAD_FIELDS.has(k));
    if (!keys.length) throw new HttpError(400, "title, pinned, archived, unread or projectId required");
    for (const k of keys) if (k !== "title" && k !== "projectId" && typeof body[k] !== "boolean") throw new HttpError(400, `${k} must be a boolean`);
    if (body.projectId !== undefined && body.projectId !== null && typeof body.projectId !== "string") throw new HttpError(400, "projectId must be the id of a project, or null");
    // A project's conversations are listed with it, and read by its other conversations' bots.
    if (c.secret && typeof body.projectId === "string") throw new HttpError(400, "a secret conversation goes in no project");
    const title = keys.includes("title") ? manualTitle(body.title) : undefined;
    const at = now();
    this.db.transaction(() => {
      if (title !== undefined) {
        this.db.query("UPDATE conversations SET title = ? WHERE id = ?").run(title, c.id);
        this.set(c.id, { title_source: "user" });
      }
      const row = this.row(c.id);
      if (body.pinned !== undefined) this.set(c.id, { pinned_at: body.pinned ? (row?.pinned_at ?? at) : null });
      // What is put away is dealt with: it neither stays on top nor waits to be read.
      if (body.archived !== undefined) this.set(c.id, body.archived ? { archived_at: row?.archived_at ?? at, pinned_at: null, unread_message: null } : { archived_at: null });
      if (body.projectId !== undefined) this.d.projects?.move(c.id, body.projectId);
      if (body.unread !== undefined) this.set(c.id, { unread_message: body.unread ? (row?.unread_message ?? this.lastAnswer(c.id) ?? null) : null });
    })();
    this.changed(c.id);
    return this.view(this.d.store.conversation(c.id)!);
  }

  /** Every conversation, or these ones. */
  markRead(ids?: string[]) {
    const unread = (this.db.query("SELECT conversation_id AS id FROM threads WHERE unread_message IS NOT NULL").all() as { id: string }[]).map((r) => r.id);
    const wanted = ids && new Set(ids);
    for (const id of unread) {
      if (wanted && !wanted.has(id)) continue;
      this.set(id, { unread_message: null });
      this.changed(id);
    }
  }

  deleted(conversationId: string) {
    clearTimeout(this.pending.get(conversationId));
    this.pending.delete(conversationId);
    this.told.delete(conversationId);
    this.d.hub.toApps({ type: "conversation.deleted", conversationId });
  }

  private lastAnswer(id: string): string | undefined {
    return (this.db.query("SELECT id FROM messages WHERE conversation_id = ? AND role = 'assistant' ORDER BY rowid DESC LIMIT 1").get(id) as { id: string } | null)?.id;
  }

  // What the runner tells

  keepsTitle(conversationId: string): boolean {
    return this.row(conversationId)?.title_source === "user";
  }

  prompted(p: PromptRecord) {
    const folder = p.byUser ? parseFolder(p.folder) : undefined;
    this.set(p.conversationId, {
      ...(p.titled ? { title_source: "first" } : {}),
      // Someone who answers has read what came before, and works in the conversation again.
      ...(p.byUser ? { unread_message: null, archived_at: null } : {}),
      ...(folder ? { folder: JSON.stringify(folder) } : {}),
    });
    this.changed(p.conversationId);
  }

  askedByBot(conversationId: string, asked: boolean) {
    if (asked) this.forBots.add(conversationId);
    else this.forBots.delete(conversationId);
  }

  changed(conversationId: string) {
    if (this.stopped || this.pending.has(conversationId)) return;
    this.pending.set(
      conversationId,
      setTimeout(() => {
        this.pending.delete(conversationId);
        const c = this.d.store.conversation(conversationId);
        // A secret conversation is on no list: the app that opened it holds it alone, and caches no list with it.
        if (!c || c.secret) return;
        // A scheduled run that found nothing leaves its conversation empty, and the lists without it.
        if (this.d.store.backgroundConversationIds().has(conversationId)) return void (this.told.has(conversationId) && this.deleted(conversationId));
        this.told.add(conversationId);
        this.d.hub.toApps({ type: "conversation", conversation: this.view(c) });
      }, NOTIFY_MS),
    );
  }

  private observe(e: ServerEvent) {
    switch (e.type) {
      case "message.start": {
        this.errors.delete(e.conversationId);
        const { turn_message, turn_state, turn_ended, turn_error, turn_asks } = this.row(e.conversationId) ?? { ...NO_TURN };
        this.before.set(e.conversationId, { turn_message, turn_state, turn_ended, turn_error, turn_asks });
        this.set(e.conversationId, { turn_message: e.messageId, turn_state: "running", turn_ended: null, turn_error: null, turn_asks: 0 });
        return this.changed(e.conversationId);
      }
      case "error":
        if (e.conversationId) this.errors.set(e.conversationId, e.message);
        return;
      case "message.end":
        return this.ended(e);
      case "notification": {
        // The alert is a message of that conversation now: the last one.
        const message = e.conversationId ? this.lastAnswer(e.conversationId) : undefined;
        if (!e.conversationId || !message) return;
        this.set(e.conversationId, { unread_message: this.row(e.conversationId)?.unread_message ?? message });
        return this.changed(e.conversationId);
      }
      case "context":
        return this.changed(e.conversationId);
    }
  }

  private ended(e: Extract<ServerEvent, { type: "message.end" }>) {
    const { conversationId, messageId } = e;
    const error = this.errors.get(conversationId);
    this.errors.delete(conversationId);
    const asked = this.forBots.has(conversationId);
    const before = this.before.get(conversationId) ?? NO_TURN;
    this.before.delete(conversationId);
    const text = (this.db.query("SELECT text FROM messages WHERE id = ?").get(messageId) as { text: string } | null)?.text ?? "";
    if (text.startsWith(NOTICE_PREFIX)) {
      // A compaction: nothing to read, and nothing that says how the conversation went.
      this.set(conversationId, before);
      return this.changed(conversationId);
    }
    const stopReason: ConversationTurn["stopReason"] = e.stopReason !== "end_turn" && this.d.live.isCut(conversationId) ? "interrupted" : e.stopReason;
    const unread = !asked && stopReason !== "cancelled";
    const shown = stopReason === "error" && error ? head((this.d.mask ? this.d.mask(error) : error).replace(/\s+/g, " ").trim(), ERROR_MAX) : null;
    this.set(conversationId, {
      turn_message: messageId,
      turn_state: stopReason,
      turn_ended: now(),
      turn_error: shown,
      turn_asks: stopReason === "end_turn" && !asked && QUESTION.test(text) ? 1 : 0,
      ...(unread ? { unread_message: this.row(conversationId)?.unread_message ?? messageId } : {}),
    });
    this.changed(conversationId);
    if (stopReason === "end_turn") void this.title(conversationId, messageId);
  }

  // Titles

  private async title(conversationId: string, messageId: string) {
    const { store, titles } = this.d;
    if (!titles || this.row(conversationId)?.title_source !== "first") return;
    const conv = store.conversation(conversationId);
    const bot = conv && store.bot(conv.botId);
    const config = conv?.useDraft ? (bot?.draft ?? bot?.published?.config) : bot?.published?.config;
    // A secret conversation's words go to no other session, a title's included.
    if (!conv || conv.secret || !config || !titles.can(conv.agent ?? config.agent)) return;
    const messages = store.messages(conversationId);
    const questions = messages.filter((m) => m.role === "user");
    const answer = messages.find((m) => m.id === messageId)?.text;
    if (!questions.length || questions.length > TITLE_ATTEMPTS || !answer?.trim()) return;
    const title = await titles.write({ agent: conv.agent ?? config.agent, question: questions[0]!.text, answer, ...(config.language ? { language: config.language } : {}) });
    if (!title || this.stopped) return;
    // Renamed by hand while the model wrote: that title stays.
    const renamed = this.db
      .query("UPDATE conversations SET title = ? WHERE id = ? AND EXISTS (SELECT 1 FROM threads WHERE conversation_id = conversations.id AND title_source = 'first')")
      .run(title, conversationId).changes;
    if (!renamed) return;
    this.set(conversationId, { title_source: "auto" });
    this.changed(conversationId);
  }

  async stop() {
    this.stopped = true;
    for (const timer of this.pending.values()) clearTimeout(timer);
    this.pending.clear();
    await this.d.titles?.stop();
  }

  /** None of these touches `updated_at`: reading or pinning a conversation is not activity in it. */
  private set(id: string, fields: Partial<Omit<Row, "conversation_id">>) {
    const cols = Object.entries(fields).filter(([, v]) => v !== undefined) as [string, string | number | null][];
    if (!cols.length) return;
    const names = cols.map(([k]) => k);
    this.db
      .query(
        `INSERT INTO threads (conversation_id, ${names.join(", ")}) SELECT id, ${names.map(() => "?").join(", ")} FROM conversations WHERE id = ?
         ON CONFLICT (conversation_id) DO UPDATE SET ${names.map((n) => `${n} = excluded.${n}`).join(", ")}`,
      )
      .run(...cols.map(([, v]) => v), id);
  }
}

function manualTitle(raw: unknown): string {
  const title = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim() : "";
  if (!title) throw new HttpError(400, "title must not be empty");
  if (title.length > MANUAL_TITLE_MAX) throw new HttpError(400, `title must be ${MANUAL_TITLE_MAX} characters at most`);
  return title;
}
