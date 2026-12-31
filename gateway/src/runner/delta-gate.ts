import type { ServerEvent } from "../protocol";

type Delta = Extract<ServerEvent, { type: "message.delta" | "thought.delta" }>;

interface Waiting {
  type: Delta["type"];
  messageId: string;
  held: string;
  timer: ReturnType<typeof setTimeout>;
}

/** The apps lay the text out again every 60 ms at most: pieces closer than that were drawn together already. */
export const DELTA_WINDOW_MS = 50;

/**
 * An agent writes in pieces of a word or two, and each one used to wake every connected app. The first piece goes out at once, the
 * ones that follow within the window go out joined. Any other event of the conversation pushes what is held first, so
 * the order never changes.
 */
export class DeltaGate {
  private waiting = new Map<string, Waiting>();

  constructor(
    private send: (e: ServerEvent) => void,
    private windowMs = DELTA_WINDOW_MS,
  ) {}

  push(e: ServerEvent) {
    if (e.type !== "message.delta" && e.type !== "thought.delta") {
      if ("conversationId" in e && e.conversationId) this.release(e.conversationId);
      return this.send(e);
    }
    let w = this.waiting.get(e.conversationId);
    // The first words of the answer do not wait behind the thoughts.
    if (w && (w.type !== e.type || w.messageId !== e.messageId)) {
      this.release(e.conversationId);
      w = undefined;
    }
    if (!w) {
      this.wait(e);
      return this.send(e);
    }
    w.held += e.text;
  }

  /** Sends what a conversation holds; its next piece goes out at once. */
  private release(conversationId: string) {
    const w = this.waiting.get(conversationId);
    if (!w) return;
    clearTimeout(w.timer);
    this.waiting.delete(conversationId);
    if (w.held) this.send(joined(conversationId, w));
  }

  private wait({ conversationId, type, messageId }: Delta) {
    const timer = setTimeout(() => {
      const w = this.waiting.get(conversationId);
      this.waiting.delete(conversationId);
      if (!w?.held) return;
      const e = joined(conversationId, w);
      this.wait(e);
      this.send(e);
    }, this.windowMs);
    this.waiting.set(conversationId, { type, messageId, held: "", timer });
  }
}

const joined = (conversationId: string, w: Waiting): Delta => ({ type: w.type, conversationId, messageId: w.messageId, text: w.held });
