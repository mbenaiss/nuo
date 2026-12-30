import type { Database } from "bun:sqlite";
import { HttpError } from "../bots/service";
import { asApp } from "../data/db";
import { REMINDER_TZ, type Reminders } from "../data/reminders";
import { attachFile } from "../data/routes";
import type { DataStore } from "../data/store";
import type { DataFile } from "../data/types";
import { GoalError, type Goals } from "../goals/service";
import { t, type UiLanguage } from "../i18n/language";
import type { Muscu } from "../muscu/service";
import { wallTime } from "../scheduler/cron";
import { head } from "../text";
import type { Piece, Wardrobe } from "../wardrobe/service";
import type { FinderDeps } from "./finder";
import { IdeaFinds, type Finds } from "./finds";
import { ArchiveError, linkIn, postLink, savedPosts, type PostLink } from "./links";
import { ReadError, type Picture, type Post } from "./reader";
import { cleanReading, isEmoji, readingPrompt, type Details, type Garment, type Kind, type Question, type ReadingRequest, type Subject } from "./reading";

/**
 * What the user saves on Instagram, turned into ideas: they send a Reel, the gateway reads it by itself, files it under
 * a subject (making one when none fits) and draws from it what can be used: a recipe to cook, places on a map, a
 * session for Muscu… Rows of the `idees` collection (src/data/schema/013_idees.sql).
 */
export const IDEAS = "idees";
const TO_READ = "À lire";
const UNSURE = "À préciser";
const FILED = "Rangée";
const UNREADABLE = "Illisible";
const STATUS: Record<string, IdeaStatus> = { [TO_READ]: "reading", [UNSURE]: "asking", [FILED]: "filed", [UNREADABLE]: "unreadable" };
const SHARED = "Partage";
const IMPORTED = "Import";

const NOTE_MAX = 300;
const TRIES = 3;
/** Between two tries at the same post, by how many failed. */
const RETRY_MS = [60_000, 10 * 60_000];
/** Instagram asks everyone to sign in for a while: longer waits, more tries. */
const WALL_MS = [15 * 60_000, 2 * 3600_000, 6 * 3600_000, 12 * 3600_000];
/** An import reads one post every few minutes, like someone going through their own list. */
const IMPORT_EVERY_MS = 3 * 60_000;
const TICK_MS = 30_000;
const LIST_MAX = 3000;
const DAY_MS = 86_400_000;

export type IdeaStatus = "reading" | "asking" | "filed" | "unreadable";

export interface IdeaSummary {
  id: string;
  title: string;
  status: IdeaStatus;
  subject?: string;
  summary?: string;
  author?: string;
  note?: string;
  url: string;
  image?: string;
  savedAt: string;
  doneOn?: string;
  question?: Question;
  imported?: boolean;
}

export interface Idea extends IdeaSummary {
  kind: Kind;
  details: Details;
  caption?: string;
  voice?: string;
  /** Clothes of the post next to those of the wardrobe, in the order of `details.clothes`. */
  wardrobe?: { owned?: { id: string; name: string; image?: string } }[];
  /** What the shops have for them, in the same order; absent when this gateway cannot look. */
  finds?: Finds;
  /** Exercises already in one of the user's sessions, in the order of `details.workout.exercises`. */
  muscu?: { available: boolean; known: boolean[] };
  /** What was already made of it. */
  used: string[];
}

export interface Moment {
  id: string;
  when: "evening" | "weekend" | "again";
}

export interface IdeaList {
  subjects: (Subject & { count: number })[];
  ideas: IdeaSummary[];
  import?: { total: number; read: number; unreadable: number };
  moment?: Moment;
  /** Nuo brings an idea back from time to time with a notification. */
  nudges: boolean;
}

type Row = Record<string, string | number | null>;

export interface IdeasDeps {
  db: Database;
  store: DataStore;
  filesDir: string;
  meta: { get: (key: string) => string | null | undefined; set: (key: string, value: string) => void };
  read: (url: string, o: { thrifty: boolean; silent?: boolean }) => Promise<Post>;
  ask: (prompt: string, pictures: Picture[]) => Promise<string>;
  /** Looks for clothes in the shops; absent without a browser or an agent that can. */
  finder?: FinderDeps;
  reminders: Reminders;
  goals: () => Goals;
  muscu: () => Muscu | undefined;
  wardrobe: Wardrobe;
  /** `quiet`: may wait for the morning digest. */
  notify: (title: string, body: string, url: string, quiet?: boolean) => void;
  language: () => UiLanguage;
  now?: () => number;
  random?: () => number;
  /** False in tests that drive the queue by hand. */
  autoStart?: boolean;
}

