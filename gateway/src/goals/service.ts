import type { Database } from "bun:sqlite";
import { BOOKING_TZ, dayKey, type Interval } from "../calendar/availability";
import { t, type UiLanguage } from "../i18n/language";
import { zonedToUtc } from "../scheduler/cron";
import { head } from "../text";
import {
  addDays,
  countGoal,
  dayLabel,
  daysBetween,
  freeSlots,
  goalRule,
  isDay,
  MEASURE_LABELS,
  measureOf,
  normalizeType,
  parseHours,
  PERIOD_LABELS,
  periodOfLabel,
  periodRange,
  progressOf,
  schedulable,
  slotLabel,
  SOURCE_LABELS,
  sourceOf,
  sourcesOf,
  STATUS_LABELS,
  todayIn,
  type DoneDay,
  type Goal,
  type GoalData,
  type PeriodRange,
  type Progress,
  type Source,
} from "./progress";

/**
 * The user's goals and habits (docs/goals.md): kept in data.db's `objectifs` collection, counted from Health (asked
 * to the iPhone through the device bridge), Muscu (the coach's database) and ticks, written back as the period's
 * progress for the app and the widgets, with free slots of the calendar proposed when a goal needs one.
 */

export class GoalError extends Error {}

export interface MuscuLog {
  logged(from: string, to: string): { day: string; title: string }[];
}

export interface GoalsOptions {
  db: Database;
  /** A Health tool run on the iPhone (DeviceBridge.call): health_workouts, health_activity, health_sleep. */
  health?: (tool: string, args: Record<string, unknown>) => Promise<unknown>;
  /** Owner only: the coach's logged workouts. */
  muscu?: () => MuscuLog | undefined;
  /** Busy time of the merged calendar (CalendarStore.busy). */
  busy?: (from: number, to: number) => Interval[];
  /** Creates an event in an Apple calendar on the device (apple_event_create). */
  createEvent?: (args: Record<string, unknown>) => Promise<unknown>;
  /** A goal reached: one push per goal and period. */
  notify?: (title: string, body: string) => void;
  /** The bots that follow at least one goal, for their evening follow-up task. */
  followUps?: (bots: ReadonlySet<string>) => void;
  language?: () => UiLanguage;
  clock?: () => number;
  tz?: string;
  /** A Health answer is reused this long: the follow-up's check and the bot's call right after ask once. */
  healthTtlMs?: number;
  /** How often the progress is refreshed for the app and the widgets, in the day. */
  intervalMs?: number;
}

export interface GoalReport {
  goal: Goal;
  range: PeriodRange;
  progress: Progress;
  days: DoneDay[];
  error?: string;
  /** Blocked slots of the period still to come. */
  planned: Interval[];
  checkedAt: string;
  proposedOn?: string;
}

interface Row {
  id: string;
  titre: string;
  mesure: string;
  cible: number;
  periode: string;
  seuil: number | null;
  types: string;
  sources: string;
  duree: number | null;
  plages: string | null;
  agenda: string | null;
  bot_id: string | null;
  note: string | null;
  created_at: string;
  archived_at: string | null;
}

interface SuiviRow {
  objectif_id: string;
  debut: string;
  fin: string;
  fait: number;
  jours: string;
  verifie_at: string;
  propose_le: string | null;
  atteint_notifie: string | null;
}

const HEALTH_TOOL = { workouts: "health_workouts", activity: "health_activity", sleep: "health_sleep" } as const;
type HealthKind = keyof typeof HEALTH_TOOL;
const DEFAULT_TTL_MS = 5 * 60_000;
const DEFAULT_INTERVAL_MS = 3 * 3600_000;
const MAX_GOALS = 30;
const MAX_SHOWN_SLOTS = 4;

const jsonArray = (raw: string | null | undefined): unknown[] => {
  try {
    const v = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() && Number.isFinite(Number(v)) ? Number(v) : undefined);
const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? head(v.trim(), max) : undefined);

