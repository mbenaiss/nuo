import type { Database } from "bun:sqlite";
import { asApp, NOW_SQL } from "../data/db";
import { REMINDER_TZ, Reminders } from "../data/reminders";
import { wallTime, zonedToUtc } from "../scheduler/cron";
import { DEADLINE_KINDS, PAPER_CATEGORIES, type DeadlineKind } from "./kinds";
import { euros, frenchDate } from "./trains";

/**
 * A letter, bill or contract a bot read from a scan: a row of the `papiers` collection, and a reminder per deadline,
 * set some days ahead of it by its kind. Saving the same document again (same sender and reference, or same title)
 * updates it: its reminders move with their deadline, those of a deadline it no longer has are archived.
 */

/** Days between the reminder and the deadline: enough to pay, to send a registered letter, to renew a passport. */
export const LEAD_DAYS: Record<DeadlineKind, number> = {
  payment: 3,
  termination: 14,
  renewal: 30,
  reply: 5,
  appointment: 1,
  expiry: 30,
  other: 3,
};

const PRIORITY: Record<DeadlineKind, number> = { payment: 2, termination: 2, renewal: 1, reply: 2, appointment: 1, expiry: 1, other: 1 };
const REMIND_HOUR = 9;
const SOURCE = "papiers";

export class PaperError extends Error {}

export interface DeadlineInput {
  title: string;
  /** YYYY-MM-DD, or YYYY-MM-DDTHH:MM (Paris) for an appointment. */
  date: string;
  kind?: DeadlineKind;
  amount?: number;
  remindDaysBefore?: number;
  notes?: string;
}

export interface PaperInput {
  title: string;
  sender?: string;
  category?: string;
  reference?: string;
  received?: string;
  amount?: number;
  summary?: string;
  original?: string;
  deadlines: DeadlineInput[];
}

export interface SavedDeadline {
  title: string;
  date: string;
  kind: DeadlineKind;
  amount?: number;
  /** The reminder's time, ISO; absent for a deadline already past. */
  remindAt?: string;
  reminderId?: string;
  past: boolean;
}

export interface SavedPaper {
  id: string;
  title: string;
  sender?: string;
  updated: boolean;
  deadlines: SavedDeadline[];
}

export interface UpcomingDeadline {
  paperId: string;
  paper: string;
  sender?: string;
  title: string;
  date: string;
  kind: DeadlineKind;
  amount?: number;
  remindAt?: string;
  done: boolean;
}

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_TIME = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})$/;

const text = (v: unknown, max: number): string | undefined => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
const money = (v: unknown, field: string): number | undefined => {
  if (v === undefined || v === null || v === "") return undefined;
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 10_000_000) throw new PaperError(`${field} must be an amount in euros`);
  return Math.round(v * 100) / 100;
};

/** A Paris wall-clock time as an instant; the day may overflow its month. */
function paris(year: number, month: number, day: number, hour: number, minute: number): number {
  const d = new Date(Date.UTC(year, month - 1, day));
  return zonedToUtc(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), hour, minute, REMINDER_TZ);
}

/** The deadline as an instant: the given time, or the end of that Paris day. */
function deadlineInstant(date: string): number {
  const t = DAY_TIME.exec(date);
  if (t) return paris(+t[1]!, +t[2]!, +t[3]!, +t[4]!, +t[5]!);
  const d = DAY.exec(date)!;
  return paris(+d[1]!, +d[2]!, +d[3]!, 23, 59);
}

const HOUR = 3_600_000;

/**
 * When to remind: `lead` days before, at 9:00 Paris (an appointment with a time: at that time). Once that moment has
 * passed, the next 9:00 that is still an hour before the deadline, else in a minute. Undefined once it is past.
 */
export function remindAt(date: string, lead: number, now: number): number | undefined {
  const deadline = deadlineInstant(date);
  if (deadline <= now) return undefined;
  const [y, m, d] = date.slice(0, 10).split("-").map(Number) as [number, number, number];
  const timed = DAY_TIME.exec(date);
  const wanted = timed && lead > 0 ? paris(y, m, d - lead, +timed[4]!, +timed[5]!) : paris(y, m, d - lead, REMIND_HOUR, 0);
  if (wanted > now && wanted <= deadline - HOUR) return wanted;
  if (wanted > now) return Math.max(now + 60_000, deadline - HOUR);
  const w = wallTime(now, REMINDER_TZ);
  const nextMorning = paris(w.year, w.month, w.day + (w.hour >= REMIND_HOUR ? 1 : 0), REMIND_HOUR, 0);
  return nextMorning <= deadline - HOUR ? nextMorning : now + 60_000;
}