const LANGUAGES: Record<string, string> = { fr: "French", en: "English" };
const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);
const parse = <T>(v: unknown): T | undefined => {
  try {
    return typeof v === "string" && v ? (JSON.parse(v) as T) : undefined;
  } catch {
    return undefined;
  }
};

export class Ideas {
  private now: () => number;
  private timer?: ReturnType<typeof setInterval>;
  private working?: Promise<void>;
  private stopped = false;
  /** When a post that failed may be tried again; a restart tries it at once. */
  private later = new Map<string, number>();
  private nextImport = 0;
  /** Asked to be read again on Instagram, though already filed. */
  private again = new Set<string>();
  /** Filed since the last notification. */
  private fresh: string[] = [];

  readonly finds: IdeaFinds;

  constructor(private d: IdeasDeps) {
    this.now = d.now ?? Date.now;
    this.finds = new IdeaFinds({
      db: d.db,
      filesDir: d.filesDir,
      finder: d.finder,
      clothes: (id) => this.clothes(this.row(id)),
      pictures: (id) => this.picturesOf(id),
      done: (id, articles) => {
        if (articles) this.d.notify(t("ideas.found", {}, this.d.language()), t(articles === 1 ? "ideas.foundOne" : "ideas.foundIn", { n: articles, idea: String(this.row(id).titre) }, this.d.language()), `nuo://ideas/${id}`);
      },
      language: () => LANGUAGES[this.d.language()] ?? "English",
      timeZone: REMINDER_TZ,
      now: this.now,
      autoStart: d.autoStart !== false,
    });
  }

  start() {
    if (this.d.autoStart === false) return;
    this.timer = setInterval(() => this.tick(), TICK_MS);
    this.timer.unref?.();
    this.kick();
    this.finds.kick();
  }

  /** The post being read is read again at the next start. */
  stop() {
    this.stopped = true;
    clearInterval(this.timer);
    this.finds.stop();
  }

  private tick() {
    this.kick();
    this.finds.kick();
    try {
      this.nudge();
    } catch (e) {
      console.warn(`[ideas] ${(e as Error).message}`);
    }
  }

  // Coming in

  /** A link the user sent, alone or in a text. The same post sent again keeps its row, and gives it their new note. */
  add(input: { url?: unknown; note?: unknown }, source = SHARED): { idea: IdeaSummary; already: boolean } {
    const link = typeof input.url === "string" ? linkIn(input.url) : undefined;
    if (!link) throw new HttpError(400, t("ideas.notInstagram"));
    const note = typeof input.note === "string" ? head(input.note.trim(), NOTE_MAX) || undefined : undefined;
    const known = this.d.db.query("SELECT * FROM idees WHERE code = ?").get(link.code) as Row | null;
    if (!known) {
      const id = this.insert(link, { note, source });
      this.kick();
      return { idea: this.summary(this.row(id)), already: false };
    }
    const id = String(known.id);
    const again = known.statut === UNREADABLE || (!!note && note !== known.mot);
    this.write(id, { archived_at: null, ...(note ? { mot: note } : {}), ...(again ? { statut: TO_READ, essais: 0, erreur: null, question: null, sujet: null, source } : known.statut === TO_READ ? { source } : {}) });
    this.later.delete(id);
    if (again) this.kick();
    return { idea: this.summary(this.row(id)), already: true };
  }

  /** The user's Instagram export: posts already known are left alone, the others read a few at a time. */
  importExport(bytes: Uint8Array): { found: number; added: number } {
    let posts;
    try {
      posts = savedPosts(bytes);
    } catch (e) {
      if (e instanceof ArchiveError) throw new HttpError(400, t("ideas.badArchive"));
      throw e;
    }
    if (!posts.length) throw new HttpError(400, t("ideas.noSavedPosts"));
    const known = new Set((this.d.db.query("SELECT code FROM idees").all() as { code: string }[]).map((r) => r.code));
    const fresh = posts.filter((p) => !known.has(p.code));
    this.d.db.transaction(() => {
      for (const p of fresh) this.insert(p, { source: IMPORTED, savedAt: p.savedAt, author: p.account, collection: p.collection });
    })();
    if (fresh.length) {
      this.d.meta.set("ideas.import", JSON.stringify({ at: new Date(this.now()).toISOString() }));
      this.kick();
    }
    return { found: posts.length, added: fresh.length };
  }

  private insert(link: PostLink, o: { note?: string; source: string; savedAt?: string; author?: string; collection?: string }): string {
    const id = crypto.randomUUID();
    const values: Row = {
      id,
      titre: o.author ? t("ideas.postOf", { account: o.author }, this.d.language()) : t("ideas.post", {}, this.d.language()),
      lien: link.url,
      code: link.code,
      source: o.source,
      mot: o.note ?? null,
      auteur: o.author ?? null,
      enregistre_le: o.savedAt ?? new Date(this.now()).toISOString(),
      details: o.collection ? JSON.stringify({ collection: o.collection }) : null,
    };
    const names = Object.keys(values);
    asApp(this.d.db, () => this.d.db.query(`INSERT INTO idees (${names.join(", ")}) VALUES (${names.map(() => "?").join(", ")})`).run(...names.map((n) => values[n]!)));
    return id;
  }

