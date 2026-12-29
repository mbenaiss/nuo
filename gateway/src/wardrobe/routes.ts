import { HttpError } from "../bots/service";
import type { MediaStore } from "../store/media";
import type { PhotoInput, Wardrobe } from "./service";

type Ctx = { req: Request; params: string[]; url: URL };
export type WardrobeRoute = [string, RegExp, (ctx: Ctx) => unknown];

async function body(req: Request): Promise<Record<string, unknown>> {
  const b = await req.json().catch(() => undefined);
  if (!b || typeof b !== "object" || Array.isArray(b)) throw new HttpError(400, "invalid JSON body");
  return b as Record<string, unknown>;
}

function photo(b: Record<string, unknown>): PhotoInput | undefined {
  if (b.photo === undefined) return undefined;
  const p = b.photo as Partial<PhotoInput> | null;
  if (typeof p?.mime !== "string" || typeof p.dataBase64 !== "string") throw new HttpError(400, "photo is {mime, dataBase64}");
  return { mime: p.mime, dataBase64: p.dataBase64 };
}

const text = (b: Record<string, unknown>, key: string): string | undefined => {
  const v = b[key];
  if (v === undefined || v === null || v === "") return undefined;
  if (typeof v !== "string") throw new HttpError(400, `${key} is a text`);
  return v.trim() || undefined;
};

const PIECE = "([0-9a-f-]+)";

/** For the stylist's command (local token). The app reads the same rows as any collection (docs/data.md). */
export function wardrobeLocalRoutes(w: Wardrobe, media: MediaStore): WardrobeRoute[] {
  const sent = (url: URL) => {
    const conversation = url.searchParams.get("conversation");
    if (!conversation) throw new HttpError(400, "conversation is required");
    const messages = Number(url.searchParams.get("messages") ?? 1);
    if (!Number.isInteger(messages) || messages < 1 || messages > 20) throw new HttpError(400, "messages is between 1 and 20");
    return w.sentPhotos(conversation, messages);
  };
  return [
    ["GET", /^\/api\/wardrobe\/photos$/, ({ url }) => sent(url)],
    [
      "GET",
      /^\/api\/wardrobe\/photos\/([^/]+)$/,
      ({ params, url }) => {
        const p = sent(url).find((p) => p.id === params[0]);
        const file = p && media.file(p.id);
        if (!file) throw new HttpError(404, "photo not found");
        return new Response(file, { headers: { "content-type": p.mime } });
      },
    ],
    ["GET", /^\/api\/wardrobe\/pieces$/, ({ url }) => ({ pieces: w.pieces(url.searchParams.get("gone") === "1"), wear: w.wearKnown(), today: w.today })],
    [
      "POST",
      /^\/api\/wardrobe\/pieces$/,
      async ({ req }) => {
        const b = await body(req);
        return w.add(b.values, photo(b));
      },
    ],
    [
      "PATCH",
      new RegExp(`^/api/wardrobe/pieces/${PIECE}$`),
      async ({ req, params }) => {
        const b = await body(req);
        return w.edit(params[0]!, b.values, { photo: photo(b), ...(typeof b.gone === "boolean" ? { gone: b.gone } : {}) });
      },
    ],
    ["GET", new RegExp(`^/api/wardrobe/pieces/${PIECE}/photo$`), ({ params }) => new Response(Bun.file(w.photoFile(params[0]!)))],
    ["GET", /^\/api\/wardrobe\/outfits$/, () => w.outfits()],
    [
      "POST",
      /^\/api\/wardrobe\/outfits$/,
      async ({ req }) => {
        const b = await body(req);
        const title = text(b, "title");
        if (!title) throw new HttpError(400, "an outfit needs a title");
        if (!Array.isArray(b.pieces) || !b.pieces.every((p) => typeof p === "string")) throw new HttpError(400, "pieces is the list of the pieces' ids");
        return w.compose({ title, pieces: b.pieces, day: text(b, "day"), occasion: text(b, "occasion"), notes: text(b, "note"), worn: b.worn === true });
      },
    ],
    ["POST", new RegExp(`^/api/wardrobe/outfits/${PIECE}/worn$`), async ({ req, params }) => w.wear(params[0]!, text(await body(req), "day"))],
    ["POST", new RegExp(`^/api/wardrobe/outfits/${PIECE}/refused$`), async ({ req, params }) => w.refuse(params[0]!, text(await body(req), "reason"))],
  ];
}
