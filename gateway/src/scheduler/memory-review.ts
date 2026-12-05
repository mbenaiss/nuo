import type { ScheduledTask, TaskSchedule } from "../protocol";
import { t } from "../i18n/language";
import type { Store } from "../store/store";
import { nextRun, parseCron } from "./cron";

export const MEMORY_REVIEW_SCHEDULE: Extract<TaskSchedule, { kind: "cron" }> = { kind: "cron", expr: "0 4 * * 0", timezone: "Europe/Paris" };
/** The scheduler's silent-run marker: a review that changed nothing leaves no message and no push. */
export const NOTHING_TO_REVIEW = "NOTHING";
export const MEMORY_REVIEW_PROMPT = `Memory review: tidy your memory from what happened since the last review.

1. Read the whole memory: \`memory_read\` (the index), \`memory_topics\` and each topic file with \`memory_topic_read\`. Then read the recent conversations with \`memory_recent_conversations\`.
2. Only change what the conversations or the memory itself justify:
   - Add what the user taught you and that is not saved yet: corrections, preferences, decisions, lasting facts.
   - Merge duplicates and fix facts that a more recent message contradicts.
   - Drop what is outdated (a past appointment, a finished trip, a settled question).
   - Move details out of the index into a topic file whose first line says what it holds, so the index stays short (under 6 KB) and keeps the essentials. Every conversation sees the list of topic files with their first line: the index needs no line for them. Before you drop an index line that describes a topic file, make sure that file's first line says as much (rewrite it with \`memory_topic_write\` if it is only a title).
   - Replace what can be looked up elsewhere (a calendar, an email, a file, a website) with a pointer to where it lives.
3. Never invent a fact, never infer one from a single ambiguous remark, and never delete or soften what the user explicitly asked you to remember. When in doubt, keep it.
4. Save with \`memory_write\` for the index and \`memory_topic_write\` or \`memory_topic_delete\` for the topics. Use no other tool: send, create and change nothing outside your memory.
5. If you changed something, answer in at most 5 short lines: what you merged, moved or dropped. If the memory is already tidy and nothing new deserves saving, change nothing and answer exactly ${NOTHING_TO_REVIEW}, without any other word.`;

/** Both gateway tasks are `createdBy: "gateway"` and the user may rewrite either: the review is known by its id. */
const reviewKey = (botId: string) => `memory_review_task:${botId}`;

export const isMemoryReviewTask = (store: Store, task: Pick<ScheduledTask, "id" | "botId" | "createdBy">) =>
  task.createdBy === "gateway" && store.getMeta(reviewKey(task.botId)) === task.id;

/**
 * Keeps exactly one review task for a published bot that asks for it and none otherwise. An existing task is left
 * as the user tuned it; a missing one is only created once the bot keeps a memory, so an unused bot costs nothing.
 */
export function syncMemoryReviewTask(store: Store, botId: string, now: number, memoryInUse: boolean): ScheduledTask | undefined {
  const wanted = store.bot(botId)?.published?.config.memoryReview === true;
  const kept = store.tasks(botId).find((x) => isMemoryReviewTask(store, x));
  if (!wanted) {
    if (kept) store.deleteTask(kept.id);
    return undefined;
  }
  if (kept) return kept;
  if (!memoryInUse) return undefined;
  const next = nextRun(parseCron(MEMORY_REVIEW_SCHEDULE.expr), MEMORY_REVIEW_SCHEDULE.timezone, now);
  const task = store.createTask({
    botId,
    title: t("schedule.memoryReviewTitle", {}, store.uiLanguage()),
    action: { type: "prompt" },
    prompt: MEMORY_REVIEW_PROMPT,
    schedule: MEMORY_REVIEW_SCHEDULE,
    enabled: true,
    conversation: "dedicated",
    notify: false,
    createdBy: "gateway",
    nextRunAt: next === undefined ? undefined : new Date(next).toISOString(),
  });
  store.setMeta(reviewKey(botId), task.id);
  return task;
}
