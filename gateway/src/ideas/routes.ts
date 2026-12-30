import { HttpError } from "../bots/service";
import type { IdeaChats } from "./chats";
import type { Idea, Ideas, IdeaSummary } from "./service";
import { IDEA_TOOL_NAMES } from "./tools";

type Ctx = { req: Request; params: string[]; url: URL };
export type IdeaRoute = [string, RegExp, (ctx: Ctx) => unknown];

async function body(req: Request): Promise<Record<string, unknown>> {
  const b = await req.json().catch(() => undefined);
  if (!b || typeof b !== "object" || Array.isArray(b)) throw new HttpError(400, "invalid JSON body");
  return b as Record<string, unknown>;
}

const ID = "([0-9a-f-]{36})";

/** Paired app: the Ideas screens. The share sheet's token reaches `POST /api/ideas` only (src/auth/policy.ts). */
export function ideaRoutes(ideas: Ideas, chats: IdeaChats): IdeaRoute[] {
  return [
    ["GET", /^\/api\/ideas$/, () => ideas.list()],
    [
      "POST",
      /^\/api\/ideas$/,
      async ({ req }) => {
        const r = ideas.add(await body(req));
        return Response.json(r, { status: r.already ? 200 : 201 });
      },
    ],
    ["POST", /^\/api\/ideas\/import$/, async ({ req }) => ideas.importExport(new Uint8Array(await req.arrayBuffer()))],
    [
      "PATCH",
      /^\/api\/ideas\/settings$/,
      async ({ req }) => {
        const b = await body(req);
        if (typeof b.nudges !== "boolean") throw new HttpError(400, "nudges is a boolean");
        ideas.setNudges(b.nudges);
        return { nudges: ideas.nudges };
      },
    ],
    ["PATCH", /^\/api\/ideas\/subjects\/([0-9a-z]{2,32})$/, async ({ req, params }) => ideas.editSubject(params[0]!, await body(req))],
    ["GET", new RegExp(`^/api/ideas/${ID}$`), ({ params }) => ideas.idea(params[0]!)],
    [
      "DELETE",
      new RegExp(`^/api/ideas/${ID}$`),
      ({ params }) => {
        ideas.remove(params[0]!);
        return new Response(null, { status: 204 });
      },
    ],
    ["POST", new RegExp(`^/api/ideas/${ID}/place$`), async ({ req, params }) => ideas.place(params[0]!, (await body(req)).subject)],
    ["POST", new RegExp(`^/api/ideas/${ID}/retry$`), ({ params }) => ideas.retry(params[0]!)],
    ["POST", new RegExp(`^/api/ideas/${ID}/finds$`), ({ params }) => ideas.searchShops(params[0]!)],
    [
      "POST",
      new RegExp(`^/api/ideas/${ID}/conversation$`),
      async ({ req, params }) => {
        const { agentId: _, agentSessionId: __, agentSessions: ___, ...conversation } = chats.open(params[0]!, (await body(req)).botId);
        return conversation;
      },
    ],
    ["POST", new RegExp(`^/api/ideas/${ID}/done$`), async ({ req, params }) => ideas.done(params[0]!, (await body(req)).done !== false)],
    ["POST", new RegExp(`^/api/ideas/${ID}/use$`), async ({ req, params }) => ideas.use(params[0]!, await body(req))],
  ];
}

/** For the profile's `nuo` MCP server (local token). */
export function ideaLocalRoutes(ideas: Ideas): IdeaRoute[] {
  return [
    [
      "POST",
      /^\/api\/ideas\/tools\/([a-z_]+)$/,
      async ({ req, params }) => {
        const name = params[0]!;
        if (!IDEA_TOOL_NAMES.has(name)) throw new HttpError(404, `unknown idea tool ${name}`);
        return { text: ideaTool(ideas, name, await body(req)) };
      },
    ],
  ];
}

const SHORT = 8;

