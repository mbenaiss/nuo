import type { Database } from "bun:sqlite";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { findPieces, type FinderDeps, type FoundArticle, type FoundWithPhoto, type Shops } from "./finder";
import type { Picture } from "./reader";
import type { Garment } from "./reading";

/** What the shops have for one garment of a post. */
export interface FoundPiece {
  /** False until its outfit was looked for. */
  searched: boolean;
  /** The search itself went wrong, which does not mean that nothing exists. */
  failed?: boolean;
  articles: (FoundArticle & { image: string })[];
}

/** `none`: never looked for (an import, an idea from before): the app asks when the user opens it. */
export interface Finds {
  state: "none" | "searching" | "done";
  /** In the order of `details.clothes`. */
  pieces: FoundPiece[];
}

export interface FindsDeps {
  db: Database;
  filesDir: string;
  /** Absent without a shared browser or an agent that can search the web alone: nothing is offered then. */
  finder?: FinderDeps;
  clothes: (id: string) => Garment[] | undefined;
  /** Pictures of the post when none were kept with it. */
  pictures: (id: string) => Promise<Picture[]>;
  done: (id: string, articles: number) => void;
  language: () => string;
  timeZone: string;
  now: () => number;
  autoStart: boolean;
}

const TRIES = 2;
const RETRY_MS = 5 * 60_000;
/** Outfits looked for at the same time, each with its own sessions. */
const TOGETHER = 4;
const FOLDER = "idees";
const MOMENT = /^moment-\d+\./;
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

type Row = { idee: string; etat: "cherche" | "fini"; pieces: string; essais: number };

/** The shops searched for the clothes of the saved posts, one post at a time, in the background. */
export class IdeaFinds {
  private working?: Promise<void>;
  private later = new Map<string, number>();
  /** Which question a search answers: another one asked meanwhile makes it useless. */
  private asked = new Map<string, number>();
  private stopped = false;

  constructor(private d: FindsDeps) {}

  stop() {
    this.stopped = true;
  }

  /** The post's pictures, for the comparison and the conversations: its video is not downloaded again. */
  keepPictures(id: string, pictures: Picture[]) {
    const dir = this.dir(id);
    mkdirSync(dir, { recursive: true });
    for (const f of readdirSync(dir)) if (MOMENT.test(f)) rmSync(join(dir, f), { force: true });
    pictures.slice(0, 4).forEach((p, i) => EXT[p.mime] && writeFileSync(join(dir, `moment-${i + 1}.${EXT[p.mime]}`), p.bytes));
  }

  finds(id: string, clothes: Garment[]): Finds | undefined {
    if (!this.d.finder) return undefined;
    const row = this.row(id);
    const pieces = row ? (JSON.parse(row.pieces) as FoundPiece[]) : [];
    if (!row || pieces.length !== clothes.length) return { state: "none", pieces: clothes.map(() => ({ searched: false, articles: [] })) };
    return { state: row.etat === "fini" ? "done" : "searching", pieces: pieces.map((p) => ({ ...p, articles: p.articles.map((a) => ({ ...a, image: `/api/data/files?path=${encodeURIComponent(a.image)}` })) })) };
  }

  /** Forgets what was found: the clothes are no longer the same. */
  forget(id: string) {
    this.d.db.query("DELETE FROM idees_articles WHERE idee = ?").run(id);
    this.newQuestion(id);
  }

  private newQuestion(id: string) {
    this.later.delete(id);
    this.asked.set(id, (this.asked.get(id) ?? 0) + 1);
  }

  /** Looks for every garment, again when it was done already; one search under way goes on. */
  search(id: string) {
    const clothes = this.d.clothes(id);
    const row = this.row(id);
    if (!this.d.finder || !clothes?.length || (row?.etat === "cherche" && (JSON.parse(row.pieces) as unknown[]).length === clothes.length)) return;
    this.d.db
      .query("INSERT INTO idees_articles (idee, pieces, demande_le) VALUES (?1, ?2, ?3) ON CONFLICT (idee) DO UPDATE SET etat = 'cherche', pieces = ?2, essais = 0, demande_le = ?3")
      .run(id, JSON.stringify(clothes.map((): FoundPiece => ({ searched: false, articles: [] }))), new Date(this.d.now()).toISOString());
    this.newQuestion(id);
    this.kick();
  }

  kick() {
    if (!this.d.autoStart || !this.d.finder || this.working || this.stopped) return;
    this.working = this.drain()
      .catch((e) => console.error(`[ideas] shops: ${(e as Error)?.message ?? e}`))
      .finally(() => (this.working = undefined));
  }

  async drain(): Promise<void> {
    for (let id = this.next(); id && !this.stopped; id = this.next()) await this.one(id);
  }

  private next(): string | undefined {
    const rows = this.d.db
      .query("SELECT a.idee FROM idees_articles a JOIN idees i ON i.id = a.idee WHERE a.etat = 'cherche' AND i.archived_at IS NULL ORDER BY a.demande_le DESC LIMIT 50")
      .all() as { idee: string }[];
    return rows.find((r) => (this.later.get(r.idee) ?? 0) <= this.d.now())?.idee;
  }