  // Reading

  /** One post at a time: what the user just sent first, then the import at its own pace. */
  private kick() {
    if (this.d.autoStart === false || this.working || this.stopped) return;
    this.working = this.drain()
      .catch((e) => console.error(`[ideas] ${(e as Error)?.message ?? e}`))
      .finally(() => (this.working = undefined));
  }

  /** Reads everything that may be read now. */
  async drain(): Promise<void> {
    for (let row = this.next(); row && !this.stopped; row = this.next()) {
      await this.process(row);
      if (row.source === IMPORTED) this.nextImport = this.now() + IMPORT_EVERY_MS * (1 + (this.d.random ?? Math.random)() * 0.7);
    }
    this.announce();
  }

  private next(): Row | undefined {
    const now = this.now();
    const ready = (rows: Row[]) => rows.find((r) => (this.later.get(String(r.id)) ?? 0) <= now);
    const waiting = (imported: boolean) =>
      this.d.db.query(`SELECT * FROM idees WHERE statut = ? AND archived_at IS NULL AND source ${imported ? "=" : "<>"} ? ORDER BY ${imported ? "enregistre_le DESC" : "created_at"} LIMIT 200`).all(TO_READ, IMPORTED) as Row[];
    return ready(waiting(false)) ?? (now >= this.nextImport ? ready(waiting(true)) : undefined);
  }

  private async process(row: Row): Promise<void> {
    const id = String(row.id);
    const { collection, used } = parse<{ collection?: string; used?: string[] }>(row.details) ?? {};
    try {
      // Read before (the user changed its subject or their note): Instagram is not asked twice.
      const heard = !this.again.has(id) && (row.legende || row.voix);
      const post: Post = heard
        ? { url: String(row.lien), caption: str(row.legende), voice: str(row.voix), author: str(row.auteur), pictures: await this.cover(row), missing: [] }
        : await this.d.read(String(row.lien), { thrifty: row.source === IMPORTED });
      // The same post, sent once by its link and once by the app's own share link.
      const twin = post.code && post.code !== row.code ? (this.d.db.query("SELECT id FROM idees WHERE code = ? AND id <> ?").get(post.code, id) as { id: string } | null) : null;
      if (twin) {
        this.d.db.query("DELETE FROM idees WHERE id = ?").run(id);
        this.write(twin.id, { archived_at: null, ...(row.mot ? { mot: row.mot } : {}) });
        return;
      }
      if (!heard) {
        this.write(id, {
          legende: post.caption ?? null,
          voix: post.voice ?? null,
          ...(post.author ? { auteur: post.author } : {}),
          ...(post.code ? { code: post.code, lien: postLink(post.url)?.url ?? row.lien! } : {}),
        });
        if (post.cover && !(parse<DataFile[]>(row.photos)?.length)) attachFile(this.d, IDEAS, id, "photos", `couverture.${EXT[post.cover.mime] ?? "jpg"}`, post.cover.bytes);
      }
      const chosen = row.sujet ? this.subjectNamed(String(row.sujet)) : undefined;
      const pictures = post.pictures.length ? post.pictures : post.cover ? [post.cover] : [];
      const request: ReadingRequest = {
        post,
        pictures: pictures.length,
        subjects: this.subjects(),
        note: str(row.mot),
        collection,
        subject: chosen,
        language: LANGUAGES[this.d.language()] ?? "English",
        clothes: this.clothesOptions(),
      };
      const reading = cleanReading(await this.d.ask(readingPrompt(request), pictures), request);
      if (!reading) throw new ReadError("broken", "the model gave no filing");
      const subject = this.keepSubject(reading.subject);
      const before = JSON.stringify(this.clothes(row));
      this.write(id, {
        titre: reading.title,
        resume: reading.summary || null,
        sujet: reading.question ? null : subject.name,
        mots_cles: reading.keywords.join(", ") || null,
        details: JSON.stringify({ ...reading.details, ...(collection ? { collection } : {}), ...(used?.length ? { used } : {}) }),
        question: reading.question ? JSON.stringify(reading.question) : null,
        statut: reading.question ? UNSURE : FILED,
        erreur: null,
      });
      this.later.delete(id);
      this.again.delete(id);
      const { clothes } = reading.details;
      // For the search of its clothes and for a conversation about it; an import's hundreds of posts are opened again when needed.
      if (!heard && post.pictures.length && (clothes || row.source !== IMPORTED)) this.finds.keepPictures(id, post.pictures);
      if (JSON.stringify(clothes) !== before) this.finds.forget(id);
      // An import brings hundreds of posts: theirs are looked for when the user opens them.
      if (clothes && row.source !== IMPORTED && this.finds.finds(id, clothes)?.state === "none") this.finds.search(id);
      if (row.source !== IMPORTED) this.fresh.push(id);
    } catch (e) {
      this.failed(row, e);
    }
  }