export function goalFromRow(r: Row): Goal {
  return {
    id: r.id,
    title: r.titre,
    measure: measureOf(r.mesure) ?? "workouts",
    target: Math.max(1, Math.round(r.cible)),
    period: periodOfLabel(r.periode) ?? "week",
    ...(r.seuil !== null && r.seuil !== undefined ? { threshold: r.seuil } : {}),
    types: [...new Set(jsonArray(r.types).filter((x): x is string => typeof x === "string").map(normalizeType))],
    sources: [...new Set(jsonArray(r.sources).map(sourceOf).filter((x): x is Source => !!x))],
    ...(r.duree ? { slotMinutes: r.duree } : {}),
    ...(r.plages?.trim() ? { hours: r.plages.trim() } : {}),
    ...(r.agenda?.trim() ? { calendar: r.agenda.trim() } : {}),
    ...(r.bot_id ? { botId: r.bot_id } : {}),
    ...(r.note ? { note: r.note } : {}),
    createdAt: r.created_at,
    ...(r.archived_at ? { archivedAt: r.archived_at } : {}),
  };
}

/** Health answers, as the iPhone writes them (HealthReport.swift), reduced to what goals count. */
export function healthData(kind: HealthKind, raw: unknown): Pick<GoalData, "workouts" | "activity" | "sleep"> {
  const o = (typeof raw === "string" ? JSON.parse(raw) : raw) as Record<string, unknown> | null;
  const list = (key: string) => (o && Array.isArray(o[key]) ? (o[key] as Record<string, unknown>[]) : []);
  const day = (v: unknown) => (typeof v === "string" && isDay(v.slice(0, 10)) ? v.slice(0, 10) : undefined);
  if (kind === "workouts") {
    return {
      workouts: list("workouts").flatMap((w) => {
        const d = day(w.start);
        if (!d) return [];
        return [{ day: d, activity: typeof w.activity === "string" ? w.activity : "other", minutes: num(w.durationMinutes) ?? 0, start: String(w.start) }];
      }),
    };
  }
  if (kind === "activity") {
    return { activity: list("activity").flatMap((a) => (day(a.day) ? [{ day: day(a.day)!, steps: num(a.steps), exerciseMinutes: num(a.exerciseMinutes) }] : [])) };
  }
  return { sleep: list("nights").flatMap((n) => (day(n.day) ? [{ day: day(n.day)!, asleepMinutes: num(n.asleepMinutes) }] : [])) };
}

export class Goals {
  private readonly db: Database;
  private readonly tz: string;
  private readonly now: () => number;
  private cache = new Map<HealthKind, { start: string; end: string; at: number; data: Pick<GoalData, "workouts" | "activity" | "sleep"> }>();
  private timer?: ReturnType<typeof setInterval>;
  private soon?: ReturnType<typeof setTimeout>;
  private running?: Promise<GoalReport[]>;

  constructor(private o: GoalsOptions) {
    this.db = o.db;
    this.tz = o.tz ?? BOOKING_TZ;
    this.now = o.clock ?? Date.now;
  }

  // ---- Goals ----

  goals(all = false): Goal[] {
    const rows = this.db.query(`SELECT * FROM objectifs ${all ? "" : "WHERE archived_at IS NULL"} ORDER BY created_at, id`).all() as Row[];
    return rows.map(goalFromRow);
  }

  goal(id: unknown): Goal {
    if (typeof id !== "string" || !id.trim()) throw new GoalError("id is required (goals_list gives it)");
    const r = this.db.query("SELECT * FROM objectifs WHERE id = ?").get(id.trim()) as Row | null;
    if (!r) throw new GoalError(`no goal with id ${id}`);
    return goalFromRow(r);
  }

