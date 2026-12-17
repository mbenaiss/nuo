import type { ScheduledTask, TaskSchedule } from "../protocol";
import { t } from "../i18n/language";
import type { Store } from "../store/store";
import { localDay } from "../health/insights";
import { HealthInsights } from "../health/service";
import { nextRun, parseCron, wallTime } from "./cron";

/**
 * Every half hour of the morning the gateway tries to read Santé on the iPhone (which answers only while unlocked),
 * once a day at most; the bot is woken only when a figure moved away from the user's usual (docs/health.md).
 */
export const HEALTH_WATCH_SCHEDULE: Extract<TaskSchedule, { kind: "cron" }> = { kind: "cron", expr: "0,30 7-11 * * *", timezone: "Europe/Paris" };
export const NOTHING_TO_SAY = "NOTHING";

export const HEALTH_WATCH_PROMPT = `Health trends: this morning one of my health figures moved away from my usual. Tell me what moved, what may explain it, and one small experiment.

1. Call \`health_insights\` with no argument. Read \`notable\` (what moved), \`dayBefore\` (the day and the night before), \`patterns\` (what tends to come before a worse morning in my own data) and \`experiments\`. Read your memory too: an experiment may already be running.
2. In at most 6 short lines and plain words: what moved, with the figure and my usual (e.g. "HRV 38 ms, usually 52"), and for how many days if it lasts; then what may explain it, only from the facts the tool gives (a late session, a busy day, a late bedtime…), with how often that showed up in my data. Say "maybe": it is an association, never a diagnosis. If nothing in the data explains it, say so and ask me in one line whether something else happened (illness, alcohol, travel, stress).
3. If an experiment is running (your memory says so), tell me how it is going, from \`health_insights\` with \`since\` set to its first day, instead of proposing a new one.
4. Otherwise propose ONE experiment, from \`experiments\` or one of your own built on \`patterns\`, for its number of days, then a card:
::question {"question":"Try it for 7 days?","options":["Yes, let's try","Not now","No thanks"]}
5. Once I accept: save it in your memory (first day, what, the figures to watch) and schedule a check on its last day with \`schedule_create\`, whose prompt asks you to read \`health_insights\` with \`since\` and to tell me the result.
6. No medical advice. If a figure has stayed worse for 7 days or more, suggest that I mention it to a doctor.
7. If \`notable\` is empty, if Santé could not be read, or if you already told me the same thing in this conversation and nothing changed since, answer exactly ${NOTHING_TO_SAY}, without any other word.`;

const taskKey = (botId: string) => `health_watch_task:${botId}`;
const doneKey = (taskId: string) => `health_watch_done:${taskId}`;

export const isHealthWatchTask = (store: Store, task: Pick<ScheduledTask, "id" | "botId" | "createdBy">) =>
  task.createdBy === "gateway" && store.getMeta(taskKey(task.botId)) === task.id;

/** Keeps exactly one health trends task for a published bot that asks for it and none otherwise; the user's tuning stays. */
export function syncHealthWatchTask(store: Store, botId: string, now: number): ScheduledTask | undefined {
  const wanted = store.bot(botId)?.published?.config.healthWatch === true;
  const kept = store.tasks(botId).find((x) => isHealthWatchTask(store, x));
  if (!wanted) {
    if (kept) store.deleteTask(kept.id);
    return undefined;
  }
  if (kept) return kept;
  const next = nextRun(parseCron(HEALTH_WATCH_SCHEDULE.expr), HEALTH_WATCH_SCHEDULE.timezone, now);
  const task = store.createTask({
    botId,
    title: t("schedule.healthWatchTitle", {}, store.uiLanguage()),
    action: { type: "prompt" },
    prompt: HEALTH_WATCH_PROMPT,
    schedule: HEALTH_WATCH_SCHEDULE,
    enabled: true,
    conversation: "dedicated",
    notify: true,
    createdBy: "gateway",
    nextRunAt: next === undefined ? undefined : new Date(next).toISOString(),
  });
  store.setMeta(taskKey(botId), task.id);
  return task;
}

const zoneOf = (task: ScheduledTask) => (task.schedule.kind === "cron" ? task.schedule.timezone : HEALTH_WATCH_SCHEDULE.timezone);

/**
 * The scheduler's gate for these tasks: undefined for any other task. Resolves true only when the bot has something
 * to say, so a quiet morning costs one read of the iPhone and no turn at all.
 */
export function healthWatchGate(store: Store, insights: Pick<HealthInsights, "read" | "available">, now: () => number = Date.now) {
  return (task: ScheduledTask): Promise<boolean> | undefined => {
    if (!isHealthWatchTask(store, task)) return undefined;
    return (async () => {
      const tz = zoneOf(task);
      const today = localDay(now(), tz);
      if (store.getMeta(doneKey(task.id)) === today || !insights.available()) return false;
      let read;
      try {
        read = await insights.read();
      } catch (e) {
        // Mostly a locked iPhone, whose Santé cannot be read: the next half hour tries again.
        console.log(`[health] morning check of ${task.botId} not done: ${(e as Error).message}`);
        return false;
      }
      // The watch hands the night to the iPhone a while after waking: wait for it, unless this is the day's last try.
      const next = store.task(task.id)?.nextRunAt;
      const lastTry = !next || localDay(Date.parse(next), tz) !== today;
      if (!HealthInsights.hasLastNight(read) && !lastTry) return false;
      store.setMeta(doneKey(task.id), today);
      return read.notable.length > 0;
    })();
  };
}

const NUDGE_EVERY_MS = 20 * 60_000;

/**
 * The iPhone just came to the screen, so Santé can be read: a morning check not done yet runs now rather than
 * at the next half hour, which may find the iPhone locked again.
 */
export function healthWatchNudge(store: Store, check: (taskId: string) => void, now: () => number = Date.now) {
  const last = new Map<string, number>();
  return () => {
    const at = now();
    for (const task of store.tasks()) {
      if (!task.enabled || !isHealthWatchTask(store, task)) continue;
      const tz = zoneOf(task);
      const hour = wallTime(at, tz).hour;
      if (hour < 6 || hour >= 12 || store.getMeta(doneKey(task.id)) === localDay(at, tz)) continue;
      if (at - (last.get(task.id) ?? 0) < NUDGE_EVERY_MS) continue;
      last.set(task.id, at);
      check(task.id);
    }
  };
}