  private failed(row: Row, e: unknown) {
    const id = String(row.id);
    const reason = e instanceof ReadError ? e.reason : "broken";
    const tries = Number(row.essais) + 1;
    const waits = reason === "wall" ? WALL_MS : RETRY_MS;
    const over = reason === "gone" || tries >= (reason === "wall" ? WALL_MS.length + 1 : TRIES);
    console.warn(`[ideas] ${row.code}: ${(e as Error)?.message ?? e} (try ${tries}${over ? ", given up" : ""})`);
    // Read once already: what it said then stays.
    const kept = this.again.has(id) && !!row.sujet && !!row.resume;
    this.write(id, { essais: tries, erreur: over && kept ? null : reason, ...(over ? { statut: kept ? FILED : UNREADABLE } : {}) });
    if (over) this.again.delete(id);
    if (!over) this.later.set(id, this.now() + waits[tries - 1]!);
    if (over && row.source !== IMPORTED) this.fresh.push(id);
    // The door is shut for every post: the import waits with it.
    if (reason === "wall") this.nextImport = Math.max(this.nextImport, this.now() + waits[Math.min(tries, waits.length) - 1]!);
  }

  /** A post filed before its pictures were kept is opened once more, else its cover does. */
  /** What the post shows, for a conversation about it. */
  pictures(id: string): Promise<Picture[]> {
    return this.finds.pictures(id);
  }

  coverOf(id: string): Promise<Picture[]> {
    return this.cover(this.row(id));
  }

  private async picturesOf(id: string): Promise<Picture[]> {
    const row = this.row(id);
    const post = await this.d.read(String(row.lien), { thrifty: true, silent: true }).catch(() => undefined);
    if (!post?.pictures.length) return this.cover(row);
    this.finds.keepPictures(id, post.pictures);
    return post.pictures;
  }

  private clothes(row: Row): Garment[] | undefined {
    return parse<Details>(row.details)?.clothes;
  }

  private async cover(row: Row): Promise<Picture[]> {
    const path = parse<DataFile[]>(row.photos)?.[0]?.path;
    if (!path) return [];
    const file = Bun.file(`${this.d.filesDir}/${path}`);
    return (await file.exists()) ? [{ mime: file.type.split(";")[0]!, bytes: await file.bytes() }] : [];
  }

  /** One notification for everything sent in a row, once nothing is left to read. */
  private announce() {
    if (this.waiting(SHARED)) return;
    const rows = this.fresh.splice(0).flatMap((id) => this.d.db.query("SELECT * FROM idees WHERE id = ? AND archived_at IS NULL").all(id) as Row[]);
    const lang = this.d.language();
    const one = rows.length === 1 ? this.summary(rows[0]!) : undefined;
    if (one) {
      const url = `nuo://ideas/${one.id}`;
      if (one.question) this.d.notify(one.title, one.question.text, url);
      else if (one.status === "unreadable") this.d.notify(t("ideas.unreadableTitle", {}, lang), t("ideas.unreadable", {}, lang), url);
      else this.d.notify(t("ideas.filedIn", { subject: one.subject ?? "" }, lang), one.title, url);
    } else if (rows.length) {
      const subjects = [...new Set(rows.flatMap((r) => str(r.sujet) ?? []))];
      const asking = rows.filter((r) => r.statut === UNSURE).length;
      const body = [subjects.join(", "), asking ? t(asking === 1 ? "ideas.oneQuestion" : "ideas.questions", { n: asking }, lang) : ""].filter(Boolean).join(" · ");
      this.d.notify(t("ideas.filedMany", { n: rows.length }, lang), body || t("ideas.unreadable", {}, lang), "nuo://ideas");
    }
    const run = this.importProgress();
    if (run && run.read + run.unreadable === run.total) {
      this.d.meta.set("ideas.import", "");
      this.d.notify(t("ideas.importDoneTitle", {}, lang), t(run.unreadable ? "ideas.importDoneSome" : "ideas.importDone", { n: run.read, lost: run.unreadable }, lang), "nuo://ideas", true);
    }
  }

  private waiting(source: string): number {
    return (this.d.db.query("SELECT count(*) AS n FROM idees WHERE statut = ? AND source = ? AND archived_at IS NULL AND erreur IS NULL").get(TO_READ, source) as { n: number }).n;
  }

