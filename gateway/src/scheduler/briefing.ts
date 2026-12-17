import type { ScheduledTask, TaskSchedule } from "../protocol";
import { t } from "../i18n/language";
import type { Store } from "../store/store";
import { nextRun, parseCron } from "./cron";

export const BRIEFING_SCHEDULE: Extract<TaskSchedule, { kind: "cron" }> = { kind: "cron", expr: "30 7 * * *", timezone: "Europe/Paris" };
/** The scheduler's silent-run marker: a morning with nothing to say leaves no message and no push. */
export const NOTHING_TO_BRIEF = "NOTHING";

export const BRIEFING_PROMPT = `Morning brief: tell me in a few lines what matters for my day.

1. Start with \`situation\` if you have it: it reads every source at once (agenda, reminders, trips, parcels, documents, goals, health, car) and gives the links between them. Then gather what it does not cover, with read-only tools only and among the sources you have access to:
   - my night: sleep duration and quality, resting heart rate and HRV, compared with my usual values (health_sleep, health_heart, health_trends);
   - today: my events with their times and the travel time to the first one away from home, and the reminders due today;
   - the emails that need me: unread from the last day, written by a person to me (not newsletters, notifications or ads);
   - the weather where I will be today, the parcels arriving, and the car only if it reports a fault, a low battery or a service due.
   Create, send and change nothing.
2. Write the brief: a first line that sums up the day, then at most 6 short lines, one per subject, with the figures that matter. Leave out a subject with nothing worth saying, and a health figure that is within my usual range unless it explains something about the day. Link what goes together (a short night before a busy morning, rain at the time of an outdoor event), and say first the links \`situation\` found for today and tomorrow.
3. On Mondays, add a short part on the week: what last week brought (workouts done, average sleep, what was settled) and what is coming (busiest days, deadlines, trips), in at most 5 lines.
4. If one thing calls for an action from you (a reply to prepare, a reminder, moving an event), end with a single card that offers it, for example:
::question {"question":"Shall I prepare the reply to Julie?","options":["Yes, do it","Later","No thanks"]}
   Do nothing before my answer.
5. Write in my language, without a title or a closing sentence. If you have access to none of these sources, or none of them has anything for today, answer exactly ${NOTHING_TO_BRIEF}, without any other word.`;

/** The prompt of the first briefs (December 2026): a task still holding it word for word gets the current one. */
const BRIEFING_PROMPT_V1 = `Morning brief: tell me in a few lines what matters for my day.

1. Gather, with read-only tools only and among the sources you have access to:
   - my night: sleep duration and quality, resting heart rate and HRV, compared with my usual values (health_sleep, health_heart, health_trends);
   - today: my events with their times and the travel time to the first one away from home, and the reminders due today;
   - the emails that need me: unread from the last day, written by a person to me (not newsletters, notifications or ads);
   - the weather where I will be today, the parcels arriving, and the car only if it reports a fault, a low battery or a service due.
   Create, send and change nothing.
2. Write the brief: a first line that sums up the day, then at most 6 short lines, one per subject, with the figures that matter. Leave out a subject with nothing worth saying, and a health figure that is within my usual range unless it explains something about the day. Link what goes together (a short night before a busy morning, rain at the time of an outdoor event).
3. On Mondays, add a short part on the week: what last week brought (workouts done, average sleep, what was settled) and what is coming (busiest days, deadlines, trips), in at most 5 lines.
4. If one thing calls for an action from you (a reply to prepare, a reminder, moving an event), end with a single card that offers it, for example:
::question {"question":"Shall I prepare the reply to Julie?","options":["Yes, do it","Later","No thanks"]}
   Do nothing before my answer.
5. Write in my language, without a title or a closing sentence. If you have access to none of these sources, or none of them has anything for today, answer exactly ${NOTHING_TO_BRIEF}, without any other word.`;

/** Gateway tasks are `createdBy: "gateway"` and the user may rewrite any of them: the brief is known by its id. */
const briefingKey = (botId: string) => `briefing_task:${botId}`;

export const isBriefingTask = (store: Store, task: Pick<ScheduledTask, "id" | "botId" | "createdBy">) =>
  task.createdBy === "gateway" && store.getMeta(briefingKey(task.botId)) === task.id;

/**
 * The first line of each run, so the bot knows the day (Mondays add the week) whatever agent runs it.
 * Kept out of the stored prompt, which the user may edit.
 */
export function withToday(prompt: string, now: number): string {
  const day = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" }).format(now);
  return `[Today is ${day}.]\n${prompt}`;
}

/**
 * Keeps exactly one morning brief task for a published bot that asks for it and none otherwise. An existing task is
 * left as the user tuned it (time, pause, notification, prompt); only a missing one is created.
 */
export function syncBriefingTask(store: Store, botId: string, now: number): ScheduledTask | undefined {
  const wanted = store.bot(botId)?.published?.config.briefing === true;
  const kept = store.tasks(botId).find((x) => isBriefingTask(store, x));
  if (!wanted) {
    if (kept) store.deleteTask(kept.id);
    return undefined;
  }
  if (kept) {
    // Untouched by the user: it learns to start from `situation`.
    if (kept.prompt === BRIEFING_PROMPT_V1) return store.updateTask(kept.id, { prompt: BRIEFING_PROMPT }) ?? kept;
    return kept;
  }
  const next = nextRun(parseCron(BRIEFING_SCHEDULE.expr), BRIEFING_SCHEDULE.timezone, now);
  const task = store.createTask({
    botId,
    title: t("schedule.briefingTitle", {}, store.uiLanguage()),
    action: { type: "prompt" },
    prompt: BRIEFING_PROMPT,
    schedule: BRIEFING_SCHEDULE,
    enabled: true,
    conversation: "dedicated",
    notify: true,
    createdBy: "gateway",
    nextRunAt: next === undefined ? undefined : new Date(next).toISOString(),
  });
  store.setMeta(briefingKey(botId), task.id);
  return task;
}

/** At start: also covers publishes that bypass BotService (seed sync, profile import). */
export function syncAllBriefingTasks(store: Store, now: number) {
  for (const { id } of store.botSlugs()) syncBriefingTask(store, id, now);
}
