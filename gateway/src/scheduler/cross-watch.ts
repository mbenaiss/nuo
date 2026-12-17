import type { ScheduledTask, TaskSchedule } from "../protocol";
import { t } from "../i18n/language";
import type { Store } from "../store/store";
import { localDay } from "../health/insights";
import type { Link } from "../panorama/links";
import type { Panorama } from "../panorama/service";
import { nextRun, parseCron } from "./cron";

/**
 * A few times a day the gateway reads every source of the user (src/panorama) and wakes the bot that sees them all
 * only when a link to act on appeared that it has not told yet: a quiet day costs no turn at all.
 */
export const CROSS_WATCH_SCHEDULE: Extract<TaskSchedule, { kind: "cron" }> = { kind: "cron", expr: "15 8,12,16,20 * * *", timezone: "Europe/Paris" };
export const NOTHING_TO_CROSS = "NOTHING";
/** How far ahead the check looks. */
export const CROSS_WATCH_DAYS = 7;
/** At most this many links woken for at once; the rest wait for the next check. */
const MAX_PER_RUN = 6;

export const CROSS_WATCH_PROMPT = `Cross-check: the gateway found new links between my sources (agenda, trips, parcels, documents, goals, car), listed just above. Tell me about the ones that still hold, with a way out.

1. Call \`situation\` with health false to see them in context, and drop any that no longer holds (an event moved, a parcel delivered, a deadline paid). Read what the other bots know about it if it helps (\`bot_memory\`).
2. For each one that holds, at most 2 short lines: what clashes with what, with the day and the time, then the simplest way out (move the event, settle it before leaving, a pickup point, a session before the trip…). At most 5, the most urgent first.
3. If one calls for an action I can approve (a reminder, moving an event, blocking a slot, a message to prepare), end with a single card that offers it, for example:
::question {"question":"Shall I move the meeting to Friday?","options":["Yes, do it","Later","No thanks"]}
   Do nothing before my answer.
4. Write in my language, without a title or a closing sentence. If none of them still holds, answer exactly ${NOTHING_TO_CROSS}, without any other word.`;

const taskKey = (botId: string) => `cross_watch_task:${botId}`;
const toldKey = (botId: string) => `cross_watch_told:${botId}`;
const pendingKey = (taskId: string) => `cross_watch_pending:${taskId}`;

export const isCrossWatchTask = (store: Store, task: Pick<ScheduledTask, "id" | "botId" | "createdBy">) =>
  task.createdBy === "gateway" && store.getMeta(taskKey(task.botId)) === task.id;

/** The bot that sees every bot watches the links, unless the user turned it off (BotConfig.crossWatch). */
export const wantsCrossWatch = (store: Store, botId: string) => {
  const c = store.bot(botId)?.published?.config;
  return c?.overview === true && c.crossWatch !== false && c.noTools !== true;
};

/** Keeps exactly one cross-check task for the bot that sees every bot and none otherwise; the user's tuning stays. */
export function syncCrossWatchTask(store: Store, botId: string, now: number): ScheduledTask | undefined {
  const wanted = wantsCrossWatch(store, botId);
  const kept = store.tasks(botId).find((x) => isCrossWatchTask(store, x));
  if (!wanted) {
    if (kept) store.deleteTask(kept.id);
    return undefined;
  }
  if (kept) return kept;
  const next = nextRun(parseCron(CROSS_WATCH_SCHEDULE.expr), CROSS_WATCH_SCHEDULE.timezone, now);
  const task = store.createTask({
    botId,
    title: t("schedule.crossWatchTitle", {}, store.uiLanguage()),
    action: { type: "prompt" },
    prompt: CROSS_WATCH_PROMPT,
    schedule: CROSS_WATCH_SCHEDULE,
    enabled: true,
    conversation: "dedicated",
    notify: true,
    createdBy: "gateway",
    nextRunAt: next === undefined ? undefined : new Date(next).toISOString(),
  });
  store.setMeta(taskKey(botId), task.id);
  return task;
}

function readJson<T>(raw: string | undefined | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const zoneOf = (task: ScheduledTask) => (task.schedule.kind === "cron" ? task.schedule.timezone : CROSS_WATCH_SCHEDULE.timezone);

/** The links to act on that the bot has not told yet, the soonest first. */
export function freshLinks(store: Store, botId: string, links: Link[], today: string): Link[] {
  const told = readJson<Record<string, string>>(store.getMeta(toldKey(botId)), {});
  return links.filter((l) => l.severity === "warn" && l.day >= today && !(l.key in told)).sort((a, b) => a.day.localeCompare(b.day));
}

/** Marks links as told; forgets those whose day passed, so the list stays small. */
export function markTold(store: Store, botId: string, links: Link[], today: string) {
  const told = readJson<Record<string, string>>(store.getMeta(toldKey(botId)), {});
  for (const l of links) told[l.key] = l.day;
  const kept = Object.fromEntries(Object.entries(told).filter(([, day]) => day >= today));
  store.setMeta(toldKey(botId), JSON.stringify(kept));
}

/**
 * The scheduler's gate for these tasks: undefined for any other task. Resolves true only when a new link to act on
 * appeared; Santé is not read here (the iPhone is often locked, and the morning check covers it).
 */
export function crossWatchGate(store: Store, panorama: Pick<Panorama, "read">, now: () => number = Date.now) {
  return (task: ScheduledTask): Promise<boolean> | undefined => {
    if (!isCrossWatchTask(store, task)) return undefined;
    return (async () => {
      const today = localDay(now(), zoneOf(task));
      const { links } = await panorama.read({ days: CROSS_WATCH_DAYS, health: false });
      const fresh = freshLinks(store, task.botId, links, today).slice(0, MAX_PER_RUN);
      if (!fresh.length) return false;
      store.setMeta(pendingKey(task.id), JSON.stringify(fresh.map((l) => l.text)));
      markTold(store, task.botId, fresh, today);
      return true;
    })();
  };
}

/** The run's first lines: the links the gate found, kept out of the stored prompt, which the user may edit. */
export function crossWatchPrefix(store: Store, task: Pick<ScheduledTask, "id" | "botId" | "createdBy">): string | undefined {
  if (!isCrossWatchTask(store, task)) return undefined;
  const texts = readJson<string[]>(store.getMeta(pendingKey(task.id)), []);
  store.setMeta(pendingKey(task.id), "[]");
  // Run by hand from the app: no gate ran, the bot reads the situation itself.
  if (!texts.length) return "[New links found by the gateway: none listed for this run, read them with situation.]";
  return `[New links found by the gateway:\n${texts.map((x) => `- ${x}`).join("\n")}]`;
}