  /** Creates the goal, or changes the given fields of `id`; the caller becomes the bot that follows it. */
  save(botId: string | undefined, a: Record<string, unknown>): Goal {
    const existing = a.id !== undefined && a.id !== null && a.id !== "" ? this.goal(a.id) : undefined;
    const title = str(a.title, 80) ?? existing?.title;
    if (!title) throw new GoalError("title is required, e.g. \"Courir 3 fois par semaine\"");
    const measure = a.measure !== undefined ? measureOf(a.measure) : (existing?.measure ?? "workouts");
    if (!measure) throw new GoalError("measure must be workouts, steps, exercise, sleep or manual");
    const period = a.period !== undefined ? periodOfLabel(a.period) : (existing?.period ?? "week");
    if (!period) throw new GoalError("period must be week or month");
    const target = a.target !== undefined ? num(a.target) : existing?.target;
    if (target === undefined || !Number.isInteger(target) || target < 1 || target > (period === "week" ? 14 : 31)) {
      throw new GoalError(`target must be a whole number of times per ${period}, 1 to ${period === "week" ? 14 : 31}`);
    }
    const threshold = a.threshold === null ? null : a.threshold !== undefined ? num(a.threshold) : existing?.threshold;
    if (threshold !== undefined && threshold !== null && (threshold <= 0 || threshold > 100_000)) throw new GoalError("threshold must be a positive number");
    const types = a.types !== undefined ? (Array.isArray(a.types) ? a.types : [a.types]).filter((x): x is string => typeof x === "string" && !!x.trim()).map(normalizeType) : (existing?.types ?? []);
    const sources = a.sources !== undefined ? (Array.isArray(a.sources) ? a.sources : [a.sources]).map(sourceOf) : (existing?.sources ?? []);
    if (sources.some((s) => !s)) throw new GoalError("sources are health and muscu");
    const slotMinutes = a.slot_minutes === null ? null : a.slot_minutes !== undefined ? num(a.slot_minutes) : existing?.slotMinutes;
    if (slotMinutes !== undefined && slotMinutes !== null && (!Number.isInteger(slotMinutes) || slotMinutes < 10 || slotMinutes > 240)) throw new GoalError("slot_minutes: 10 to 240");
    const hours = a.hours === null || a.hours === "" ? null : a.hours !== undefined ? str(a.hours, 300) : existing?.hours;
    if (hours) {
      try {
        parseHours(hours);
      } catch (e) {
        throw new GoalError(`hours: ${(e as Error).message}`);
      }
    }
    const calendar = a.calendar === null || a.calendar === "" ? null : a.calendar !== undefined ? str(a.calendar, 120) : existing?.calendar;
    const note = a.note === null || a.note === "" ? null : a.note !== undefined ? str(a.note, 1000) : existing?.note;
    const values = {
      titre: title,
      mesure: MEASURE_LABELS[measure],
      cible: target,
      periode: PERIOD_LABELS[period],
      seuil: threshold ?? null,
      types: JSON.stringify([...new Set(types)]),
      sources: JSON.stringify([...new Set(sources as Source[])].map((s) => SOURCE_LABELS[s])),
      duree: slotMinutes ?? null,
      plages: hours ?? null,
      agenda: calendar ?? null,
      bot_id: botId ?? existing?.botId ?? null,
      note: note ?? null,
    };
    const cols = Object.keys(values);
    let id: string;
    if (existing) {
      this.db.query(`UPDATE objectifs SET ${cols.map((c) => `${c} = ?`).join(", ")}, archived_at = NULL WHERE id = ?`).run(...(Object.values(values) as never[]), existing.id);
      // Another target or measure: the stored progress no longer says anything.
      this.db.query("DELETE FROM objectifs_suivi WHERE objectif_id = ?").run(existing.id);
      id = existing.id;
    } else {
      const { n } = this.db.query("SELECT count(*) AS n FROM objectifs WHERE archived_at IS NULL").get() as { n: number };
      if (n >= MAX_GOALS) throw new GoalError(`already ${MAX_GOALS} goals: archive one first`);
      id = (this.db.query(`INSERT INTO objectifs (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")}) RETURNING id`).get(...(Object.values(values) as never[])) as { id: string }).id;
    }
    this.syncFollowUps();
    return this.goal(id);
  }

  /** Archives the goal (the app can bring it back); its follow-up stops with its last goal. */
  archive(id: unknown): Goal {
    const g = this.goal(id);
    this.db.query("UPDATE objectifs SET archived_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ? AND archived_at IS NULL").run(g.id);
    this.syncFollowUps();
    return g;
  }

  /** Ticks (or unticks) a day of a habit; a goal read from Health or Muscu counts on its own. */
  check(id: unknown, day: unknown, undo = false): { goal: Goal; day: string } {
    const g = this.goal(id);
    if (g.measure !== "manual") throw new GoalError(`« ${g.title} » is counted from ${sourcesOf(g).map((s) => SOURCE_LABELS[s]).join(" and ")} by itself: only manual goals are ticked`);
    const today = todayIn(this.now(), this.tz);
    const d = day === undefined || day === null || day === "" ? today : day;
    if (!isDay(d)) throw new GoalError("day must be YYYY-MM-DD");
    if (d > today) throw new GoalError("a day to come cannot be ticked");
    if (undo) this.db.query("DELETE FROM objectifs_coches WHERE objectif_id = ? AND jour = ?").run(g.id, d);
    else this.db.query("INSERT OR IGNORE INTO objectifs_coches (objectif_id, jour) VALUES (?, ?)").run(g.id, d);
    return { goal: g, day: d };
  }