function checkDeadline(raw: unknown, i: number): DeadlineInput & { kind: DeadlineKind; key: string } {
  if (!raw || typeof raw !== "object") throw new PaperError(`deadlines[${i}] must be an object`);
  const d = raw as Record<string, unknown>;
  const title = text(d.title, 200);
  if (!title) throw new PaperError(`deadlines[${i}].title is required`);
  const date = typeof d.date === "string" ? d.date.trim().replace(" ", "T") : "";
  const m = DAY.exec(date) ?? DAY_TIME.exec(date);
  const valid = m && !Number.isNaN(Date.parse(`${m[1]}-${m[2]}-${m[3]}T00:00:00Z`)) && new Date(`${m[1]}-${m[2]}-${m[3]}T00:00:00Z`).getUTCDate() === +m[3]!;
  if (!valid) throw new PaperError(`deadlines[${i}].date must be YYYY-MM-DD (or YYYY-MM-DDTHH:MM for an appointment)`);
  const kind = (d.kind ?? "other") as DeadlineKind;
  if (!DEADLINE_KINDS.includes(kind)) throw new PaperError(`deadlines[${i}].kind must be one of ${DEADLINE_KINDS.join(", ")}`);
  const lead = d.remind_days_before ?? d.remindDaysBefore;
  if (lead !== undefined && (typeof lead !== "number" || !Number.isInteger(lead) || lead < 0 || lead > 180)) {
    throw new PaperError(`deadlines[${i}].remind_days_before must be a whole number of days, 0 to 180`);
  }
  return {
    title,
    date,
    kind,
    ...(money(d.amount, `deadlines[${i}].amount`) !== undefined ? { amount: money(d.amount, `deadlines[${i}].amount`) } : {}),
    ...(lead !== undefined ? { remindDaysBefore: lead as number } : {}),
    ...(text(d.notes, 1000) ? { notes: text(d.notes, 1000) } : {}),
    key: `${date.slice(0, 10)}:${kind}:${title.toLowerCase().replace(/\s+/g, " ")}`,
  };
}

/** The tool's arguments (snake_case) as a PaperInput, checked. */
export function paperInput(a: Record<string, unknown>): PaperInput {
  const title = text(a.title, 200);
  if (!title) throw new PaperError("title is required");
  if (!Array.isArray(a.deadlines)) throw new PaperError("deadlines is required: an array, empty when the document has none");
  if (a.deadlines.length > 20) throw new PaperError("20 deadlines at most");
  const category = text(a.category, 40);
  if (category && !PAPER_CATEGORIES.includes(category as (typeof PAPER_CATEGORIES)[number])) throw new PaperError(`category must be one of ${PAPER_CATEGORIES.join(", ")}`);
  const received = text(a.received, 10);
  if (received && !DAY.test(received)) throw new PaperError("received must be YYYY-MM-DD");
  return {
    title,
    deadlines: a.deadlines as DeadlineInput[],
    ...(text(a.sender, 200) ? { sender: text(a.sender, 200) } : {}),
    ...(category ? { category } : {}),
    ...(text(a.reference, 100) ? { reference: text(a.reference, 100) } : {}),
    ...(received ? { received } : {}),
    ...(money(a.amount, "amount") !== undefined ? { amount: money(a.amount, "amount") } : {}),
    ...(text(a.summary, 4000) ? { summary: text(a.summary, 4000) } : {}),
    ...(text(a.original, 500) ? { original: text(a.original, 500) } : {}),
  };
}

type Row = Record<string, string | number | null>;

interface StoredDeadline extends SavedDeadline {
  key: string;
}

export class Papers {
  private reminders: Reminders;

  constructor(
    private db: Database,
    private clock: () => number = Date.now,
  ) {
    this.reminders = new Reminders(db, clock);
  }

  private existing(p: PaperInput): Row | undefined {
    const sender = (p.sender ?? "").toLowerCase();
    const q = p.reference
      ? this.db.query("SELECT * FROM papiers WHERE archived_at IS NULL AND lower(coalesce(reference, '')) = lower(?) AND lower(coalesce(expediteur, '')) = ? LIMIT 1").get(p.reference, sender)
      : this.db.query("SELECT * FROM papiers WHERE archived_at IS NULL AND lower(titre) = lower(?) AND lower(coalesce(expediteur, '')) = ? LIMIT 1").get(p.title, sender);
    return (q as Row | null) ?? undefined;
  }