  private importProgress(): { total: number; read: number; unreadable: number } | undefined {
    const run = parse<{ at: string }>(this.d.meta.get("ideas.import"));
    if (!run) return undefined;
    const r = this.d.db
      .query("SELECT count(*) AS total, sum(statut IN (?, ?)) AS read, sum(statut = ?) AS unreadable FROM idees WHERE source = ? AND archived_at IS NULL AND created_at >= ?")
      .get(FILED, UNSURE, UNREADABLE, IMPORTED, new Date(Date.parse(run.at) - 60_000).toISOString()) as { total: number; read: number | null; unreadable: number | null };
    return r.total ? { total: r.total, read: r.read ?? 0, unreadable: r.unreadable ?? 0 } : undefined;
  }

  // Subjects

  subjects(): Subject[] {
    return (this.d.db.query("SELECT id, nom, emoji, genre FROM idees_sujets ORDER BY position, nom").all() as { id: string; nom: string; emoji: string; genre: Kind }[]).map((s) => ({ id: s.id, name: s.nom, emoji: s.emoji, kind: s.genre }));
  }

  private subjectNamed(name: string): Subject | undefined {
    return this.subjects().find((s) => fold(s.name) === fold(name));
  }

  private subject(id: string): Subject {
    const s = this.subjects().find((x) => x.id === id);
    if (!s) throw new HttpError(404, t("ideas.noSubject"));
    return s;
  }

  private keepSubject(s: { name: string; emoji: string; kind: Kind }): Subject {
    const known = this.subjectNamed(s.name);
    if (known) return known;
    this.d.db.query("INSERT INTO idees_sujets (nom, emoji, genre) VALUES (?, ?, ?)").run(s.name, s.emoji, s.kind);
    this.syncOptions();
    return this.subjectNamed(s.name)!;
  }

  /** The collection's `sujet` column offers the subjects there are. */
  private syncOptions() {
    this.d.db.query("UPDATE _columns SET options = ? WHERE collection_id = ? AND name = 'sujet'").run(JSON.stringify(this.subjects().map((s) => ({ name: s.name }))), IDEAS);
  }

  /** Renames a subject, or folds it into another one, its ideas with it. */
  editSubject(id: string, b: { name?: unknown; emoji?: unknown; into?: unknown }): Subject {
    const s = this.subject(id);
    if (typeof b.into === "string" && b.into) {
      const into = this.subject(b.into);
      if (into.id === s.id) throw new HttpError(400, t("ideas.sameSubject"));
      this.d.db.transaction(() => {
        asApp(this.d.db, () => this.d.db.query("UPDATE idees SET sujet = ? WHERE sujet = ?").run(into.name, s.name));
        this.d.db.query("DELETE FROM idees_sujets WHERE id = ?").run(s.id);
        this.syncOptions();
      })();
      return into;
    }
    const name = typeof b.name === "string" ? b.name.replace(/\s+/g, " ").trim() : s.name;
    const emoji = typeof b.emoji === "string" ? b.emoji.trim() : s.emoji;
    if (!name || name.length > 40) throw new HttpError(400, t("ideas.subjectName"));
    if (!isEmoji(emoji)) throw new HttpError(400, t("ideas.subjectEmoji"));
    const taken = this.subjectNamed(name);
    if (taken && taken.id !== s.id) throw new HttpError(409, t("ideas.subjectTaken", { name: taken.name }));
    this.d.db.transaction(() => {
      this.d.db.query("UPDATE idees_sujets SET nom = ?, emoji = ? WHERE id = ?").run(name, emoji, s.id);
      if (name !== s.name) asApp(this.d.db, () => this.d.db.query("UPDATE idees SET sujet = ? WHERE sujet = ?").run(name, s.name));
      this.syncOptions();
    })();
    return this.subject(id);
  }

  // Looking

  list(): IdeaList {
    const rows = this.d.db.query(`SELECT * FROM idees WHERE archived_at IS NULL ORDER BY enregistre_le DESC LIMIT ${LIST_MAX}`).all() as Row[];
    const counts = new Map<string, number>();
    for (const r of rows) if (r.sujet) counts.set(String(r.sujet), (counts.get(String(r.sujet)) ?? 0) + 1);
    const run = this.importProgress();
    const moment = this.moment();
    return {
      subjects: this.subjects().map((s) => ({ ...s, count: counts.get(s.name) ?? 0 })),
      ideas: rows.map((r) => this.summary(r)),
      ...(run ? { import: run } : {}),
      ...(moment ? { moment } : {}),
      nudges: this.nudges,
    };
  }

