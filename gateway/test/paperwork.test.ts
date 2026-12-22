import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDataDb } from "../src/data/db";
import { LEAD_DAYS, paperInput, Papers, remindAt } from "../src/paperwork/papers";
import { PaperworkTools } from "../src/paperwork/service";
import { trainClaim } from "../src/paperwork/trains";
import { startTestApp, type TestApp } from "./helpers";

/** 17 December 2026, 10:30 in Paris. */
const NOW = Date.parse("2026-12-17T09:30:00Z");
const iso = (t: number | undefined) => (t === undefined ? undefined : new Date(t).toISOString());

const dirs: string[] = [];
function db() {
  const dir = mkdtempSync(join(tmpdir(), "nuo-paperwork-"));
  dirs.push(dir);
  return openDataDb(join(dir, "data.db"));
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const TAX = {
  title: "Avis de taxe foncière 2026",
  sender: "DGFiP",
  category: "Impôts",
  reference: "26 75 1234567 89",
  received: "2026-12-10",
  amount: 1248,
  summary: "Taxe foncière de l'appartement rue des Martyrs, à payer en ligne avant le 15 janvier.",
  deadlines: [{ title: "Payer la taxe foncière", date: "2027-01-15", kind: "payment", amount: 1248 }],
};

const INSURANCE = {
  title: "Contrat habitation",
  sender: "MAIF",
  category: "Assurance",
  reference: "HAB-4471209",
  deadlines: [
    { title: "Résilier avant reconduction", date: "2027-01-31", kind: "termination" },
    { title: "Rendez-vous expert sinistre", date: "2026-12-22T14:30", kind: "appointment" },
  ],
};

describe("reminder times", () => {
  test("ahead of the deadline by its lead, at 9:00 Paris", () => {
    expect(iso(remindAt("2027-01-15", LEAD_DAYS.payment, NOW))).toBe("2027-01-12T08:00:00.000Z");
    expect(iso(remindAt("2027-01-31", LEAD_DAYS.termination, NOW))).toBe("2027-01-17T08:00:00.000Z");
    // Summer time: 9:00 in Paris is 7:00 UTC.
    expect(iso(remindAt("2027-07-01", 0, NOW))).toBe("2027-07-01T07:00:00.000Z");
  });

  test("an appointment is recalled the day before at its own time", () => {
    expect(iso(remindAt("2026-12-22T14:30", LEAD_DAYS.appointment, NOW))).toBe("2026-12-21T13:30:00.000Z");
  });

  test("a lead already past falls on the next morning, a deadline past gets nothing", () => {
    expect(iso(remindAt("2026-12-19", LEAD_DAYS.payment, NOW))).toBe("2026-12-18T08:00:00.000Z");
    // Due tonight: no morning left, so right away.
    expect(remindAt("2026-12-17", LEAD_DAYS.payment, NOW)).toBe(NOW + 60_000);
    expect(remindAt("2026-12-16", LEAD_DAYS.payment, NOW)).toBeUndefined();
  });
});

describe("papers", () => {
  test("a document gets its row and a reminder per deadline", () => {
    const d = db();
    const papers = new Papers(d, () => NOW);
    const saved = papers.save(paperInput(INSURANCE));
    expect(saved.updated).toBe(false);
    expect(saved.deadlines.map((x) => [x.title, x.remindAt])).toEqual([
      ["Résilier avant reconduction", "2027-01-17T08:00:00.000Z"],
      ["Rendez-vous expert sinistre", "2026-12-21T13:30:00.000Z"],
    ]);
    const row = d.query("SELECT * FROM v_papiers").get() as Record<string, string>;
    expect(row).toMatchObject({ titre: "Contrat habitation", expediteur: "MAIF", categorie: "Assurance", prochaine_echeance: "2026-12-22" });
    const reminders = d.query("SELECT title, notes, priority, source_ref FROM reminders ORDER BY due_at").all() as Record<string, string>[];
    expect(reminders.map((r) => r.title)).toEqual(["Rendez-vous expert sinistre", "Résilier avant reconduction"]);
    expect(reminders[1]!.notes).toContain("Contrat habitation · MAIF · réf. HAB-4471209\nÉchéance : 31 janvier 2027");
    expect(reminders[1]!.notes).toContain(`nuo://data/papiers/${saved.id}`);
    expect(reminders[1]!.source_ref).toStartWith(`papiers:${saved.id}:2027-01-31:termination:`);
    // Every change is recorded, so the user can undo it from the app.
    expect((d.query("SELECT count(*) AS n FROM _history WHERE table_name = 'papiers'").get() as { n: number }).n).toBeGreaterThan(0);
  });

  test("saving it again moves its reminders and drops the deadlines it lost", () => {
    const d = db();
    const papers = new Papers(d, () => NOW);
    const first = papers.save(paperInput(INSURANCE));
    const again = papers.save(paperInput({ ...INSURANCE, deadlines: [{ title: "Résilier avant reconduction", date: "2027-01-31", kind: "termination", remind_days_before: 21 }] }));
    expect(again).toMatchObject({ id: first.id, updated: true });
    expect(again.deadlines[0]!.reminderId).toBe(first.deadlines[0]!.reminderId!);
    const open = d.query("SELECT title, due_at FROM reminders WHERE archived_at IS NULL").all();
    expect(open).toEqual([{ title: "Résilier avant reconduction", due_at: "2027-01-10T08:00:00.000Z" }]);
    expect((d.query("SELECT count(*) AS n FROM papiers").get() as { n: number }).n).toBe(1);
  });

  test("a reminder already done is left alone", () => {
    const d = db();
    const papers = new Papers(d, () => NOW);
    const first = papers.save(paperInput(TAX));
    d.query("UPDATE reminders SET done_at = ? WHERE id = ?").run(new Date(NOW).toISOString(), first.deadlines[0]!.reminderId!);
    papers.save(paperInput({ ...TAX, summary: "Payée." }));
    expect(d.query("SELECT count(*) AS n FROM reminders WHERE archived_at IS NULL AND done_at IS NULL").get()).toEqual({ n: 0 });
    expect(papers.upcoming(60)).toMatchObject([{ title: "Payer la taxe foncière", done: true }]);
  });

  test("just after midnight, today is the Paris day", () => {
    const papers = new Papers(db(), () => Date.parse("2027-01-15T23:30:00Z"));
    papers.save(paperInput({ ...TAX, deadlines: [{ title: "Dernier rappel", date: "2027-01-16", kind: "payment" }] }));
    expect(papers.upcoming(0)).toMatchObject([{ title: "Dernier rappel" }]);
  });

  test("bad input says what to fix", () => {
    expect(() => paperInput({ title: "Facture EDF" })).toThrow("deadlines is required");
    expect(() => paperInput({ ...TAX, category: "Divers" })).toThrow("category must be one of");
    const papers = new Papers(db(), () => NOW);
    expect(() => papers.save(paperInput({ ...TAX, deadlines: [{ title: "Payer", date: "15/01/2027" }] }))).toThrow("deadlines[0].date must be YYYY-MM-DD");
    expect(() => papers.save(paperInput({ ...TAX, deadlines: [{ title: "Payer", date: "2027-02-30" }] }))).toThrow("deadlines[0].date");
    expect(() => papers.save(paperInput({ ...TAX, deadlines: [{ title: "Payer", date: "2027-01-15", kind: "pay" }] }))).toThrow("deadlines[0].kind");
  });
});

describe("paperwork tools", () => {
  test("paperwork_save answers with the card and the link, paperwork_deadlines lists what is coming", () => {
    const tools = new PaperworkTools(db(), () => NOW);
    const saved = tools.call("paperwork_save", { ...TAX, deadlines: [...TAX.deadlines, { title: "Contester le montant", date: "2026-12-01", kind: "reply" }] });
    const card = JSON.parse(saved.split("\n")[0]!.slice("::facts ".length));
    expect(card.title).toBe("Avis de taxe foncière 2026 · DGFiP");
    expect(card.items[0]).toEqual({ label: "Payer la taxe foncière · 1248,00 €", value: "15 janvier 2027 · rappel mar. 12 janv., 09:00" });
    expect(card.items[1].value).toBe("1 décembre 2026 (passée)");
    expect(saved).toContain("Filed in Papiers: [Avis de taxe foncière 2026](nuo://data/papiers/");
    expect(saved).toContain("Already past: Contester le montant (1 décembre 2026)");
    const list = tools.call("paperwork_deadlines", { days: 60 });
    expect(list).toContain("- 15 janvier 2027: Payer la taxe foncière (1248,00 €) · Avis de taxe foncière 2026, DGFiP");
    expect(list).toContain("- 1 décembre 2026: Contester le montant");
    expect(tools.call("paperwork_deadlines", { days: 10 })).not.toContain("taxe foncière (1248");
  });
});

describe("late trains", () => {
  const TGV = { operator: "tgv_inoui" as const, price: 87, delayMinutes: 45, date: "2026-12-15", train: "6123", from: "Paris Gare de Lyon", to: "Marseille Saint-Charles", reference: "QXRT7K", passenger: "Julie Martin" };

  test("G30: from 30 minutes, whatever the cause", () => {
    const c = trainClaim(TGV, "2026-12-17");
    expect(c).toMatchObject({ percent: 25, amount: 21.75, deadline: "2027-03-15", automatic: false, expired: false, claimUrl: "https://tout-oui.sncf.com/" });
    expect(c.payment).toBe("a voucher (bon d'achat)");
    expect(c.subject).toBe("Demande d'indemnisation : retard de 45 minutes, train 6123 Paris Gare de Lyon → Marseille Saint-Charles du 15 décembre 2026");
    expect(c.body).toContain("- Référence de dossier : QXRT7K");
    expect(c.body).toContain("Au titre de la Garantie G30 de SNCF Voyageurs, ce retard ouvre droit à une compensation de 25 % du prix du billet, soit 21,75 €.");
    expect(c.body).toEndWith("Cordialement,\nJulie Martin");
    expect(trainClaim({ ...TGV, delayMinutes: 130, cause: "tempête" }, "2026-12-17")).toMatchObject({ percent: 50, amount: 43.5, warnings: [] });
    expect(trainClaim({ ...TGV, delayMinutes: 200 }, "2026-12-17").percent).toBe(75);
    expect(trainClaim({ ...TGV, delayMinutes: 75 }, "2026-12-17").body).toContain("par virement bancaire");
    expect(trainClaim({ ...TGV, delayMinutes: 25 }, "2026-12-17")).toMatchObject({ percent: 0, amount: 0 });
  });

  test("OUIGO pays by itself, from an hour", () => {
    expect(trainClaim({ ...TGV, operator: "ouigo", price: 39, delayMinutes: 50 }, "2026-12-17").percent).toBe(0);
    const c = trainClaim({ ...TGV, operator: "ouigo", price: 39, delayMinutes: 125 }, "2026-12-17");
    expect(c).toMatchObject({ percent: 50, amount: 19.5, automatic: true });
    expect(c.deadline).toBeUndefined();
  });

  test("the legal minimum elsewhere: 3 months to claim, not for exceptional circumstances", () => {
    const ter = trainClaim({ ...TGV, operator: "ter", price: 18.4, delayMinutes: 70, date: "2026-11-30", cause: "personnes sur les voies" }, "2026-12-17");
    expect(ter).toMatchObject({ percent: 25, amount: 4.6, deadline: "2027-02-28" });
    expect(ter.warnings.join(" ")).toContain("exceptional circumstance");
    expect(ter.body).toContain("règlement (UE) 2021/782");
    const old = trainClaim({ ...TGV, date: "2026-08-01" }, "2026-12-17");
    expect(old).toMatchObject({ expired: true, deadline: "2026-10-30" });
    expect(() => trainClaim({ ...TGV, price: 0 }, "2026-12-17")).toThrow("price");
  });
});

describe("routes", () => {
  let t: TestApp | undefined;
  afterEach(async () => {
    await t?.close();
    t = undefined;
  });

  test("bots reach the paperwork tools with the local token, the papers show as a collection", async () => {
    t = await startTestApp({ localToken: "local-test-token" });
    const call = (name: string, args: unknown, token = "local-test-token") => t!.api("POST", `/api/scan/tools/${name}`, args, token);
    const saved = await call("paperwork_save", { ...INSURANCE, deadlines: [{ title: "Résilier avant reconduction", date: "2099-01-31", kind: "termination" }] });
    expect(saved.data.text).toStartWith("::facts ");
    expect((await t.api("GET", "/api/data/collections/papiers/rows")).data.total).toBe(1);
    const claim = await call("train_delay_claim", { operator: "intercites", price: 64, delay_minutes: 95, date: "2026-12-15", train: "3631" });
    expect(claim.data.text).toContain("Intercités: 25 % of the ticket, 16,00 €");
    expect(claim.data.text).toContain("Subject: Demande d'indemnisation : retard de 1 h 35, train 3631 du 15 décembre 2026");
    expect((await call("paperwork_save", { title: "Facture" })).status).toBe(400);
    expect((await call("train_delay_claim", { operator: "thalys", price: 10, delay_minutes: 90, date: "2026-12-15" })).status).toBe(400);
    expect((await call("paperwork_deadlines", {}, t.token)).status).toBe(404);
  });
});
