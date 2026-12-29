import type { AgentSession } from "../agents/types";
import type { ModelInfo } from "../protocol";
import type { Runtimes } from "../runner/runtimes";
import type { Picture } from "./reader";

const TIMEOUT_MS = 4 * 60_000;

export interface ModelOptions {
  runtimes: Runtimes;
  /** An empty folder of the gateway's: no instructions, memory or file of a bot reaches the session. */
  dir: () => string;
  language: () => string;
  timeoutMs?: number;
}

/** Reading small text on pictures takes more than the cheapest model, and nothing of the largest. */
const middle = (models: ModelInfo[]) => (models.find((m) => /sonnet/i.test(`${m.id} ${m.name}`)) ?? models.find((m) => m.isDefault) ?? models[0])?.id;

export interface Asking {
  /** Lets it search the web, and nothing else: what it reads stays without a way out but the words of a query. */
  search?: boolean;
  /** Below the model's usual one when the answer comes from the search more than from thought. */
  effort?: string;
  /** The whole answer so far, each time it grows. */
  heard?: (text: string) => void;
  timeoutMs?: number;
}

/**
 * Asks a model about a stranger's post in a session of its own that has no tool: whatever the post says, the worst it
 * can do is be filed wrong.
 */
export class PostModel {
  private sessions = new Set<AgentSession>();

  constructor(private o: ModelOptions) {}

  /** Whether an agent here can look for something on the web in such a session. */
  get searches(): boolean {
    return this.o.runtimes.all().some((r) => r.searcher);
  }

  async ask(prompt: string, pictures: Picture[], how: Asking = {}): Promise<string> {
    const runtime = this.o.runtimes.all().find((r) => (how.search ? r.searcher : r.toolless));
    if (!runtime) throw new Error(how.search ? "no agent here can search the web alone" : "no agent here can read a post without tools");
    const model = middle(await runtime.models());
    if (!model) throw new Error("no model available");
    const session = await runtime.start({ workdir: this.o.dir(), model, ...(how.effort ? { effort: how.effort } : {}), mcpServers: [], permissionPolicy: "readonly", ...(how.search ? { searchOnly: true } : { noTools: true }), language: this.o.language() });
    this.sessions.add(session);
    let timer: Timer | undefined;
    try {
      let text = "";
      const asked = session.prompt(
        prompt,
        pictures.map((p, i) => ({ kind: "image" as const, name: `post-${i + 1}`, mime: p.mime, dataBase64: Buffer.from(p.bytes).toString("base64") })),
        (e) => {
          if (e.type !== "text") return;
          text += e.text;
          how.heard?.(text);
        },
        async (ask) => ask.options.find((o) => o.kind.startsWith("reject"))?.id ?? "",
      );
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("the model took too long")), how.timeoutMs ?? this.o.timeoutMs ?? TIMEOUT_MS);
      });
      const result = await Promise.race([asked, timeout]);
      if (result.stopReason !== "end_turn") throw new Error(result.error ?? "the model stopped");
      return text;
    } finally {
      clearTimeout(timer);
      this.sessions.delete(session);
      await session.close().catch(() => {});
    }
  }

  async stop() {
    await Promise.all([...this.sessions].map((s) => s.close().catch(() => {})));
  }
}