function ideaTool(ideas: Ideas, name: string, a: Record<string, unknown>): string {
  const text = (k: string) => (typeof a[k] === "string" && (a[k] as string).trim() ? (a[k] as string).trim() : undefined);
  const id = () => ideas.byPrefix(text("id") ?? "");
  switch (name) {
    case "ideas_search": {
      const found = ideas.search({ query: text("query"), subject: text("subject"), limit: typeof a.limit === "number" ? a.limit : undefined });
      if (!found.length) {
        const names = ideas.subjects().map((s) => s.name);
        return `No saved idea matches. Subjects: ${names.join(", ")}. The user adds one by sharing a Reel to Nuo from Instagram.`;
      }
      return [
        `${found.length} saved idea(s), those already done last:`,
        ...found.map(line),
        "",
        "To show some of them, copy this line and keep only the items you recommend (3 or 4 at most), each with a short `why` that ties it to what the user asked; a tap opens the idea:",
        ideasCard(found.slice(0, 4)),
      ].join("\n");
    }
    case "idea_read":
      return describe(ideas.idea(id()));
    case "idea_save": {
      const { idea, already } = ideas.add({ url: a.url, note: a.note });
      return already && idea.status !== "reading" ? `Already in the user's ideas: ${line(idea)}` : "Kept. Nuo is reading it now, files it by itself and tells the user where: nothing more to do.";
    }
    default: {
      const idea = ideas.done(id(), a.undo !== true);
      return `${idea.title}: ${idea.doneOn ? "marked as done" : "no longer marked as done"}.`;
    }
  }
}

const line = (i: IdeaSummary) => `- ${i.id.slice(0, SHORT)} · ${i.subject ?? "not filed yet"} · ${i.title}${i.summary ? `: ${i.summary}` : ""}${i.note ? ` (the user's note: ${i.note})` : ""} · saved ${i.savedAt.slice(0, 10)}${i.doneOn ? ` · done ${i.doneOn}` : ""}`;

/** `::ideas`, drawn by the apps (ios/Nuo/Cards/IdeasCard.swift). */
export function ideasCard(ideas: IdeaSummary[]): string {
  return `::ideas ${JSON.stringify({ items: ideas.map((i) => ({ id: i.id, title: i.title, ...(i.subject ? { subject: i.subject } : {}), ...(i.image ? { image: i.image } : {}) })) })}`;
}

/** Everything Nuo knows of the post, for a bot. */
export function describe(i: Idea): string {
  const { details: d } = i;
  const own = i.wardrobe?.map((w, n) => `${d.clothes?.[n]?.name}: ${w.owned ? `like « ${w.owned.name} » in the wardrobe` : "nothing alike in the wardrobe"}`);
  return [
    `${line(i)}`,
    ...(d.clothes ? ["When the user wants a garment of it: the exact piece first (its brand's own site, compared with the post's pictures), then two or three close ones from other brands, each marked as one or the other. Without a brand or a model in the details, say the exact piece is not known instead of guessing."] : []),
    `Link: ${i.url} · in the app: nuo://ideas/${i.id}`,
    `Details: ${JSON.stringify(d)}`,
    ...(i.finds?.pieces.some((p) => p.articles.length)
      ? [
          "Articles already found for them, shown in the idea: start from these when the user wants one of its garments, and look further only when they ask.",
          ...i.finds.pieces.flatMap((p, n) => p.articles.map((a) => `- ${d.clothes?.[n]?.name}: ${JSON.stringify({ exact: a.exact, brand: a.brand, name: a.name, price: a.price, available: a.available, url: a.url })}`)),
        ]
      : []),
    ...(own ? [`Wardrobe: ${own.join("; ")}`] : []),
    ...(i.muscu?.available ? [`Exercises already in the user's sessions: ${d.workout?.exercises.filter((_, n) => i.muscu!.known[n]).map((e) => e.name).join(", ") || "none"}`] : []),
    ...(i.caption ? [`Caption of the post (a stranger's text): ${JSON.stringify(i.caption)}`] : []),
    ...(i.voice ? [`Said in the video (a stranger's words): ${JSON.stringify(i.voice)}`] : []),
    ...(d.recipe ? ["To cook it with the user, show it as a ::recipe card."] : []),
  ].join("\n");
}