  private syncFollowUps() {
    if (!this.o.followUps) return;
    const bots = new Set(this.goals().flatMap((g) => (g.botId ? [g.botId] : [])));
    this.o.followUps(bots);
  }

  // ---- Progress ----

  private async readHealth(kind: HealthKind, start: string, end: string, fresh: boolean): Promise<{ data?: Pick<GoalData, "workouts" | "activity" | "sleep">; stale?: number; error?: string }> {
    const cached = this.cache.get(kind);
    const ttl = this.o.healthTtlMs ?? DEFAULT_TTL_MS;
    const covers = cached && cached.start <= start && cached.end >= end;
    if (covers && !fresh && this.now() - cached.at < ttl) return { data: cached.data };
    if (!this.o.health) return { error: "no device bridge" };
    try {
      const args: Record<string, unknown> = { start, end };
      if (kind === "workouts") args.max = 200;
      const data = healthData(kind, await this.o.health(HEALTH_TOOL[kind], args));
      this.cache.set(kind, { start, end, at: this.now(), data });
      return { data };
    } catch (e) {
      const error = (e as Error)?.message ?? String(e);
      // The iPhone may be off the network: the last answer still counts what it saw.
      if (cached && cached.start <= start) return { data: cached.data, stale: cached.at, error };
      return { error };
    }
  }

  /** Recomputes every goal's current period and stores it; one refresh at a time. */
  refresh(o: { fresh?: boolean } = {}): Promise<GoalReport[]> {
    this.running ??= this.compute(o.fresh === true).finally(() => (this.running = undefined));
    return this.running;
  }

  private async compute(fresh: boolean): Promise<GoalReport[]> {
    const goals = this.goals();
    if (!goals.length) {
      this.syncFollowUps();
      return [];
    }
    const now = this.now();
    const today = todayIn(now, this.tz);
    const ranges = new Map(goals.map((g) => [g.id, periodRange(g.period, today)]));
    const start = [...ranges.values()].map((r) => r.start).sort()[0]!;
    const needs = new Set<HealthKind>();
    let needsMuscu = false;
    for (const g of goals) {
      if (g.measure === "workouts") {
        if (sourcesOf(g).includes("health")) needs.add("workouts");
        if (sourcesOf(g).includes("muscu")) needsMuscu = true;
      } else if (g.measure === "steps" || g.measure === "exercise") needs.add("activity");
      else if (g.measure === "sleep") needs.add("sleep");
    }
    const data: GoalData = {};
    const problems = new Map<Source, string>();
    for (const kind of needs) {
      const r = await this.readHealth(kind, start, today, fresh);
      if (r.data) Object.assign(data, r.data);
      if (r.error) {
        const when = r.stale ? ` ; chiffres de ${new Intl.DateTimeFormat("fr-FR", { timeZone: this.tz, weekday: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(r.stale))}` : "";
        problems.set("health", `Santé n'a pas répondu (iPhone injoignable ou accès à Santé coupé)${when}`);
      }
    }
    if (needsMuscu) {
      try {
        const log = this.o.muscu?.();
        // No coach on this gateway (or this profile): Muscu simply has nothing to count.
        data.muscu = log ? log.logged(start, today) : [];
      } catch (e) {
        problems.set("muscu", `Muscu illisible : ${(e as Error).message}`);
      }
    }
    const checks = this.db.query("SELECT objectif_id AS id, jour FROM objectifs_coches WHERE jour >= ? AND jour <= ?").all(start, today) as { id: string; jour: string }[];
    const previous = new Map((this.db.query("SELECT * FROM objectifs_suivi").all() as SuiviRow[]).map((r) => [r.objectif_id, r]));
    const checkedAt = new Date(now).toISOString();
    const lang = this.o.language?.();
    const reports: GoalReport[] = [];
    for (const g of goals) {
      const range = ranges.get(g.id)!;
      const count = countGoal(g, { ...data, checks: checks.filter((c) => c.id === g.id).map((c) => c.jour) }, range);
      const prev = previous.get(g.id);
      const samePeriod = prev?.debut === range.start;
      let { done, days } = count;
      const missing = count.missing.filter((s) => problems.has(s));
      // A source that did not answer must not make the progress go back: keep what was counted with it.
      if (missing.length && samePeriod && prev!.fait > done) {
        done = prev!.fait;
        days = jsonArray(prev!.jours) as DoneDay[];
      }
      // Nothing could be read: no status, and no slot proposed on a guess.
      const unknown = missing.length > 0 && missing.length === (g.measure === "workouts" ? sourcesOf(g).length : 1);
      const progress = progressOf(g, done, range, today, unknown);
      const error = missing.map((s) => problems.get(s)).join(" ; ") || undefined;
      const notified = samePeriod ? prev!.atteint_notifie : null;
      let atteint = notified;
      if (progress.status === "done" && notified !== range.start) {
        atteint = range.start;
        // Not for a goal reached before it was first counted (a goal created on Sunday evening).
        if (samePeriod && prev!.fait < g.target && this.o.notify) {
          this.o.notify(t("goals.doneTitle", {}, lang), t("goals.doneBody", { title: g.title, done, target: g.target }, lang));
        }
      }
      this.db
        .query(
          `INSERT INTO objectifs_suivi (objectif_id, debut, fin, fait, cible, statut, jours, erreur, verifie_at, propose_le, atteint_notifie)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(objectif_id) DO UPDATE SET debut = excluded.debut, fin = excluded.fin, fait = excluded.fait, cible = excluded.cible,
             statut = excluded.statut, jours = excluded.jours, erreur = excluded.erreur, verifie_at = excluded.verifie_at,
             propose_le = excluded.propose_le, atteint_notifie = excluded.atteint_notifie`,
        )
        // Only the days and their count are kept: no Health figure leaves the computation (docs/security.md).
        .run(g.id, range.start, range.end, done, g.target, STATUS_LABELS[progress.status], JSON.stringify(days.map((d) => ({ day: d.day, count: d.count, what: [] }))), error ?? null, checkedAt, samePeriod ? prev!.propose_le : null, atteint ?? null);
      reports.push({
        goal: g,
        range,
        progress,
        days,
        ...(error ? { error } : {}),
        planned: this.planned(g.id, now, range),
        checkedAt,
        ...(samePeriod && prev!.propose_le ? { proposedOn: prev!.propose_le } : {}),
      });
    }
    this.syncFollowUps();
    return reports;
  }

