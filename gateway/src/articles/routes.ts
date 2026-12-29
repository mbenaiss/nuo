import { HttpError } from "../bots/service";
import { readFacts, shopAddress, type ArticleCard, type ArticleReviews, type Origin } from "./reviews";

type Ctx = { req: Request; params: string[]; url: URL };
export type ArticleRoute = [string, RegExp, (ctx: Ctx) => unknown];

const MOST_BYTES = 32 * 1024;

async function body(req: Request): Promise<Record<string, unknown>> {
  const raw = await req.text();
  if (raw.length > MOST_BYTES) throw new HttpError(413, "too much for an article");
  try {
    const b = JSON.parse(raw);
    if (b && typeof b === "object" && !Array.isArray(b)) return b;
  } catch {}
  throw new HttpError(400, "invalid JSON body");
}

function text(b: Record<string, unknown>, key: string, max: number): string | undefined {
  const v = b[key];
  return typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined;
}

const origin = (b: Record<string, unknown>): Origin => {
  if (typeof b.conversationId === "string") return { conversationId: b.conversationId };
  if (typeof b.ideaId === "string") return { ideaId: b.ideaId };
  throw new HttpError(400, "conversationId or ideaId is required");
};

/** Paired app: the details of an article of an `::articles` card, or found for a saved idea. Two calls, so that the photos do not wait for the opinion. */
export function articleRoutes(a: ArticleReviews): ArticleRoute[] {
  return [
    [
      "POST",
      /^\/api\/articles\/details$/,
      async ({ req }) => {
        const b = await body(req);
        return a.details(shopAddress(b.url), origin(b));
      },
    ],
    [
      "POST",
      /^\/api\/articles\/review$/,
      async ({ req }) => {
        const b = await body(req);
        const name = text(b, "name", 300);
        if (!name) throw new HttpError(400, "name is required");
        const [brand, price, oldPrice, note] = [text(b, "brand", 100), text(b, "price", 40), text(b, "oldPrice", 40), text(b, "note", 2000)];
        const card: ArticleCard = {
          url: shopAddress(b.url),
          name,
          ...(brand ? { brand } : {}),
          ...(price ? { price } : {}),
          ...(oldPrice ? { oldPrice } : {}),
          facts: readFacts(b.facts, 12),
          ...(note ? { note } : {}),
        };
        return a.review(card, origin(b));
      },
    ],
  ];
}
