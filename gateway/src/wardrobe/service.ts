import type { Database } from "bun:sqlite";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { HttpError } from "../bots/service";
import { dayKey } from "../calendar/availability";
import { asApp } from "../data/db";
import { attachFile } from "../data/routes";
import type { DataStore } from "../data/store";
import type { DataFile, DataRow } from "../data/types";
import type { Message } from "../protocol";

/**
 * The user's clothes: the `garde_robe` and `tenues` collections (src/data/schema/012_garde_robe.sql), written by the
 * bots through their stylist's command (src/style/wardrobe.ts) and by the user in the app's Files tab. The columns'
 * options are checked by the collection itself.
 */
export const PIECES = "garde_robe";
export const OUTFITS = "tenues";
const WORN = "Portée";
const REFUSED = "Refusée";
/** What a bot names a piece or an outfit by: the start of its id. */
export const SHORT = 6;
/** A closet rarely holds more; beyond, a list no bot could read. */
const MOST = 1000;
const PHOTO_BYTES = 10 * 1024 * 1024;
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export interface Piece {
  id: string;
  /** What the commands take. */
  ref: string;
  name: string;
  category?: string;
  colors: string[];
  brand?: string;
  size?: string;
  material?: string;
  pattern?: string;
  cut?: string;
  seasons: string[];
  styles: string[];
  condition?: string;
  verdict?: string;
  verdictReason?: string;
  bought?: string;
  notes?: string;
  /** Days it was worn, and the last one, as far as the outfits say. */
  worn: number;
  lastWorn?: string;
  /** The address the app loads its photo from. */
  image?: string;
  /** No longer in the closet. */
  gone: boolean;
}

export interface Outfit {
  id: string;
  ref: string;
  title: string;
  day: string;
  status: string;
  occasion?: string;
  notes?: string;
  pieces: Piece[];
}

export interface SentPhoto {
  /** Its name in the media store. */
  id: string;
  mime: string;
  sentAt: string;
}

export interface PhotoInput {
  mime: string;
  dataBase64: string;
}

const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);
const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

export interface WardrobeDeps {
  db: Database;
  store: DataStore;
  filesDir: string;
  messages: (conversationId: string) => Message[];
  now?: () => number;
}

export class Wardrobe {
  private now: () => number;

  constructor(private d: WardrobeDeps) {
    this.now = d.now ?? Date.now;
  }

  get today(): string {
    return dayKey(this.now());
  }

  /** The photos of the last `messages` messages of the user that hold some, oldest first. */
  sentPhotos(conversationId: string, messages = 1): SentPhoto[] {
    const withPhotos = this.d
      .messages(conversationId)
      .filter((m) => m.role === "user" && m.attachments?.some((a) => a.kind === "image" && a.url))
      .slice(-messages);
    return withPhotos.flatMap((m) =>
      m.attachments!.filter((a) => a.kind === "image" && a.url).map((a) => ({ id: a.url!.split("/").pop()!, mime: a.mime, sentAt: m.createdAt })),
    );
  }

  pieces(includeGone = false): Piece[] {
    const out: Piece[] = [];
    let cursor: string | undefined;
    do {
      const page = this.d.store.rows(PIECES, { sort: ["categorie:asc", "nom:asc"], limit: 200, cursor, archived: includeGone });
      out.push(...page.rows.map(toPiece));
      cursor = page.nextCursor;
    } while (cursor && out.length < MOST);
    return out;
  }

  piece(ref: string): Piece {
    return toPiece(this.d.store.row(PIECES, this.idOf(PIECES, ref)));
  }

  photoFile(ref: string): string {
    const files = this.d.store.row(PIECES, this.idOf(PIECES, ref)).values.photos as DataFile[];
    const path = files[0]?.path && join(this.d.filesDir, files[0].path);
    if (!path || !existsSync(path)) throw new HttpError(404, "this piece has no photo");
    return path;
  }

  /** The pieces already there that look like the new one are given back with it: the same photo may be sent twice. */
  add(values: unknown, photo?: PhotoInput): { piece: Piece; alike: Piece[] } {
    const bytes = photo && photoBytes(photo);
    const before = this.pieces();
    const row = this.d.store.insert(PIECES, values);
    if (bytes) this.attach(row.id, photo!.mime, bytes);
    const piece = this.piece(row.id);
    return { piece, alike: before.filter((p) => alike(p, piece)) };
  }

  /** `photo` takes the place of the one shown; `gone` files the piece away, or brings it back. */
  edit(ref: string, values: unknown, o: { photo?: PhotoInput; gone?: boolean } = {}): Piece {
    const id = this.idOf(PIECES, ref);
    const bytes = o.photo && photoBytes(o.photo);
    this.d.store.patch(PIECES, id, values ?? {});
    if (bytes) {
      this.d.store.patch(PIECES, id, { photos: [] });
      this.attach(id, o.photo!.mime, bytes);
    }
    if (o.gone !== undefined) this.d.store.setArchived(PIECES, id, o.gone);
    return this.piece(id);
  }

  private attach(id: string, mime: string, bytes: Uint8Array) {
    attachFile(this.d, PIECES, id, "photos", `photo.${EXT[mime]}`, bytes);
  }

  outfits(limit = 15): Outfit[] {
    const pieces = new Map(this.pieces(true).map((p) => [p.id, p]));
    return this.d.store.rows(OUTFITS, { sort: ["jour:desc"], limit }).rows.map((r) => toOutfit(r, pieces));
  }