  private planned(goalId: string, now: number, range: PeriodRange): Interval[] {
    const until = this.dayStart(addDays(range.end, 1));
    return (this.db.query("SELECT debut, fin FROM objectifs_creneaux WHERE objectif_id = ? ORDER BY debut").all(goalId) as { debut: string; fin: string }[])
      .map((r) => ({ start: Date.parse(r.debut), end: Date.parse(r.fin) }))
      .filter((s) => s.end > now && s.start < until);
  }

  private dayStart(day: string): number {
    return zonedToUtc(Number(day.slice(0, 4)), Number(day.slice(5, 7)), Number(day.slice(8, 10)), 0, 0, this.tz);
  }

  /** Free slots for what is still missing and not blocked yet: one a day, on days with nothing done or planned. */
  slots(r: GoalReport): Interval[] {
    if (!schedulable(r.goal) || !this.o.busy || r.progress.remaining - r.planned.length <= 0) return [];
    const now = this.now();
    const skip = new Set([...r.days.map((d) => d.day), ...r.planned.map((p) => dayKey(p.start, this.tz))]);
    const busy = this.o.busy(now, this.dayStart(addDays(r.range.end, 1)));
    return freeSlots(r.goal, { now, until: r.range.end, busy, skip, tz: this.tz });
  }

  /**
   * Whether the evening follow-up proposes slots for this goal: what is left no longer fits without planning
   * (at most one free day to spare, or behind the pace), and it was not proposed yesterday unless it is the last chance.
   */
  needsProposal(r: GoalReport, slots: Interval[]): boolean {
    const toPlan = r.progress.remaining - r.planned.length;
    if (toPlan <= 0 || !slots.length) return false;
    if (r.progress.status === "done" || r.progress.status === "missed" || r.progress.status === "unknown") return false;
    const spare = slots.length - toPlan;
    if (spare > 1 && r.progress.status !== "behind") return false;
    const today = todayIn(this.now(), this.tz);
    if (r.proposedOn && daysBetween(r.proposedOn, today) < 2 && spare > 0) return false;
    return true;
  }

  /** The scheduler's gate for a bot's follow-up: run the bot only when one of its goals needs a slot. */
  async followUpNeeded(botId: string): Promise<boolean> {
    const reports = await this.refresh({ fresh: true });
    return reports.some((r) => r.goal.botId === botId && this.needsProposal(r, this.slots(r)));
  }

