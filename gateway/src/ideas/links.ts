import { inflateRawSync } from "node:zlib";

/** One post of Instagram as a link gives it: `code` is the same however the link was copied. */
export interface PostLink {
  url: string;
  code: string;
}

const POST = /^\/(?:[A-Za-z0-9._]+\/)?(reels?|p|tv)\/([A-Za-z0-9_-]{5,60})(?:\/|$)/;
const SHARED = /^\/share\/(?:reel\/|p\/)?([A-Za-z0-9_-]{5,60})(?:\/|$)/;

/** Instagram alone, over https: the gateway opens no other address on the strength of a link sent to it. */
export function postLink(raw: unknown): PostLink | undefined {
  if (typeof raw !== "string" || raw.length > 2000) return undefined;
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return undefined;
  }
  if (!/^https?:$/.test(url.protocol) || !/^(www\.|m\.)?instagram\.com$/.test(url.hostname) || url.port || url.username) return undefined;
  // The app's own share links hide the post's code; the page they lead to says it.
  const shared = url.pathname.match(SHARED);
  if (shared) return { url: `https://www.instagram.com${url.pathname}`, code: `share-${shared[1]}` };
  const post = url.pathname.match(POST);
  if (post) return { url: `https://www.instagram.com/${post[1] === "p" ? "p" : post[1] === "tv" ? "tv" : "reel"}/${post[2]}/`, code: post[2]! };
  return undefined;
}

/** The first post named in a text: a share sheet gives the link alone or in the middle of a sentence. */
export function linkIn(text: string): PostLink | undefined {
  for (const m of text.matchAll(/https?:\/\/[^\s"'<>]+/g)) {
    const link = postLink(m[0]);
    if (link) return link;
  }
  return undefined;
}

export interface SavedPost extends PostLink {
  account?: string;
  savedAt?: string;
  /** The Instagram collection it was kept in, when the export says. */
  collection?: string;
}

const MOST = 5000;
const MOST_JSON = 64 * 1024 * 1024;

/**
 * The saved posts of an Instagram export: its zip, or the JSON or HTML file inside. Instagram documents none of these
 * formats, so nothing is assumed but links next to dates and names.
 */
export function savedPosts(bytes: Uint8Array): SavedPost[] {
  const found = new Map<string, SavedPost>();
  const add = (p: SavedPost) => {
    const known = found.get(p.code);
    if (known) found.set(p.code, { ...p, ...known, ...(known.collection ? {} : p.collection ? { collection: p.collection } : {}) });
    else if (found.size < MOST) found.set(p.code, p);
  };
  const files = bytes[0] === 0x50 && bytes[1] === 0x4b ? unzip(bytes, (name) => /saved[^/]*\.(json|html)$/i.test(name)) : [bytes];
  for (const file of files) {
    const text = new TextDecoder().decode(file);
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      for (const m of text.matchAll(/https?:\/\/(?:www\.)?instagram\.com\/[^\s"'<>\\]+/g)) {
        const link = postLink(m[0]);
        if (link) add(link);
      }
      continue;
    }
    collect(json, add);
  }
  return [...found.values()];
}

function collect(json: unknown, add: (p: SavedPost) => void) {
  let collection: string | undefined;
  const keep = (link: PostLink, account: string | undefined, timestamp: unknown) => {
    const at = Number(timestamp);
    add({ ...link, ...(account ? { account } : {}), ...(at > 0 ? { savedAt: new Date(at * 1000).toISOString() } : {}), ...(collection ? { collection } : {}) });
  };
  const visit = (node: unknown, account: string | undefined, depth: number) => {
    if (!node || typeof node !== "object" || depth > 12) return;
    if (Array.isArray(node)) return node.forEach((x) => visit(x, account, depth + 1));
    const o = node as Record<string, unknown>;
    const title = text(o.title) ?? account;
    const link = postLink(o.href);
    if (link) keep(link, title, o.timestamp);
    if (o.string_map_data && typeof o.string_map_data === "object") {
      const entries = Object.values(o.string_map_data).filter((x): x is { value?: unknown; href?: unknown; timestamp?: unknown } => !!x && typeof x === "object");
      const label = entries.map((e) => text(e.value)).find(Boolean);
      const linked = entries.filter((e) => postLink(e.href));
      for (const e of linked) keep(postLink(e.href)!, text(o.title) ?? text(e.value) ?? account, e.timestamp || entries.find((x) => x.timestamp)?.timestamp);
      // An entry with a name and no link opens a collection: the ones that follow are in it.
      if (!linked.length && label) collection = label;
      return;
    }
    for (const v of Object.values(o)) visit(v, title, depth + 1);
  };
  visit(json, undefined, 0);
}

/** Instagram's exports write UTF-8 as if each byte were a character. */
function text(v: unknown): string | undefined {
  if (typeof v !== "string" || !v.trim()) return undefined;
  if (!/[\u0080-\u00ff]/.test(v) || /[^\u0000-\u00ff]/.test(v)) return v.trim().slice(0, 100);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(v, (c) => c.charCodeAt(0))).trim().slice(0, 100);
  } catch {
    return v.trim().slice(0, 100);
  }
}

export class ArchiveError extends Error {}

/** The wanted files of a zip, read from its central directory. */
function unzip(zip: Uint8Array, wanted: (name: string) => boolean): Uint8Array[] {
  const b = Buffer.from(zip.buffer, zip.byteOffset, zip.byteLength);
  const end = b.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  if (end < 0) throw new ArchiveError("the zip is cut or damaged");
  const out: Uint8Array[] = [];
  let left = MOST_JSON;
  try {
    let at = b.readUInt32LE(end + 16);
    for (let n = b.readUInt16LE(end + 10); n > 0 && b.readUInt32LE(at) === 0x02014b50; n--) {
      const method = b.readUInt16LE(at + 10);
      const size = b.readUInt32LE(at + 20);
      const nameLength = b.readUInt16LE(at + 28);
      const name = b.toString("utf8", at + 46, at + 46 + nameLength);
      const local = b.readUInt32LE(at + 42);
      at += 46 + nameLength + b.readUInt16LE(at + 30) + b.readUInt16LE(at + 32);
      if (!wanted(name)) continue;
      const start = local + 30 + b.readUInt16LE(local + 26) + b.readUInt16LE(local + 28);
      const data = b.subarray(start, start + size);
      const file = method === 0 ? data : method === 8 ? inflateRawSync(data, { maxOutputLength: left }) : undefined;
      if (!file) continue;
      left -= file.length;
      if (left < 0) break;
      out.push(file);
    }
  } catch {
    throw new ArchiveError("the zip is cut or damaged");
  }
  return out;
}
