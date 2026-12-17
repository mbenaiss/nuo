import { TRAIN_OPERATORS, type TrainOperator } from "./kinds";

/**
 * Compensation for a late train, as the operators published it (read December 2026):
 * - SNCF Voyageurs, Garantie G30 (TGV INOUI, Intercités): from 30 min late at the destination, whatever the cause,
 *   25 % up to 2 h, 50 % up to 3 h, 75 % beyond; a voucher under 1 h, a transfer possible from 1 h; claim within
 *   90 days on the TOUTOUI form (sncf-voyageurs.com, « En cas de retard »).
 * - OUIGO: automatic from 1 h, 25 % up to 2 h, 50 % beyond, as vouchers sent by email within a few days.
 * - Everything else (TER, Eurostar, foreign operators): the legal minimum, EU regulation 2021/782 and the French
 *   transport code: 25 % from 1 h, 50 % from 2 h, written claim within 3 months, paid within a month; nothing for
 *   "exceptional circumstances" (weather, people on the tracks, cable theft…), a staff strike is not one. Regions
 *   may exempt a TER journey of its own.
 */


interface Tier {
  from: number;
  percent: number;
}

interface Rule {
  name: string;
  tiers: Tier[];
  /** Days after the trip to claim; undefined when nothing is to be claimed. */
  claimDays?: number;
  claimMonths?: number;
  automatic?: boolean;
  /** The guarantee pays whatever the cause of the delay. */
  anyCause?: boolean;
  claimUrl: string;
  channel: string;
  payment: (minutes: number) => string;
}

const G30_TIERS: Tier[] = [
  { from: 30, percent: 25 },
  { from: 120, percent: 50 },
  { from: 180, percent: 75 },
];
const EU_TIERS: Tier[] = [
  { from: 60, percent: 25 },
  { from: 120, percent: 50 },
];

const G30: Omit<Rule, "name"> = {
  tiers: G30_TIERS,
  claimDays: 90,
  anyCause: true,
  claimUrl: "https://tout-oui.sncf.com/",
  channel: "SNCF Voyageurs' online form TOUTOUI (Garantie G30), with the SNCF Connect login and the booking reference; SNCF takes no claim by email",
  payment: (m) => (m < 60 ? "a voucher (bon d'achat)" : "a voucher, or a bank transfer if the traveller asks for it (delay of 1 h or more)"),
};

const RULES: Record<TrainOperator, Rule> = {
  tgv_inoui: { name: "TGV INOUI", ...G30 },
  intercites: { name: "Intercités", ...G30 },
  ouigo: {
    name: "OUIGO",
    tiers: EU_TIERS,
    automatic: true,
    claimUrl: "https://www.ouigo.com/contact",
    channel: "nothing to claim: OUIGO sends the vouchers by itself, by email, within a few days; without them after 15 days, write to OUIGO's customer service",
    payment: () => "vouchers sent by email",
  },
  ter: {
    name: "TER",
    tiers: EU_TIERS,
    claimMonths: 3,
    claimUrl: "https://www.sncf-voyageurs.com/fr/contactez-nous/en-cas-de-retard/ter-transilien/",
    channel:
      "the region's TER customer service (its contact form, chosen by region on that page); a TER journey booked with a TGV INOUI or Intercités on the same ticket is claimed on TOUTOUI instead. A region may exempt its own TER from the legal minimum: the claim may get less, or nothing",
    payment: () => "cash on request (a voucher only if the traveller accepts it)",
  },
  eurostar: {
    name: "Eurostar",
    tiers: EU_TIERS,
    claimMonths: 3,
    claimUrl: "https://www.eurostar.com/fr-fr/voyage/informations-trafic/politique-de-compensation",
    channel: "Eurostar's online compensation form, with the booking reference (PNR) and the ticket number (TCN, in the booking's fare conditions); Eurostar may offer more as vouchers than in cash",
    payment: () => "cash, or more as an e-voucher if the traveller prefers",
  },
  other: {
    name: "Train",
    tiers: EU_TIERS,
    claimMonths: 3,
    claimUrl: "https://europa.eu/youreurope/citizens/travel/passenger-rights/rail/index_fr.htm",
    channel: "a written claim to the operator (its form or its customer service address); EU regulation 2021/782 gives a standard form whose use is optional",
    payment: () => "cash on request (a voucher only if the traveller accepts it), paid within a month",
  },
};

export class TrainClaimError extends Error {}

export interface TrainDelay {
  operator: TrainOperator;
  /** What was paid for the late trip, in euros (one way, options excluded). */
  price: number;
  delayMinutes: number;
  /** YYYY-MM-DD */
  date: string;
  train?: string;
  from?: string;
  to?: string;
  reference?: string;
  passenger?: string;
  cause?: string;
}

export interface TrainClaim {
  operatorName: string;
  percent: number;
  amount: number;
  payment?: string;
  automatic: boolean;
  /** Last day to claim, YYYY-MM-DD; undefined for an automatic compensation. */
  deadline?: string;
  expired: boolean;
  channel: string;
  claimUrl: string;
  warnings: string[];
  subject: string;
  body: string;
}