  save(input: PaperInput): SavedPaper {
    const deadlines = input.deadlines.map(checkDeadline);
    const now = this.clock();
    const current = this.existing(input);
    const id = current
      ? String(current.id)
      : String(
          (asApp(this.db, () => this.db.query("INSERT INTO papiers (titre) VALUES (?) RETURNING id").get(input.title)) as { id: string }).id,
        );
    const reminders = this.db.query(`SELECT * FROM reminders WHERE archived_at IS NULL AND source_ref LIKE ?`).all(`${SOURCE}:${id}:%`) as Row[];
    const byKey = new Map(reminders.map((r) => [String(r.source_ref).slice(`${SOURCE}:${id}:`.length), r]));
    const saved: StoredDeadline[] = [];
    for (const d of deadlines) {
      const at = remindAt(d.date, d.remindDaysBefore ?? LEAD_DAYS[d.kind], now);
      const out: StoredDeadline = { title: d.title, date: d.date, kind: d.kind, ...(d.amount !== undefined ? { amount: d.amount } : {}), past: at === undefined, key: d.key };
      const prior = byKey.get(d.key);
      byKey.delete(d.key);
      if (at !== undefined) {
        const fields = {
          title: d.amount !== undefined ? `${d.title} (${euros(d.amount)})` : d.title,
          notes: this.notes(input, d, id),
          priority: PRIORITY[d.kind],
        };
        const dueAt = new Date(at).toISOString();
        if (prior && !prior.done_at) {
          const moved = Date.parse(String(prior.due_at)) !== at;
          this.reminders.patch(String(prior.id), { ...fields, ...(moved ? { dueAt } : {}) });
          out.reminderId = String(prior.id);
        } else if (!prior) {
          const r = this.reminders.create({ ...fields, dueAt });
          asApp(this.db, () => this.db.query("UPDATE reminders SET source_ref = ? WHERE id = ?").run(`${SOURCE}:${id}:${d.key}`, r.id));
          out.reminderId = r.id;
        } else out.reminderId = String(prior.id);
        out.remindAt = new Date(at).toISOString();
      }
      saved.push(out);
    }
    for (const gone of byKey.values()) if (!gone.done_at) this.reminders.archive(String(gone.id));

    const next = saved
      .filter((d) => !d.past)
      .map((d) => d.date.slice(0, 10))
      .sort()[0];
    asApp(this.db, () =>
      this.db
        .query(
          `UPDATE papiers SET titre = ?, expediteur = ?, categorie = ?, reference = ?, recu_le = ?, montant = ?, prochaine_echeance = ?, resume = ?, original = coalesce(?, original), echeances = ?, updated_at = ${NOW_SQL} WHERE id = ?`,
        )
        .run(
          input.title,
          input.sender ?? null,
          input.category ?? null,
          input.reference ?? null,
          input.received ?? null,
          input.amount ?? null,
          next ?? null,
          input.summary ?? null,
          input.original ?? null,
          JSON.stringify(saved.map(({ key: _key, ...d }) => d)),
          id,
        ),
    );
    return { id, title: input.title, ...(input.sender ? { sender: input.sender } : {}), updated: !!current, deadlines: saved.map(({ key: _key, ...d }) => d) };
  }

  private notes(p: PaperInput, d: DeadlineInput & { kind: DeadlineKind }, id: string): string {
    return [
      `${p.title}${p.sender ? ` · ${p.sender}` : ""}${p.reference ? ` · réf. ${p.reference}` : ""}`,
      `Échéance : ${frenchDate(d.date.slice(0, 10))}${d.date.length > 10 ? ` à ${d.date.slice(11, 16)}` : ""}`,
      d.notes ?? "",
      `nuo://data/papiers/${id}`,
    ]
      .filter(Boolean)
      .join("\n");
  }

  /** The deadlines of the documents due within `days` (and those past, still open, of the last 30 days). */
  upcoming(days: number): UpcomingDeadline[] {
    const now = this.clock();
    const today = new Date(now).toISOString().slice(0, 10);
    const until = new Date(now + days * 86_400_000).toISOString().slice(0, 10);
    const since = new Date(now - 30 * 86_400_000).toISOString().slice(0, 10);
    const rows = this.db.query("SELECT id, titre, expediteur, echeances FROM papiers WHERE archived_at IS NULL").all() as Row[];
    const done = new Set(
      (this.db.query(`SELECT id FROM reminders WHERE source_ref LIKE '${SOURCE}:%' AND (done_at IS NOT NULL OR archived_at IS NOT NULL)`).all() as { id: string }[]).map((r) => r.id),
    );
    const out: UpcomingDeadline[] = [];
    for (const r of rows) {
      let list: SavedDeadline[] = [];
      try {
        list = JSON.parse(String(r.echeances)) as SavedDeadline[];
      } catch {}
      for (const d of list) {
        const day = d.date.slice(0, 10);
        if (day > until || day < since) continue;
        const isDone = !!d.reminderId && done.has(d.reminderId);
        if (day < today && isDone) continue;
        out.push({
          paperId: String(r.id),
          paper: String(r.titre),
          ...(r.expediteur ? { sender: String(r.expediteur) } : {}),
          title: d.title,
          date: d.date,
          kind: d.kind,
          ...(d.amount !== undefined ? { amount: d.amount } : {}),
          ...(d.remindAt ? { remindAt: d.remindAt } : {}),
          done: isDone,
        });
      }
    }
    return out.sort((a, b) => a.date.localeCompare(b.date));
  }
}