  /** Every outfit not looked for yet, each shown as soon as it is found. */
  private async one(id: string) {
    const clothes = this.d.clothes(id);
    const before = this.row(id);
    if (!clothes || !before) return this.forget(id);
    const pieces = JSON.parse(before.pieces) as FoundPiece[];
    if (pieces.length !== clothes.length) return this.forget(id);
    const question = this.asked.get(id);
    const current = () => !this.stopped && this.asked.get(id) === question && !!this.row(id);
    const write = (at: number, piece: FoundPiece) => {
      if (!current()) return;
      pieces[at] = piece;
      this.d.db.query("UPDATE idees_articles SET pieces = ? WHERE idee = ?").run(JSON.stringify(pieces), id);
    };
    const outfits = new Map<number | undefined, number[]>();
    clothes.forEach((c, i) => pieces[i]!.searched || outfits.set(c.look, [...(outfits.get(c.look) ?? []), i]));

    // One window for all: they often want the same pages.
    let opening: Promise<Shops> | undefined;
    const shops = async (): Promise<Shops> => {
      const s = await (opening ??= this.d.finder!.shops());
      return { visit: (urls, soon) => s.visit(urls, soon), sheets: (photos) => s.sheets(photos), small: (photo) => s.small(photo), close: async () => {} };
    };
    const finder = { ...this.d.finder!, shops };
    const waiting = [...outfits.values()];
    const failed: number[] = [];
    const work = async () => {
      for (let mine = waiting.shift(); mine; mine = waiting.shift()) {
        if (!current()) return;
        const outfit = mine;
        const show = (piece: number, found: FoundWithPhoto[]) =>
          current() && write(outfit[piece]!, { searched: true, articles: found.map(({ photo, ...a }) => ({ ...a, image: this.keepPhoto(id, photo) })) });
        try {
          const found = await findPieces(finder, { pieces: outfit.map((i) => clothes[i]!), pictures, language: this.d.language(), timeZone: this.d.timeZone }, show);
          found.forEach((articles, i) => show(i, articles));
        } catch (e) {
          console.warn(`[ideas] shops: ${(e as Error)?.message ?? e} (try ${before.essais + 1})`);
          failed.push(...outfit.filter((i) => !pieces[i]!.searched));
        }
      }
    };
    let pictures: Picture[] = [];
    try {
      pictures = await this.pictures(id);
      await Promise.all(Array.from({ length: TOGETHER }, work));
    } catch (e) {
      console.warn(`[ideas] shops: ${(e as Error)?.message ?? e} (try ${before.essais + 1})`);
      failed.push(...pieces.flatMap((p, i) => (p.searched ? [] : [i])));
    } finally {
      await opening?.then((s) => s.close()).catch(() => {});
    }
    if (!current()) return;
    if (failed.length && before.essais + 1 < TRIES) {
      this.d.db.query("UPDATE idees_articles SET essais = ? WHERE idee = ?").run(before.essais + 1, id);
      this.later.set(id, this.d.now() + RETRY_MS);
      return;
    }
    for (const at of failed) write(at, { searched: true, failed: true, articles: [] });
    this.finish(id, pieces);
  }

  private finish(id: string, pieces: FoundPiece[]) {
    this.d.db.query("UPDATE idees_articles SET etat = 'fini' WHERE idee = ?").run(id);
    const kept = new Set(pieces.flatMap((p) => p.articles.map((a) => a.image)));
    for (const f of readdirSync(this.dir(id))) if (f.startsWith("article-") && !kept.has(`${FOLDER}/${id}/${f}`)) rmSync(join(this.dir(id), f), { force: true });
    this.d.done(id, pieces.reduce((n, p) => n + p.articles.length, 0));
  }

  private row(id: string): Row | null {
    return this.d.db.query("SELECT idee, etat, pieces, essais FROM idees_articles WHERE idee = ?").get(id) as Row | null;
  }

  private dir = (id: string) => join(this.d.filesDir, FOLDER, id);

  /** Named after what it shows: the apps keep a photo by its address. */
  private keepPhoto(id: string, photo: Picture): string {
    const name = `article-${Bun.hash(photo.bytes).toString(36)}.jpg`;
    mkdirSync(this.dir(id), { recursive: true });
    writeFileSync(join(this.dir(id), name), photo.bytes);
    return `${FOLDER}/${id}/${name}`;
  }

  /** The ones kept with the post, or taken from it again. */
  async pictures(id: string): Promise<Picture[]> {
    mkdirSync(this.dir(id), { recursive: true });
    const kept = readdirSync(this.dir(id))
      .filter((f) => MOMENT.test(f))
      .sort()
      .map((f) => join(this.dir(id), f));
    if (!kept.length) return this.d.pictures(id);
    return kept.map((f) => ({ mime: Bun.file(f).type, bytes: new Uint8Array(readFileSync(f)) }));
  }
}
