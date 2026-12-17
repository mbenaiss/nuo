import type { Database } from "bun:sqlite";
import { REMINDER_TZ } from "../data/reminders";
import { wallTime } from "../scheduler/cron";
import { TRAIN_OPERATORS, type TrainOperator } from "./kinds";
import { PaperError, paperInput, Papers, type SavedPaper, type UpcomingDeadline } from "./papers";
import { euros, frenchDate, trainClaim, TrainClaimError } from "./trains";

export class PaperworkInputError extends Error {}

const fmtWhen = (iso: string) => new Intl.DateTimeFormat("fr-FR", { timeZone: REMINDER_TZ, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const fmtDeadline = (date: string) => `${frenchDate(date.slice(0, 10))}${date.length > 10 ? ` à ${date.slice(11, 16)}` : ""}`;

/** The `::facts` card of a filed document: each deadline and when its reminder rings. */
export function paperCard(p: SavedPaper): string {
  const items = p.deadlines.map((d) => ({
    label: `${d.title}${d.amount !== undefined ? ` · ${euros(d.amount)}` : ""}`,
    value: `${fmtDeadline(d.date)}${d.past ? " (passée)" : d.remindAt ? ` · rappel ${fmtWhen(d.remindAt)}` : ""}`,
  }));
  return `::facts ${JSON.stringify({ title: `${p.title}${p.sender ? ` · ${p.sender}` : ""}`, items })}`;
}

function describe(d: UpcomingDeadline): string {
  return `- ${fmtDeadline(d.date)}: ${d.title}${d.amount !== undefined ? ` (${euros(d.amount)})` : ""} · ${d.paper}${d.sender ? `, ${d.sender}` : ""}${d.done ? " · done" : d.remindAt ? ` · reminder ${fmtWhen(d.remindAt)}` : ""} [nuo://data/papiers/${d.paperId}]`;
}

/** The `nuo` MCP tools of src/paperwork/tools.ts; each answer is text the agent relays, cards included. */
export class PaperworkTools {
  readonly papers: Papers;

  constructor(
    db: Database,
    private clock: () => number = Date.now,
  ) {
    this.papers = new Papers(db, clock);
  }

  private today(): string {
    const w = wallTime(this.clock(), REMINDER_TZ);
    return `${w.year}-${String(w.month).padStart(2, "0")}-${String(w.day).padStart(2, "0")}`;
  }

  call(name: string, a: Record<string, unknown>): string {
    try {
      switch (name) {
        case "paperwork_save":
          return this.save(a);
        case "paperwork_deadlines": {
          const days = a.days === undefined ? 60 : Number(a.days);
          if (!Number.isFinite(days) || days < 1 || days > 730) throw new PaperworkInputError("days must be between 1 and 730");
          const list = this.papers.upcoming(Math.round(days));
          if (!list.length) return `No deadline of a filed document within ${Math.round(days)} days.`;
          return `${list.length} deadline(s):\n${list.map(describe).join("\n")}`;
        }
        case "train_delay_claim":
          return this.train(a);
        default:
          throw new PaperworkInputError(`unknown tool ${name}`);
      }
    } catch (e) {
      if (e instanceof PaperError || e instanceof TrainClaimError) throw new PaperworkInputError(e.message);
      throw e;
    }
  }

  private save(a: Record<string, unknown>): string {
    const p = this.papers.save(paperInput(a));
    const set = p.deadlines.filter((d) => d.remindAt);
    const past = p.deadlines.filter((d) => d.past);
    return [
      p.deadlines.length ? paperCard(p) : "",
      `${p.updated ? "Updated" : "Filed"} in Papiers: [${p.title}](nuo://data/papiers/${p.id}).`,
      set.length ? `${set.length} reminder(s) set; they go off by themselves on the user's devices.` : "No reminder: the document has no deadline ahead.",
      past.length ? `Already past: ${past.map((d) => `${d.title} (${fmtDeadline(d.date)})`).join(", ")}. Tell the user, and what can still be done.` : "",
      p.deadlines.length ? "Copy the ::facts line as it is, alone on its line, and the link to the document." : "",
    ]
      .filter(Boolean)
      .join("\n");
  }

  private train(a: Record<string, unknown>): string {
    const str = (k: string) => (typeof a[k] === "string" && (a[k] as string).trim() ? (a[k] as string).trim().slice(0, 200) : undefined);
    const operator = str("operator") as TrainOperator | undefined;
    if (!operator || !TRAIN_OPERATORS.includes(operator)) throw new PaperworkInputError(`operator must be one of ${TRAIN_OPERATORS.join(", ")}`);
    const c = trainClaim(
      {
        operator,
        price: Number(a.price),
        delayMinutes: Number(a.delay_minutes),
        date: str("date") ?? "",
        ...(str("train") ? { train: str("train") } : {}),
        ...(str("from") ? { from: str("from") } : {}),
        ...(str("to") ? { to: str("to") } : {}),
        ...(str("reference") ? { reference: str("reference") } : {}),
        ...(str("passenger") ? { passenger: str("passenger") } : {}),
        ...(str("cause") ? { cause: str("cause") } : {}),
      },
      this.today(),
    );
    if (!c.percent) return c.warnings.join("\n");
    const lines = [
      `${c.operatorName}: ${c.percent} % of the ticket, ${euros(c.amount)}, as ${c.payment}.`,
      c.automatic ? `Automatic: ${c.channel} (${c.claimUrl}).` : `Claim by ${c.deadline} through ${c.channel}: ${c.claimUrl}`,
      ...c.warnings,
    ];
    if (c.automatic) {
      lines.push("No draft needed, unless the vouchers have not come after 15 days: then put the claim below in a gmail_draft to OUIGO's customer service.");
    }
    lines.push(
      "",
      "Claim, for gmail_draft (keep it as it is, in French, the operator's language):",
      `Subject: ${c.subject}`,
      "Body:",
      c.body,
    );
    if (!c.expired && !c.automatic) {
      lines.push("", `Offer a reminder before ${c.deadline} if the user does not send it today.`);
    }
    return lines.join("\n");
  }
}
