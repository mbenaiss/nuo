import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { dayKey } from "../calendar/availability";
import type { BotMemory, MemoryTopic, MemoryTopicFile } from "../protocol";
import { HttpError } from "./service";

export const MEMORY_FILE = "MEMORY.md";
export const MAX_MEMORY_BYTES = 64 * 1024;
export const MAX_FACT_CHARS = 500;
/** What goes into the instructions: the agent reads them on every session start. */
export const INJECTED_MEMORY_BYTES = 8 * 1024;
/** The details kept apart from MEMORY.md, listed at every session start and read on demand. */
export const TOPICS_DIR = "topics";
export const MAX_TOPIC_BYTES = 32 * 1024;
export const MAX_TOPICS = 40;
/** How much of a topic's first line a session start shows: even 40 topics stay near 5 KB. */
export const INJECTED_SUMMARY_CHARS = 80;
const TOPIC_NAME = /^[a-z0-9][a-z0-9_-]{0,47}$/;
const SUMMARY_CHARS = 120;

/** `sante` or `sante.md`, never a path: the name is the file name. */
export function topicName(raw: unknown): string {
  const name = typeof raw === "string" ? raw.trim().replace(/\.md$/, "") : "";
  if (!TOPIC_NAME.test(name)) throw new HttpError(400, "topic name: 1 to 48 lowercase letters, digits, - or _, starting with a letter or digit (e.g. sante, voyages-2027)");
  return name;
}

function summaryOf(content: string): string {
  const line = content.split("\n").map((l) => l.replace(/^#+\s*/, "").trim()).find(Boolean) ?? "";
  const chars = Array.from(line);
  return chars.length > SUMMARY_CHARS ? `${chars.slice(0, SUMMARY_CHARS - 1).join("")}…` : line;
}

export class MemoryStore {
  constructor(private dir: string) {}

  path(slug: string) {
    return join(this.dir, slug, MEMORY_FILE);
  }

  read(slug: string): BotMemory {
    const p = this.path(slug);
    if (!existsSync(p)) return { content: "" };
    return { content: readFileSync(p, "utf8"), updatedAt: statSync(p).mtime.toISOString() };
  }

  write(slug: string, content: unknown): BotMemory {
    if (typeof content !== "string") throw new HttpError(400, "content must be a string");
    const text = content.trim() ? content.trimEnd() + "\n" : "";
    if (Buffer.byteLength(text) > MAX_MEMORY_BYTES) throw new HttpError(400, `memory is limited to ${MAX_MEMORY_BYTES / 1024} KB`);
    const p = this.path(slug);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, text);
    return this.read(slug);
  }

  add(slug: string, fact: unknown, now = new Date()): BotMemory {
    const line = typeof fact === "string" ? fact.replace(/\s+/g, " ").trim() : "";
    if (!line) throw new HttpError(400, "fact must be a non-empty string");
    if (line.length > MAX_FACT_CHARS) throw new HttpError(400, `fact is limited to ${MAX_FACT_CHARS} characters`);
    const current = this.read(slug).content;
    const sep = current && !current.endsWith("\n") ? "\n" : "";
    return this.write(slug, `${current}${sep}- ${dayKey(now.getTime())} ${line}\n`);
  }

  /** True once the bot has kept anything: the index or a topic file. */
  inUse(slug: string): boolean {
    return this.read(slug).content.trim() !== "" || this.topics(slug).length > 0;
  }

  private topicsDir(slug: string) {
    return join(this.dir, slug, TOPICS_DIR);
  }

  private topicPath(slug: string, name: string) {
    return join(this.topicsDir(slug), `${name}.md`);
  }

  topics(slug: string): MemoryTopic[] {
    const dir = this.topicsDir(slug);
    if (!existsSync(dir)) return [];
    return readdirSync(dir)
      .filter((f) => f.endsWith(".md") && TOPIC_NAME.test(f.slice(0, -3)))
      .sort()
      .map((f) => {
        const p = join(dir, f);
        const st = statSync(p);
        return { name: f.slice(0, -3), bytes: st.size, updatedAt: st.mtime.toISOString(), summary: summaryOf(readFileSync(p, "utf8")) };
      });
  }

  readTopic(slug: string, rawName: unknown): MemoryTopicFile {
    const name = topicName(rawName);
    const p = this.topicPath(slug, name);
    if (!existsSync(p)) throw new HttpError(404, `no topic "${name}"`);
    return { name, content: readFileSync(p, "utf8"), updatedAt: statSync(p).mtime.toISOString() };
  }

  writeTopic(slug: string, rawName: unknown, content: unknown): MemoryTopicFile {
    const name = topicName(rawName);
    if (typeof content !== "string") throw new HttpError(400, "content must be a string");
    const text = content.trim() ? content.trimEnd() + "\n" : "";
    if (!text) throw new HttpError(400, "content must not be empty (delete the topic instead)");
    if (Buffer.byteLength(text) > MAX_TOPIC_BYTES) throw new HttpError(400, `a topic is limited to ${MAX_TOPIC_BYTES / 1024} KB: split it`);
    const p = this.topicPath(slug, name);
    if (!existsSync(p) && this.topics(slug).length >= MAX_TOPICS) throw new HttpError(400, `at most ${MAX_TOPICS} topics: merge or delete some`);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, text);
    return this.readTopic(slug, name);
  }

  deleteTopic(slug: string, rawName: unknown): void {
    const name = topicName(rawName);
    const p = this.topicPath(slug, name);
    if (!existsSync(p)) throw new HttpError(404, `no topic "${name}"`);
    rmSync(p);
  }
}

export interface MemoryExcerpt {
  text: string;
  /** Lines of the index left out, the oldest ones. */
  omitted: number;
}

/** Keeps the newest lines (the end of the file) within the byte budget. */
export function memoryExcerpt(content: string, maxBytes = INJECTED_MEMORY_BYTES): MemoryExcerpt {
  const text = content.trim();
  if (Buffer.byteLength(text) <= maxBytes) return { text, omitted: 0 };
  const lines = text.split("\n");
  const kept: string[] = [];
  let size = 0;
  for (let i = lines.length - 1; i >= 0; i--) {
    const n = Buffer.byteLength(lines[i]!) + 1;
    if (size + n > maxBytes) break;
    kept.unshift(lines[i]!);
    size += n;
  }
  return { text: kept.join("\n"), omitted: lines.length - kept.length };
}
