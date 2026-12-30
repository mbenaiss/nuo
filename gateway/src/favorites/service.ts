import type { Database } from "bun:sqlite";
import { HttpError } from "../bots/service";
import { asApp } from "../data/db";
import { head } from "../text";

/**
 * The cards the user keeps with a heart, whatever they show: an article, an outfit, a recipe, a trip, an idea… Rows of
 * the `favoris` collection (src/data/schema/015_favoris.sql), which the apps and the bots also read as any other.
 */
const GENRES = {
  article: "Article",
  outfit: "Tenue",
  recipe: "Recette",
  meal: "Repas",
  trip: "Voyage",
  place: "Lieu",
  idea: "Idée",
  workout: "Séance",
  product: "Produit",
  photo: "Photo",
  music: "Musique",
  event: "Événement",
  contact: "Contact",
  link: "Lien",
  file: "Fichier",
  other: "Autre",
} as const;
export type FavoriteKind = keyof typeof GENRES;
const KINDS = new Map<string, FavoriteKind>(Object.entries(GENRES).map(([kind, genre]) => [genre, kind as FavoriteKind]));

const TITLE_MAX = 300;
const DETAIL_MAX = 300;
const ADDRESS_MAX = 4000;
const KEY_MAX = 4200;
/** A recipe with its steps takes about 5 KB. */
const CARD_MAX = 64 * 1024;
const LIST_MAX = 2000;

export interface Favorite {
  key: string;
  kind: FavoriteKind;
  title: string;
  detail?: string;
  image?: string;
  url?: string;
  /** The `::kind {json}` line that draws the card again; absent when it is only a title and a link. */
  card?: string;
  conversationId?: string;
  savedAt: string;
}

type Row = Record<string, string | null>;

export interface FavoritesDeps {
  db: Database;
  conversation: (id: string) => { secret?: boolean } | undefined;
  now?: () => number;
}

export class Favorites {
  constructor(private d: FavoritesDeps) {}

  list(): Favorite[] {
    return (this.d.db.query("SELECT * FROM favoris WHERE archived_at IS NULL ORDER BY ajoute_le DESC, rowid DESC LIMIT ?").all(LIST_MAX) as Row[]).map(favorite);
  }

  /** Keeps a card; one already kept takes the newer card, and one removed before comes back on top. */
  add(b: Record<string, unknown>): Favorite {
    const conversation = text(b, "conversationId", 100);
    // What a secret conversation shows leaves with it.
    if (conversation && this.d.conversation(conversation)?.secret) throw new HttpError(403, "nothing is kept from a secret conversation");
    const key = text(b, "key", KEY_MAX);
    const title = text(b, "title", Number.POSITIVE_INFINITY);
    if (!key || !title) throw new HttpError(400, "key and title are required");
    const values = {
      titre: head(title, TITLE_MAX),
      genre: GENRES[b.kind as FavoriteKind] ?? GENRES.other,
      precision: head(text(b, "detail", Number.POSITIVE_INFINITY) ?? "", DETAIL_MAX) || null,
      lien: text(b, "url", ADDRESS_MAX) ?? null,
      photo: text(b, "image", ADDRESS_MAX) ?? null,
      carte: b.card === undefined ? null : cardLine(b.card),
      conversation: conversation ?? null,
    };
    const names = Object.keys(values) as (keyof typeof values)[];
    const now = new Date(this.d.now?.() ?? Date.now()).toISOString();
    asApp(this.d.db, () =>
      this.d.db
        .query(
          `INSERT INTO favoris (cle, ajoute_le, ${names.join(", ")}) VALUES (?, ?, ${names.map(() => "?").join(", ")})
           ON CONFLICT (cle) DO UPDATE SET ${names.map((n) => `${n} = excluded.${n}`).join(", ")},
             ajoute_le = CASE WHEN archived_at IS NULL THEN ajoute_le ELSE excluded.ajoute_le END, archived_at = NULL`,
        )
        .run(key, now, ...names.map((n) => values[n])),
    );
    return favorite(this.d.db.query("SELECT * FROM favoris WHERE cle = ?").get(key) as Row);
  }

  /** Archived like a row removed from its collection; removing twice changes nothing. */
  remove(key: string): void {
    const now = new Date(this.d.now?.() ?? Date.now()).toISOString();
    asApp(this.d.db, () => this.d.db.query("UPDATE favoris SET archived_at = ? WHERE cle = ? AND archived_at IS NULL").run(now, key));
  }
}

function text(b: Record<string, unknown>, name: string, max: number): string | undefined {
  const v = b[name];
  if (typeof v !== "string" || !v.trim()) return undefined;
  if (v.length > max) throw new HttpError(400, `${name} is too long`);
  return v.trim();
}

/** One line, a card's name then its JSON: it is put back as it is in front of the app's reader, and of the bots. */
function cardLine(v: unknown): string {
  const line = typeof v === "string" ? v.trim() : "";
  if (line.length > CARD_MAX) throw new HttpError(413, "the card is too large");
  const json = line.match(/^::[a-z_]{1,32} ?(\{[^\n\r]*\})$/)?.[1];
  try {
    if (json && JSON.parse(json)) return line;
  } catch {}
  throw new HttpError(400, "card is a line ::kind {json}");
}

const favorite = (r: Row): Favorite => ({
  key: r.cle!,
  kind: KINDS.get(r.genre!) ?? "other",
  title: r.titre!,
  ...(r.precision ? { detail: r.precision } : {}),
  ...(r.photo ? { image: r.photo } : {}),
  ...(r.lien ? { url: r.lien } : {}),
  ...(r.carte ? { card: r.carte } : {}),
  ...(r.conversation ? { conversationId: r.conversation } : {}),
  savedAt: r.ajoute_le!,
});
