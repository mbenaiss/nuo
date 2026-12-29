import { stat } from "node:fs/promises";
import type { RunEvent } from "../agents/types";
import { publishArtifacts, type ArtifactOptions } from "./artifacts";

const CARDS = ["::artifact", "::image", "::inspirations", "::article"];
const isCard = (line: string) => /^::(artifact|image|inspirations|articles?)[ \t]+\{.*\}[ \t]*$/.test(line);
const mayBeCard = (line: string) => CARDS.some((c) => (line.length < c.length ? c.startsWith(line) : line.startsWith(c)));

/**
 * Gives a file its address as soon as the bot has written its card line, so the user can open it while the bot goes on
 * working. The line is held back until it is whole; what comes while its file is copied waits its turn. A line that
 * cannot be published yet goes through as it is: the end of the turn takes care of it.
 */
export class LiveCards {
  private held = "";
  private lineStart = true;
  private waiting: RunEvent[] = [];
  private busy: Promise<void> | undefined;
  private published: { line: string; source: string; file: string; at: number }[] = [];

  constructor(
    private readonly options: ArtifactOptions,
    private readonly handle: (e: RunEvent) => void,
  ) {}

  push(e: RunEvent): void {
    if (this.busy) this.waiting.push(e);
    else if (e.type === "text") this.text(e.text);
    else if (e.type === "tool.start" && this.held) {
      // The bot goes back to work: its line is over, even without a line break.
      this.waiting.push(e);
      this.release();
    } else {
      if (e.type === "tool.start") this.lineStart = true;
      this.handle(e);
    }
  }

  /** What is left, then the text of the turn with the files that changed after they were shown. */
  async end(text: () => string): Promise<string> {
    while (this.busy || this.held) {
      if (!this.busy) this.release();
      await this.busy;
    }
    let out = text();
    const last = new Map(this.published.map((p) => [p.file, p]));
    for (const p of last.values()) {
      const now = await stat(p.file).catch(() => undefined);
      if (!now || now.mtimeMs === p.at) continue;
      const line = await publishArtifacts(p.source, { ...this.options, later: true });
      const at = out.lastIndexOf(p.line);
      if (line !== p.source && at >= 0) out = out.slice(0, at) + line + out.slice(at + p.line.length);
    }
    return out;
  }

  private emit(text: string): void {
    if (!text) return;
    this.lineStart = text.endsWith("\n");
    this.handle({ type: "text", text });
  }

  private text(added: string): void {
    const text = this.held + added;
    this.held = "";
    let start = 0;
    let sent = 0;
    for (;;) {
      const end = text.indexOf("\n", start);
      const line = text.slice(start, end < 0 ? undefined : end);
      const whole = start > 0 || this.lineStart;
      if (end < 0) {
        if (whole && line && mayBeCard(line)) {
          this.emit(text.slice(sent, start));
          this.held = line;
        } else this.emit(text.slice(sent));
        return;
      }
      if (whole && isCard(line)) {
        this.emit(text.slice(sent, start));
        if (end < text.length) this.waiting.unshift({ type: "text", text: text.slice(end) });
        this.publish(line);
        return;
      }
      start = end + 1;
      if (start === text.length) {
        this.emit(text.slice(sent));
        return;
      }
    }
  }

  private release(): void {
    const line = this.held;
    this.held = "";
    if (isCard(line)) this.publish(line);
    else {
      this.emit(line);
      this.drain();
    }
  }

  private publish(source: string): void {
    let found: { file: string; at: number } | undefined;
    this.busy = publishArtifacts(source, { ...this.options, later: true, saved: (file, at) => (found = { file, at }) })
      .catch(() => source)
      .then((line) => {
        this.busy = undefined;
        if (found) this.published.push({ line, source, ...found });
        this.emit(line);
        this.drain();
      });
  }

  private drain(): void {
    while (!this.busy && this.waiting.length) this.push(this.waiting.shift()!);
  }
}
