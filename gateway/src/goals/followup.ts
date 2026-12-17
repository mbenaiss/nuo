import type { ScheduledTask, TaskSchedule } from "../protocol";
import { t } from "../i18n/language";
import { nextRun, parseCron } from "../scheduler/cron";
import type { Store } from "../store/store";

/**
 * One follow-up task per bot that follows goals: each evening the gateway checks them first (Health, Muscu, the
 * calendar) and runs the bot only when a goal needs a slot, so a quiet day costs no agent turn.
 */
export const GOAL_FOLLOWUP_SCHEDULE: Extract<TaskSchedule, { kind: "cron" }> = { kind: "cron", expr: "0 18 * * *", timezone: "Europe/Paris" };

/** The scheduler's silent-run marker (scheduler/proactive.ts), spelled here to keep the two modules apart. */
const NOTHING_TO_PROPOSE = "NOTHING";

export const GOAL_FOLLOWUP_PROMPT = `Goal follow-up: some of my goals may need a slot in my calendar to be kept this period.

1. Call \`goals_list\` with \`check: true\`. It reads Health, Muscu and my calendar and lists, for each goal that needs it, free slots I could block.
2. For each such goal, one or two sentences: where I stand (done / target, days left) and what you propose. Then a card with the free slots it gave you as options (the label of each slot as it is) and a last option "Pas cette fois", for example:
::question {"question":"Je bloque un créneau pour ta 3e séance ?","options":["jeu. 17 déc. 18:00–19:00","sam. 19 déc. 09:00–10:00","Pas cette fois"]}
3. Create nothing before my answer. When I pick a slot, call \`goal_block\` with the goal's id and that slot's start, then confirm in one sentence.
4. If \`goals_list\` says there is nothing to propose, answer exactly ${NOTHING_TO_PROPOSE}, without any other word.`;

const followUpKey = (botId: string) => `goal_followup_task:${botId}`;

export const isGoalFollowUpTask = (store: Store, task: Pick<ScheduledTask, "id" | "botId" | "createdBy">) =>
  task.createdBy === "gateway" && store.getMeta(followUpKey(task.botId)) === task.id;

/**
 * Keeps one follow-up task for each bot in `bots` and none for the others. An existing task is left as the user
 * tuned it (time, pause, notification); only a missing one is created.
 */
export function syncGoalFollowUps(store: Store, bots: ReadonlySet<string>, now: number): boolean {
  let changed = false;
  for (const { id } of store.botSlugs()) {
    const taskId = store.getMeta(followUpKey(id));
    const kept = taskId ? store.task(taskId) : undefined;
    const wanted = bots.has(id) && !!store.bot(id)?.published;
    if (!wanted) {
      if (kept) {
        store.deleteTask(kept.id);
        changed = true;
      }
      continue;
    }
    if (kept) continue;
    const next = nextRun(parseCron(GOAL_FOLLOWUP_SCHEDULE.expr), GOAL_FOLLOWUP_SCHEDULE.timezone, now);
    const task = store.createTask({
      botId: id,
      title: t("goals.followUpTitle", {}, store.uiLanguage()),
      action: { type: "prompt" },
      prompt: GOAL_FOLLOWUP_PROMPT,
      schedule: GOAL_FOLLOWUP_SCHEDULE,
      enabled: true,
      conversation: "dedicated",
      notify: true,
      createdBy: "gateway",
      nextRunAt: next === undefined ? undefined : new Date(next).toISOString(),
    });
    store.setMeta(followUpKey(id), task.id);
    changed = true;
  }
  return changed;
}
