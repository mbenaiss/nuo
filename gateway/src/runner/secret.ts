import type { Message } from "../protocol";
import type { StoredConversation } from "../store/store";

/**
 * Secret conversations: the bot works without its memory (src/bots/instructions.ts, SECRET_GUIDE), nothing lists,
 * searches or reviews them, and what they leave is erased when the app leaves them, after an hour without a message,
 * or at the next start of the gateway: the messages (src/store/store.ts, eraseConversation), the attached files, the
 * media they point to, and the agent's own session files (AgentRuntime.forget).
 */
export const SECRET_IDLE_MS = 60 * 60 * 1000;
export const SECRET_TITLE = "Conversation secrète";

/** Where the files attached in a secret conversation go, under the bot's attachments folder: erased with it. */
export const secretAttachmentsFolder = (conversationId: string) => `secret-${conversationId}`;

const MEDIA_REF = /\/api\/media\/([A-Za-z0-9_-]{1,128}\.[a-z0-9]{1,8})/g;

/** The media files the messages point to: attachments, pictures from tools, the bot's artifacts. */
export function mediaIds(messages: Message[]): string[] {
  const ids = new Set<string>();
  for (const m of JSON.stringify(messages).matchAll(MEDIA_REF)) ids.add(m[1]!);
  return [...ids];
}

/** Per agent, the native sessions the conversation ran (the relay's included), as the agent named them. */
export function nativeSessions(conv: StoredConversation): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const add = (agent: string, id: string | undefined) => {
    if (!id) return;
    const list = out.get(agent) ?? [];
    if (!list.includes(id)) list.push(id);
    out.set(agent, list);
  };
  for (const [key, s] of Object.entries(conv.agentSessions ?? {})) add(key.split(":")[0]!, s?.sessionId);
  if (conv.agentId) add(conv.agentId, conv.agentSessionId);
  return out;
}

/** A secret conversation shows none of its words outside the app: not on the lock screen, nor in a push. */
export function shownOutside(conv: Pick<StoredConversation, "secret"> | undefined, text: string): string {
  return conv?.secret ? "" : text;
}