  outfit(ref: string): Outfit {
    const row = this.d.store.row(OUTFITS, this.idOf(OUTFITS, ref));
    return toOutfit(row, new Map(this.pieces(true).map((p) => [p.id, p])));
  }

  /** An outfit offered to the user, or what they say they wear (`worn`). */
  compose(o: { title: string; pieces: string[]; day?: string; occasion?: string; notes?: string; worn?: boolean }): Outfit {
    const ids = [...new Set(o.pieces.map((p) => this.idOf(PIECES, p)))];
    if (!ids.length) throw new HttpError(400, "an outfit needs at least one piece of the wardrobe");
    const day = o.day ?? this.today;
    const row = this.d.db.transaction(() => {
      const row = this.d.store.insert(OUTFITS, {
        titre: o.title,
        jour: day,
        statut: o.worn ? WORN : "Proposée",
        ...(o.occasion ? { occasion: o.occasion } : {}),
        ...(o.notes ? { notes: o.notes } : {}),
      });
      asApp(this.d.db, () => {
        const link = this.d.db.query("INSERT INTO tenues_pieces (tenue_id, piece_id) VALUES (?, ?)");
        for (const id of ids) link.run(row.id, id);
      });
      return row;
    })();
    return this.outfit(row.id);
  }

  wear(ref: string, day = this.today): Outfit {
    const outfit = this.outfit(ref);
    // Worn again: another day, and the first one keeps its own.
    if (outfit.status === WORN && outfit.day !== day) {
      return this.compose({ title: outfit.title, pieces: outfit.pieces.map((p) => p.id), day, occasion: outfit.occasion, worn: true });
    }
    this.d.store.patch(OUTFITS, outfit.id, { statut: WORN, jour: day });
    return this.outfit(outfit.id);
  }

  refuse(ref: string, reason?: string): Outfit {
    const outfit = this.outfit(ref);
    if (outfit.status === WORN) throw new HttpError(409, `“${outfit.title}” was worn on ${outfit.day}`);
    this.d.store.patch(OUTFITS, outfit.id, { statut: REFUSED, ...(reason ? { notes: reason } : {}) });
    return this.outfit(outfit.id);
  }

  /** Since when, and on how many days, what the user wears is known: without it "never worn" says nothing. */
  wearKnown(): { since?: string; days: number } {
    const r = this.d.db.query("SELECT min(jour) AS since, count(DISTINCT jour) AS days FROM tenues WHERE statut = ? AND archived_at IS NULL").get(WORN) as { since: string | null; days: number };
    return { ...(r.since ? { since: r.since } : {}), days: r.days };
  }

  private idOf(collection: string, ref: string): string {
    if (!/^[0-9a-f-]{4,36}$/i.test(ref)) throw new HttpError(400, `"${ref}" is not the id of ${collection === PIECES ? "a piece" : "an outfit"}`);
    const found = this.d.db.query(`SELECT id FROM ${collection} WHERE id LIKE ? LIMIT 2`).all(`${ref}%`) as { id: string }[];
    if (!found.length) throw new HttpError(404, `no ${collection === PIECES ? "piece" : "outfit"} ${ref}`);
    if (found.length > 1) throw new HttpError(409, `${ref} is the start of several ids: give more of it`);
    return found[0]!.id;
  }
}

/** Same kind of garment in the same colors. */
export const alike = (a: Piece, b: Piece) => !!a.category && a.category === b.category && a.colors.length > 0 && [...a.colors].sort().join() === [...b.colors].sort().join();

function photoBytes(p: PhotoInput): Uint8Array {
  if (!EXT[p.mime]) throw new HttpError(400, "a photo is a JPEG, PNG or WebP picture");
  const bytes = new Uint8Array(Buffer.from(p.dataBase64, "base64"));
  if (!bytes.length || bytes.length > PHOTO_BYTES) throw new HttpError(400, "the photo is empty or larger than 10 MB");
  return bytes;
}

function toPiece(r: DataRow): Piece {
  const v = r.values;
  const path = (v.photos as DataFile[])[0]?.path;
  const texts = { category: v.categorie, brand: v.marque, size: v.taille, material: v.matiere, pattern: v.motif, cut: v.coupe, condition: v.etat, verdict: v.avis, verdictReason: v.avis_raison, bought: v.achete_le, notes: v.notes, lastWorn: v.portee_le };
  return {
    id: r.id,
    ref: r.id.slice(0, SHORT),
    name: r.title,
    colors: strings(v.couleurs),
    seasons: strings(v.saisons),
    styles: strings(v.styles),
    worn: Number(v.portee_fois ?? 0),
    gone: !!r.archivedAt,
    ...Object.fromEntries(Object.entries(texts).flatMap(([k, x]) => (str(x) ? [[k, x]] : []))),
    ...(path ? { image: `/api/data/files?path=${encodeURIComponent(path)}` } : {}),
  };
}

function toOutfit(r: DataRow, pieces: Map<string, Piece>): Outfit {
  const v = r.values;
  return {
    id: r.id,
    ref: r.id.slice(0, SHORT),
    title: r.title,
    day: String(v.jour),
    status: String(v.statut),
    ...(str(v.occasion) ? { occasion: str(v.occasion) } : {}),
    ...(str(v.notes) ? { notes: str(v.notes) } : {}),
    pieces: strings(v.pieces).flatMap((id) => pieces.get(id) ?? []),
  };
}
