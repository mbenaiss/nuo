import type { Store } from "../store/store";
import { HttpError } from "../bots/service";
import { CALLER_HEADER } from "../mcp/overview-tools";

const DAYS_DEFAULT = 14;
const DAYS_MAX = 90;
const CONVERSATIONS_MAX = 15;
const MESSAGES_PER_CONVERSATION = 24;
const MESSAGE_CHARS = 700;
const TOTAL_CHARS = 30_000;

export interface RecentConversation {
  id: string;
  title: string;
  updatedAt: string;
  messages: { role: "user" | "assistant"; text: string; createdAt: string }[];
}

/**
 * What the memory review reads: the bot's own conversations of the last days, newest first, clipped. Background task
 * conversations are left out, and only the bot's own session may ask: the local token is shared by every bot.
 */
export function recentConversations(store: Store, botId: string, url: URL, req: Request, local: boolean): { conversations: RecentConversation[] } {
  if (local) {
    const caller = req.headers.get(CALLER_HEADER);
    if (!caller || store.conversation(caller)?.botId !== botId) throw new HttpError(403, "a bot reads only its own conversations");
  }
  const asked = Number(url.searchParams.get("days"));
  const days = Number.isFinite(asked) && asked >= 1 ? Math.min(Math.floor(asked), DAYS_MAX) : DAYS_DEFAULT;
  const since = Date.now() - days * 86_400_000;
  const background = store.backgroundConversationIds();
  const out: RecentConversation[] = [];
  let budget = TOTAL_CHARS;
  for (const c of store.conversations(botId)) {
    if (out.length >= CONVERSATIONS_MAX || budget <= 0) break;
    if (background.has(c.id) || Date.parse(c.updatedAt) < since) continue;
    const messages = store
      .messages(c.id)
      .filter((m) => m.text.trim())
      .slice(-MESSAGES_PER_CONVERSATION)
      .map((m) => ({ role: m.role, text: m.text.length > MESSAGE_CHARS ? `${m.text.slice(0, MESSAGE_CHARS - 1)}…` : m.text, createdAt: m.createdAt }));
    const size = messages.reduce((n, m) => n + m.text.length, 0);
    if (!messages.length) continue;
    budget -= size;
    out.push({ id: c.id, title: c.title, updatedAt: c.updatedAt, messages });
  }
  return { conversations: out };
}