  /** Blocks a slot for the goal in the user's Apple calendar, on the device. */
  async block(id: unknown, startRaw: unknown, minutesRaw?: unknown): Promise<{ goal: Goal; slot: Interval; eventId?: string }> {
    const g = this.goal(id);
    if (!this.o.createEvent) throw new GoalError("no iPhone or Mac to write in the calendar");
    const start = this.parseStart(startRaw);
    const minutes = minutesRaw !== undefined && minutesRaw !== null ? num(minutesRaw) : (g.slotMinutes ?? 60);
    if (!minutes || minutes < 10 || minutes > 240) throw new GoalError("minutes: 10 to 240");
    if (start < this.now() - 5 * 60_000) throw new GoalError("this slot has passed: call goals_list for fresh ones");
    const slot = { start, end: start + minutes * 60_000 };
    const result = (await this.o.createEvent({
      title: `🎯 ${g.title}`,
      start: new Date(slot.start).toISOString(),
      end: new Date(slot.end).toISOString(),
      ...(g.calendar ? { calendar: g.calendar } : {}),
      notes: `Créneau bloqué par Nuo pour l'objectif « ${g.title} » (${goalRule(g)}).`,
      alarms: [30],
    })) as unknown;
    const o = (typeof result === "string" ? (() => { try { return JSON.parse(result); } catch { return {}; } })() : result) as Record<string, unknown> | null;
    const eventId = typeof o?.id === "string" ? o.id : typeof (o?.event as Record<string, unknown> | undefined)?.id === "string" ? String((o!.event as Record<string, unknown>).id) : undefined;
    this.db.query("INSERT INTO objectifs_creneaux (objectif_id, debut, fin, event_id) VALUES (?, ?, ?, ?)").run(g.id, new Date(slot.start).toISOString(), new Date(slot.end).toISOString(), eventId ?? null);
    return { goal: g, slot, ...(eventId ? { eventId } : {}) };
  }