  idea(id: string): Idea {
    const r = this.row(id);
    const { collection: _, used, ...details } = parse<Details & { collection?: string; used?: string[] }>(r.details) ?? {};
    const kind = (r.sujet && this.subjectNamed(String(r.sujet))?.kind) || "other";
    return {
      ...this.summary(r),
      kind,
      details,
      used: used ?? [],
      ...(str(r.legende) ? { caption: str(r.legende) } : {}),
      ...(str(r.voix) ? { voice: str(r.voix) } : {}),
      ...(details.clothes ? { wardrobe: this.besideWardrobe(details.clothes), finds: this.finds.finds(id, details.clothes) } : {}),
      ...(details.workout ? { muscu: this.besideMuscu(details.workout.exercises.map((e) => e.name)) } : {}),
    };
  }

  private besideWardrobe(clothes: NonNullable<Details["clothes"]>): Idea["wardrobe"] {
    const pieces = this.d.wardrobe.pieces();
    const like = (c: (typeof clothes)[number], p: Piece) => !!c.category && p.category === c.category && c.colors.some((x) => p.colors.includes(x));
    return clothes.map((c) => {
      const p = pieces.find((p) => like(c, p));
      return p ? { owned: { id: p.id, name: p.name, ...(p.image ? { image: p.image } : {}) } } : {};
    });
  }

  private besideMuscu(names: string[]): Idea["muscu"] {
    let mine: string[];
    try {
      const list = this.d.muscu()?.list();
      if (!list) return { available: false, known: names.map(() => false) };
      mine = list.sessions.flatMap((s) => s.blocks.flatMap((b) => b.exercises.flatMap((e) => [e.name, ...e.alts]))).map(fold);
    } catch {
      return { available: false, known: names.map(() => false) };
    }
    return { available: true, known: names.map((n) => mine.some((m) => m === fold(n) || (m.length > 4 && (fold(n).includes(m) || m.includes(fold(n)))))) };
  }

  private clothesOptions(): ReadingRequest["clothes"] {
    const columns = this.d.store.collection("garde_robe").columns;
    const names = (column: string) => columns.find((c) => c.name === column)?.options.map((o) => o.name) ?? [];
    return { categories: names("categorie"), colors: names("couleurs") };
  }

  private row(id: string): Row {
    const r = this.d.db.query("SELECT * FROM idees WHERE id = ?").get(id) as Row | null;
    if (!r) throw new HttpError(404, t("ideas.notFound"));
    return r;
  }

  private summary(r: Row): IdeaSummary {
    const path = parse<DataFile[]>(r.photos)?.[0]?.path;
    const question = parse<Question>(r.question);
    return {
      id: String(r.id),
      title: String(r.titre),
      status: STATUS[String(r.statut)] ?? "filed",
      url: String(r.lien),
      savedAt: String(r.enregistre_le),
      ...(str(r.sujet) ? { subject: str(r.sujet) } : {}),
      ...(str(r.resume) ? { summary: str(r.resume) } : {}),
      ...(str(r.auteur) ? { author: str(r.auteur) } : {}),
      ...(str(r.mot) ? { note: str(r.mot) } : {}),
      ...(path ? { image: `/api/data/files?path=${encodeURIComponent(path)}` } : {}),
      ...(str(r.fait_le) ? { doneOn: str(r.fait_le) } : {}),
      ...(question ? { question } : {}),
      ...(r.source === IMPORTED ? { imported: true } : {}),
    };
  }

  private write(id: string, values: Row) {
    const names = Object.keys(values);
    asApp(this.d.db, () => this.d.db.query(`UPDATE idees SET ${names.map((n) => `${n} = ?`).join(", ")}, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`).run(...names.map((n) => values[n]!), id));
  }

  // The user's hand

  /** Files an idea under the subject the user says. Another kind of subject has another sheet: the post is read again for it. */
  place(id: string, subject: unknown): IdeaSummary {
    const r = this.row(id);
    const s = typeof subject === "string" ? (this.subjects().find((x) => x.id === subject) ?? this.subjectNamed(subject)) : undefined;
    if (!s) throw new HttpError(400, t("ideas.noSubject"));
    const before = r.sujet ? this.subjectNamed(String(r.sujet)) : undefined;
    // A post that cannot be read is filed as it is, with the user's own note.
    const same = before?.kind === s.kind || r.statut === UNREADABLE;
    this.write(id, { sujet: s.name, question: null, ...(same ? { statut: FILED } : { statut: TO_READ, essais: 0, erreur: null }) });
    this.later.delete(id);
    if (!same) this.kick();
    return this.summary(this.row(id));
  }

  /** Also for one already filed, which is then read again on Instagram and keeps its subject. */
  retry(id: string): IdeaSummary {
    this.again.add(String(this.row(id).id));
    this.write(this.row(id).id as string, { statut: TO_READ, essais: 0, erreur: null, source: SHARED });
    this.later.delete(id);
    this.kick();
    return this.summary(this.row(id));
  }