/** A cause that rules out the legal minimum (not the G30); a strike of the operator's own staff is not one. */
const EXCEPTIONAL = /(m[ée]t[ée]o|tempête|storm|neige|snow|inondation|flood|orage|canicule|personnes? sur les voies|people on the tracks|vol de c[âa]bles?|cable theft|accident de personne|colis suspect|suspicious package|malveillance|sabotage|attentat|terror|police|incendie aux abords|catastrophe)/i;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function addDays(day: string, days: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function addMonths(day: string, months: number): string {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  const last = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))).toISOString().slice(0, 10);
}

export const frenchDate = (day: string) => new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${day}T00:00:00Z`));
export const euros = (n: number) => `${n.toFixed(2).replace(".", ",")} €`;
const duration = (m: number) => (m < 60 ? `${m} minutes` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`);

export function trainClaim(d: TrainDelay, today: string): TrainClaim {
  const rule = RULES[d.operator];
  if (!rule) throw new TrainClaimError(`operator must be one of ${TRAIN_OPERATORS.join(", ")}`);
  if (!Number.isFinite(d.price) || d.price <= 0 || d.price > 5000) throw new TrainClaimError("price must be what was paid for the trip, in euros");
  if (!Number.isFinite(d.delayMinutes) || d.delayMinutes < 0 || d.delayMinutes > 3 * 24 * 60) throw new TrainClaimError("delay_minutes must be the delay at the destination, in minutes");
  if (!DATE.test(d.date) || Number.isNaN(Date.parse(d.date))) throw new TrainClaimError("date must be YYYY-MM-DD");
  const minutes = Math.round(d.delayMinutes);
  const percent = [...rule.tiers].reverse().find((t) => minutes >= t.from)?.percent ?? 0;
  const amount = Math.round(d.price * percent) / 100;
  const deadline = rule.automatic ? undefined : rule.claimDays ? addDays(d.date, rule.claimDays) : addMonths(d.date, rule.claimMonths ?? 3);
  const warnings: string[] = [];
  if (!percent) warnings.push(`Below ${rule.tiers[0]!.from} minutes late at the destination, ${rule.name} owes nothing: no claim to prepare.`);
  if (deadline && deadline < today) warnings.push(`The claim period ended on ${deadline}: the operator may refuse it.`);
  if (percent && !rule.anyCause && d.cause && EXCEPTIONAL.test(d.cause)) {
    warnings.push(`The cause given ("${d.cause}") may count as an exceptional circumstance, which rules out the legal compensation; a strike of the operator's own staff does not.`);
  }
  if (percent && !rule.anyCause && amount < 4) warnings.push("The operator may set a threshold of up to 4 € below which it pays nothing.");

  const trip = [d.train ? `train ${d.train}` : "train", d.from && d.to ? `${d.from} → ${d.to}` : ""].filter(Boolean).join(" ");
  const subject = `Demande d'indemnisation : retard de ${duration(minutes)}, ${trip} du ${frenchDate(d.date)}`;
  const facts = [
    `- Date du voyage : ${frenchDate(d.date)}`,
    d.train ? `- Train : ${rule.name} n° ${d.train}` : `- Transporteur : ${rule.name}`,
    d.from && d.to ? `- Trajet : ${d.from} → ${d.to}` : "",
    d.reference ? `- Référence de dossier : ${d.reference}` : "",
    `- Retard à l'arrivée à destination : ${duration(minutes)}`,
    `- Prix payé pour ce trajet : ${euros(d.price)}`,
  ].filter(Boolean);
  const basis = rule.anyCause
    ? `Au titre de la Garantie G30 de SNCF Voyageurs, ce retard ouvre droit à une compensation de ${percent} % du prix du billet, soit ${euros(amount)}.`
    : `Conformément au règlement (UE) 2021/782 sur les droits des voyageurs ferroviaires, ce retard ouvre droit à une indemnisation de ${percent} % du prix du billet, soit ${euros(amount)}.`;
  const how = rule.anyCause && minutes >= 60 ? "Je souhaite être indemnisé(e) par virement bancaire." : rule.anyCause ? "" : "Je souhaite être indemnisé(e) en numéraire, par virement bancaire.";
  const body = [
    "Madame, Monsieur,",
    "",
    `J'ai voyagé le ${frenchDate(d.date)} à bord du ${trip}, arrivé à destination avec ${duration(minutes)} de retard.`,
    "",
    ...facts,
    "",
    basis,
    ...(how ? [how] : []),
    "",
    "Je joins mon billet et, le cas échéant, le bulletin de retard. Je vous remercie de bien vouloir traiter ma demande.",
    "",
    "Cordialement,",
    d.passenger ?? "",
  ]
    .join("\n")
    .trimEnd();
  return {
    operatorName: rule.name,
    percent,
    amount,
    ...(percent ? { payment: rule.payment(minutes) } : {}),
    automatic: !!rule.automatic,
    ...(deadline ? { deadline } : {}),
    expired: !!deadline && deadline < today,
    channel: rule.channel,
    claimUrl: rule.claimUrl,
    warnings,
    subject,
    body,
  };
}