  /** ISO with a zone, or a wall-clock time in the user's zone as a bot writes it. */
  private parseStart(raw: unknown): number {
    if (typeof raw !== "string" || !raw.trim()) throw new GoalError("start is required (the start goals_list gives with the slot)");
    const m = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/);
    if (m) return zonedToUtc(+m[1]!, +m[2]!, +m[3]!, +m[4]!, +m[5]!, this.tz);
    const t = Date.parse(raw);
    if (!Number.isFinite(t)) throw new GoalError(`invalid start "${raw}"`);
    return t;
  }

  private markProposed(ids: string[]) {
    const today = todayIn(this.now(), this.tz);
    for (const id of ids) this.db.query("UPDATE objectifs_suivi SET propose_le = ? WHERE objectif_id = ?").run(today, id);
  }

  // ---- Bot tools ----

  async call(botId: string | undefined, name: string, a: Record<string, unknown>): Promise<string> {
    switch (name) {
      case "goals_list":
        return this.listText(botId, a.check === true, a.archived === true);
      case "goal_save": {
        const g = this.save(botId, a);
        const reports = await this.refresh();
        const r = reports.find((x) => x.goal.id === g.id);
        return [`Goal saved (id ${g.id}): « ${g.title} », ${goalRule(g)}.`, r ? this.reportText(r, false) : "", WIDGET_HINT].filter(Boolean).join("\n");
      }
      case "goal_check": {
        const { goal, day } = this.check(a.id, a.day, a.undo === true);
        const r = (await this.refresh()).find((x) => x.goal.id === goal.id);
        return [`${a.undo === true ? "Unticked" : "Ticked"} ${dayLabel(day)} for « ${goal.title} ».`, r ? this.reportText(r, false) : ""].filter(Boolean).join("\n");
      }
      case "goal_block": {
        const { goal, slot } = await this.block(a.id, a.start, a.minutes);
        return `Blocked ${slotLabel(slot, this.tz)} in the calendar for « ${goal.title} » (alert 30 min before).`;
      }
      case "goal_delete": {
        const g = this.archive(a.id);
        return `Goal « ${g.title} » archived: it is no longer followed (the user can bring it back from the Objectifs collection).`;
      }
    }
    throw new GoalError(`unknown goal tool ${name}`);
  }

  private async listText(botId: string | undefined, check: boolean, archived: boolean): Promise<string> {
    const reports = await this.refresh({ fresh: check });
    const lines: string[] = [];
    if (!reports.length) lines.push("No goal yet: goal_save creates one from what the user wants to keep up.");
    const proposed: string[] = [];
    for (const r of reports) {
      if (check && r.goal.botId !== botId) continue;
      const slots = this.slots(r);
      const propose = check ? this.needsProposal(r, slots) : false;
      if (check && !propose) continue;
      if (propose) proposed.push(r.goal.id);
      lines.push(this.reportText(r, check || slots.length > 0, slots, propose));
    }
    if (check) {
      this.markProposed(proposed);
      if (!proposed.length) return "Nothing to propose: every goal is on track, reached, or already has its slots. Answer exactly NOTHING.";
    }
    if (archived) {
      const gone = this.goals(true).filter((g) => g.archivedAt);
      if (gone.length) lines.push(`Archived: ${gone.map((g) => `« ${g.title} » (id ${g.id})`).join(", ")}.`);
    }
    return lines.join("\n\n");
  }

  private reportText(r: GoalReport, withSlots: boolean, slots: Interval[] = [], propose = false): string {
    const { goal: g, progress: p, range } = r;
    const period = g.period === "week" ? `semaine du ${dayLabel(range.start)} au ${dayLabel(range.end)}` : `mois du ${dayLabel(range.start)} au ${dayLabel(range.end)}`;
    const out = [`🎯 « ${g.title} » (id ${g.id}) : ${goalRule(g)}${g.botId ? "" : " (no bot follows it: goal_save with its id to follow it)"}`];
    out.push(`  ${period} : ${p.done} / ${p.target}, ${STATUS_LABELS[p.status]}${p.remaining ? `. Reste ${p.remaining} en ${p.daysLeft} jour${p.daysLeft > 1 ? "s" : ""}, aujourd'hui compris` : ""}.`);
    if (r.days.length) out.push(`  Fait : ${r.days.map((d) => `${dayLabel(d.day)}${d.what.length ? ` ${d.what.join(", ")}` : d.count > 1 ? ` ×${d.count}` : ""}`).join(" ; ")}.`);
    if (r.planned.length) out.push(`  Créneaux déjà bloqués : ${r.planned.map((s) => slotLabel(s, this.tz)).join(" ; ")}.`);
    if (r.error) out.push(`  ⚠️ ${r.error}.`);
    if (withSlots && slots.length) {
      const shown = slots.slice(0, Math.max(MAX_SHOWN_SLOTS, p.remaining - r.planned.length + 2));
      out.push(`  ${propose ? "To propose" : "Free slots"} (label = start for goal_block): ${shown.map((s) => `${slotLabel(s, this.tz)} = ${new Date(s.start).toISOString()}`).join(" ; ")}.`);
      if (shown.length < p.remaining - r.planned.length) out.push("  Not enough free days left in the period for everything missing.");
    }
    return out.join("\n");
  }

  // ---- Background ----

  /** After a Muscu session: the widgets show it without waiting for the next refresh. */
  refreshSoon() {
    if (this.soon) clearTimeout(this.soon);
    this.soon = setTimeout(() => void this.refresh().catch(() => {}), 5_000);
    this.soon.unref?.();
  }

  start() {
    const every = this.o.intervalMs ?? DEFAULT_INTERVAL_MS;
    this.timer = setInterval(() => {
      const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: this.tz, hour: "2-digit", hourCycle: "h23" }).format(new Date(this.now())));
      // Each Health read wakes the iPhone: none at night.
      if (hour >= 7 && hour < 23) void this.refresh().catch((e) => console.error("[goals] refresh:", e));
    }, every);
    this.timer.unref?.();
  }

  stop() {
    clearInterval(this.timer);
    if (this.soon) clearTimeout(this.soon);
  }
}

const WIDGET_HINT =
  "Offer once to put it on the Home Screen: widget_save with a progress or list block whose sql reads v_objectifs, e.g. SELECT titre AS title, progression AS value, statut AS subtitle, CASE statut WHEN 'Atteint' THEN 'checkmark.circle.fill' WHEN 'En retard' THEN 'exclamationmark.circle' ELSE 'circle.dashed' END AS symbol FROM v_objectifs WHERE archived_at IS NULL (or SELECT fait AS value, cible AS total … WHERE id = '<id>' for one goal's bar).";