  /** Looks in the shops for the clothes of an idea, again when it was done. */
  searchShops(id: string): Idea {
    const { status, finds } = this.idea(id);
    if (!finds) throw new HttpError(400, t("ideas.noShops"));
    if (status !== "reading") this.finds.search(id);
    return this.idea(id);
  }

  done(id: string, done: boolean): IdeaSummary {
    this.row(id);
    this.write(id, { fait_le: done ? this.today() : null });
    return this.summary(this.row(id));
  }

  remove(id: string) {
    this.d.store.setArchived(IDEAS, id, true);
  }

  /** What an idea becomes elsewhere in Nuo. The answer is a sentence the app shows. */
  async use(id: string, b: { action?: unknown; at?: unknown }): Promise<{ text: string; idea: Idea }> {
    const idea = this.idea(id);
    const { recipe, workout, habit } = idea.details;
    const from = `nuo://ideas/${id}`;
    let text: string;
    switch (b.action) {
      case "groceries": {
        if (!recipe?.ingredients.length) throw new HttpError(400, t("ideas.nothingToUse"));
        const amount = (i: (typeof recipe.ingredients)[number]) => (i.quantity !== undefined ? `${i.quantity.toLocaleString(this.d.language())}${i.unit ? ` ${i.unit}` : ""}` : i.text);
        this.d.reminders.create({
          title: t("ideas.groceries", { recipe: idea.title }, this.d.language()),
          notes: from,
          checklist: recipe.ingredients.map((i) => ({ title: [i.name, amount(i)].filter(Boolean).join(" · ") })),
        });
        text = t("ideas.groceriesDone", { n: recipe.ingredients.length });
        break;
      }
      case "muscu": {
        const muscu = this.d.muscu();
        if (!muscu || !workout) throw new HttpError(400, t("ideas.nothingToUse"));
        if (idea.used.includes("muscu")) throw new HttpError(409, t("ideas.alreadyInMuscu"));
        const name = muscu.addSession({ name: idea.title, note: [t("ideas.sessionNote", { account: idea.author ?? "Instagram" }, this.d.language()), ...workout.exercises.flatMap((e) => (e.text ? [`${e.name} : ${e.text}`] : []))].join("\n"), sets: workout.sets, exercises: workout.exercises });
        text = t("ideas.muscuDone", { name });
        break;
      }
      case "habit": {
        if (!habit) throw new HttpError(400, t("ideas.nothingToUse"));
        if (idea.used.includes("habit")) throw new HttpError(409, t("ideas.alreadyTrying"));
        try {
          this.d.goals().save(undefined, { title: habit.title, measure: "manual", target: 7, period: "week", note: `${habit.action}\n${from}` });
        } catch (e) {
          throw e instanceof GoalError ? new HttpError(400, e.message) : e;
        }
        const last = new Date(this.now() + 7 * DAY_MS).toISOString();
        this.d.reminders.create({ title: t("ideas.keepHabit", { habit: habit.title }, this.d.language()), notes: `${habit.action}\n${from}`, dueAt: last });
        text = t("ideas.habitDone", { habit: habit.title });
        break;
      }
      case "remind": {
        if (typeof b.at !== "string" || !(Date.parse(b.at) > this.now())) throw new HttpError(400, t("ideas.when"));
        this.d.reminders.create({ title: idea.title, notes: from, dueAt: b.at });
        text = t("ideas.remindDone");
        break;
      }
      default:
        throw new HttpError(400, "action is groceries, muscu, habit or remind");
    }
    const action = String(b.action);
    if (!idea.used.includes(action)) this.write(id, { details: JSON.stringify({ ...(parse<object>(this.row(id).details) ?? {}), used: [...idea.used, action] }) });
    return { text, idea: this.idea(id) };
  }

  // The right moment

  get nudges(): boolean {
    return this.d.meta.get("ideas.nudges") !== "0";
  }

  setNudges(on: boolean) {
    this.d.meta.set("ideas.nudges", on ? "1" : "0");
  }

  private today(): string {
    const w = wallTime(this.now(), REMINDER_TZ);
    return `${w.year}-${String(w.month).padStart(2, "0")}-${String(w.day).padStart(2, "0")}`;
  }

  /** The idea worth seeing again now: dinner in the evening, an outing at the weekend, else one long forgotten. */
  moment(): Moment | undefined {
    const w = wallTime(this.now(), REMINDER_TZ);
    const weekend = w.weekday === 6 || w.weekday === 0 || (w.weekday === 5 && w.hour >= 12);
    if (w.hour >= 16 && w.hour < 21) {
      const id = this.forgotten(["recipe"]);
      if (id) return { id, when: "evening" };
    }
    if (weekend) {
      const id = this.forgotten(["travel"]);
      if (id) return { id, when: "weekend" };
    }
    const id = this.forgotten(["recipe", "travel", "workout", "clothes", "tech", "habit", "other"], 7);
    return id ? { id, when: "again" } : undefined;
  }

