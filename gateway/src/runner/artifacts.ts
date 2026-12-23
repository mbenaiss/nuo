import { realpath, stat } from "node:fs/promises";
import { DEFAULT_UI_LANGUAGE, t, type UiLanguage } from "../i18n/language";
import type { MessageKey } from "../i18n/messages";
import { basename, extname, isAbsolute, resolve, sep } from "node:path";
import { MAX_MEDIA_BYTES } from "../store/media";

/**
 * `::artifact {json}` on a line of its own: a file the bot wrote and wants the user to open, download or share.
 * `::image {json}` may name one of its files too.
 */
const FILE_CARD_LINE = /^::(artifact|image)[ \t]+(\{.*\})[ \t]*$/gm;

const MIME: Record<string, string> = {
  ".html": "text/html",
  ".htm": "text/html",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".md": "text/markdown",
  ".txt": "text/plain",
  ".csv": "text/csv",
  ".json": "application/json",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".zip": "application/zip",
  ".stl": "model/stl",
  ".3mf": "model/3mf",
  ".obj": "model/obj",
};

export function artifactMime(name: string): string {
  return MIME[extname(name).toLowerCase()] ?? "application/octet-stream";
}

export interface ArtifactOptions {
  /** Where a relative path may be, in order: the agent's own folder, then the bot's configured working directory. */
  bases: string[];
  /** The only folders a published file may come from, symlinks resolved. */
  roots: string[];
  save: (mime: string, bytes: Uint8Array, name: string) => Promise<string>;
  /** The language of the `error` the user reads on a card that could not be published. */
  lang?: UiLanguage;
  /** The turn is not over: a file that cannot be published yet keeps its line as the bot wrote it. */
  later?: boolean;
  /** The file behind a published card, and when it was last written. */
  saved?: (file: string, at: number) => void;
}

async function firstExisting(paths: string[]): Promise<string> {
  for (const p of paths.slice(0, -1)) {
    const found = await realpath(p).catch(() => undefined);
    if (found) return found;
  }
  return realpath(paths.at(-1)!);
}

class ArtifactError extends Error {
  constructor(readonly key: MessageKey) {
    super(key);
  }
}

/** The file of the bot's folder a card names; nothing when it already has an address the app can load. */
function localPath(kind: string, card: Record<string, unknown>): string | undefined {
  if (kind === "artifact") return typeof card.path === "string" && typeof card.url !== "string" ? card.path : undefined;
  const source = [card.url, card.src, card.path].find((v) => typeof v === "string" && v) as string | undefined;
  return !source || /^[a-z][a-z0-9+.-]*:/i.test(source) || source.startsWith("/api/") ? undefined : source;
}

/** What the app draws in an `::image` card; any other file gets the `::artifact` card, which opens it. */
const isPicture = (mime: string) => mime.startsWith("image/") && mime !== "image/svg+xml";

/**
 * Copies every file named by an `::artifact {"path": …}` or `::image {"url": …}` line into the media store and
 * rewrites the line with its `/api/media/…` url, so the app can show, download and share it without reaching the bot's
 * folder. A file that cannot be published gets an `::artifact` card with the reason in `error`.
 */
export async function publishArtifacts(text: string, o: ArtifactOptions): Promise<string> {
  const matches = [...text.matchAll(FILE_CARD_LINE)];
  if (!matches.length) return text;
  const roots = await Promise.all(o.roots.map((r) => realpath(r).catch(() => undefined)));
  const allowed = (p: string) => roots.some((r) => r && (p === r || p.startsWith(r + sep)));
  let out = text;
  for (const m of matches) {
    const kind = m[1]!;
    let card: Record<string, unknown>;
    try {
      card = JSON.parse(m[2]!);
    } catch {
      continue;
    }
    const path = localPath(kind, card);
    if (path === undefined) continue;
    const { path: _path, url: _url, src: _src, ...rest } = card;
    const title = [rest.title, rest.caption].find((v) => typeof v === "string" && v) ?? basename(path);
    let line: string;
    try {
      const real = await firstExisting(isAbsolute(path) ? [path] : o.bases.map((b) => resolve(b, path)));
      if (!allowed(real)) throw new ArtifactError("runner.artifactOutside");
      const info = await stat(real);
      if (!info.isFile()) throw new ArtifactError("runner.artifactMissing");
      if (info.size > MAX_MEDIA_BYTES) throw new ArtifactError("runner.artifactTooLarge");
      const name = basename(real);
      const mime = artifactMime(name);
      const url = `/api/media/${await o.save(mime, new Uint8Array(await Bun.file(real).arrayBuffer()), name)}`;
      o.saved?.(real, info.mtimeMs);
      line =
        kind === "image" && isPicture(mime)
          ? `::image ${JSON.stringify({ ...rest, url })}`
          : `::artifact ${JSON.stringify({ ...rest, title, name, mime, size: info.size, url })}`;
    } catch (e) {
      if (o.later) continue;
      const lang = o.lang ?? DEFAULT_UI_LANGUAGE;
      const error =
        e instanceof ArtifactError
          ? t(e.key, {}, lang)
          : (e as NodeJS.ErrnoException)?.code === "ENOENT"
            ? t("runner.artifactMissing", {}, lang)
            : t("runner.artifactFailed", { reason: (e as Error)?.message ?? String(e) }, lang);
      line = `::artifact ${JSON.stringify({ ...rest, title, name: basename(path), error })}`;
    }
    out = out.replace(m[0], () => line);
  }
  return out;
}