  /** The one shown least recently among those not done, the same all day long. */
  private forgotten(kinds: Kind[], days = 0): string | undefined {
    const names = this.subjects().filter((s) => kinds.includes(s.kind)).map((s) => s.name);
    if (!names.length) return undefined;
    const rows = this.d.db
      .query(`SELECT id FROM idees WHERE statut = ? AND archived_at IS NULL AND fait_le IS NULL AND enregistre_le <= ? AND sujet IN (${names.map(() => "?").join(", ")}) ORDER BY enregistre_le LIMIT ${LIST_MAX}`)
      .all(FILED, new Date(this.now() - days * DAY_MS).toISOString(), ...names) as { id: string }[];
    if (!rows.length) return undefined;
    const key = `ideas.moment.${kinds.length === 1 ? kinds[0] : "any"}`;
    const shown = parse<{ day: string; id: string; seen: string[] }>(this.d.meta.get(key)) ?? { day: "", id: "", seen: [] };
    const today = this.today();
    if (shown.day === today && rows.some((r) => r.id === shown.id)) return shown.id;
    const fresh = rows.find((r) => !shown.seen.includes(r.id));
    const id = (fresh ?? rows[0]!).id;
    this.d.meta.set(key, JSON.stringify({ day: today, id, seen: fresh ? [...shown.seen, id].slice(-LIST_MAX) : [id] }));
    return id;
  }

  /** Tuesday and Friday before dinner, Saturday morning: often enough to be of use, not enough to be turned off. */
  nudge(): boolean {
    if (!this.nudges) return false;
    const w = wallTime(this.now(), REMINDER_TZ);
    const evening = (w.weekday === 2 || w.weekday === 5) && w.hour === 17;
    const outing = w.weekday === 6 && w.hour === 10;
    if (!evening && !outing) return false;
    const today = this.today();
    if (this.d.meta.get("ideas.nudged") === today) return false;
    const id = this.forgotten([evening ? "recipe" : "travel"]);
    this.d.meta.set("ideas.nudged", today);
    if (!id) return false;
    const idea = this.summary(this.row(id));
    this.d.notify(t(evening ? "ideas.nudgeEvening" : "ideas.nudgeWeekend", {}, this.d.language()), idea.title, `nuo://ideas/${id}`);
    return true;
  }

  // The bots

  /** Every word of the query somewhere in the idea, its caption and what it says included. */
  search(o: { query?: string; subject?: string; limit?: number }): IdeaSummary[] {
    const where = ["archived_at IS NULL", "statut IN (?, ?)"];
    const params: string[] = [FILED, UNSURE];
    if (o.subject) {
      const s = this.subjectNamed(o.subject) ?? this.subjects().find((x) => x.kind === o.subject);
      if (!s) throw new HttpError(400, `no subject "${o.subject}": ${this.subjects().map((x) => x.name).join(", ")}`);
      where.push("sujet = ?");
      params.push(s.name);
    }
    const rows = this.d.db.query(`SELECT * FROM idees WHERE ${where.join(" AND ")} ORDER BY fait_le IS NOT NULL, enregistre_le DESC LIMIT ${LIST_MAX}`).all(...params) as Row[];
    const words = fold(o.query ?? "").split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1);
    const limit = Math.min(30, Math.max(1, Math.round(o.limit ?? 10)));
    if (!words.length) return rows.slice(0, limit).map((r) => this.summary(r));
    const scored = rows.flatMap((r) => {
      const near = fold([r.titre, r.mots_cles, r.sujet, r.mot].join(" "));
      const far = fold([r.resume, r.legende, r.voix, r.details].join(" "));
      const hits = words.map((w) => (near.includes(w) ? 3 : far.includes(w) ? 1 : 0));
      return hits.some(Boolean) ? [{ r, score: hits.reduce<number>((a, b) => a + b, 0) - 2 * hits.filter((h) => !h).length }] : [];
    });
    return scored.sort((a, b) => b.score - a.score).slice(0, limit).map((x) => this.summary(x.r));
  }

  byPrefix(ref: string): string {
    const found = /^[0-9a-f-]{4,36}$/i.test(ref) ? (this.d.db.query("SELECT id FROM idees WHERE id LIKE ? ESCAPE '\\' LIMIT 2").all(`${escapeLike(ref)}%`) as { id: string }[]) : [];
    if (found.length !== 1) throw new HttpError(404, `no idea ${ref}`);
    return found[0]!.id;
  }
}

const str = (v: unknown): string | undefined => (typeof v === "string" && v ? v : undefined);
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
