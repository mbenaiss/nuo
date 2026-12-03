import { closeSync, copyFileSync, openSync, readSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import type { MediaStore } from "../store/media";

export const MAX_LOGO_BYTES = 1024 * 1024;
/** Apps send about 512 px; a bigger picture would cost every screen that draws it. */
export const MAX_LOGO_SIDE = 2048;

export type LogoType = "image/png" | "image/jpeg" | "image/webp";
const EXT: Record<LogoType, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
const ID_RE = /^logo-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$/;

export class LogoError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const u16be = (b: Uint8Array, i: number) => (b[i]! << 8) | b[i + 1]!;
const u32be = (b: Uint8Array, i: number) => ((b[i]! << 24) | (b[i + 1]! << 16) | (b[i + 2]! << 8) | b[i + 3]!) >>> 0;
const u24le = (b: Uint8Array, i: number) => b[i]! | (b[i + 1]! << 8) | (b[i + 2]! << 16);
const ascii = (b: Uint8Array, i: number, n: number) => String.fromCharCode(...b.subarray(i, i + n));

/** The type the first bytes say, whatever the name or the declared type. SVG, GIF and the rest are none of these. */
export function sniffLogo(b: Uint8Array): LogoType | undefined {
  if (b.length >= 8 && b[0] === 0x89 && ascii(b, 1, 3) === "PNG" && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return "image/png";
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 12 && ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WEBP") return "image/webp";
  return undefined;
}

/** Width and height from the headers, so that a small file declaring a huge picture is refused before any app decodes it. */
export function logoSize(b: Uint8Array, type: LogoType): { width: number; height: number } | undefined {
  if (type === "image/png") return b.length >= 24 && ascii(b, 12, 4) === "IHDR" ? { width: u32be(b, 16), height: u32be(b, 20) } : undefined;
  if (type === "image/jpeg") {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return undefined;
      const marker = b[i + 1]!;
      if (marker === 0xff) {
        i++;
        continue;
      }
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        i += 2;
        continue;
      }
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) return { height: u16be(b, i + 5), width: u16be(b, i + 7) };
      i += 2 + u16be(b, i + 2);
    }
    return undefined;
  }
  if (b.length < 30) return undefined;
  const chunk = ascii(b, 12, 4);
  if (chunk === "VP8X") return { width: u24le(b, 24) + 1, height: u24le(b, 27) + 1 };
  if (chunk === "VP8L") {
    const bits = b[21]! | (b[22]! << 8) | (b[23]! << 16) | (b[24]! << 24);
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
  }
  if (chunk === "VP8 ") return { width: (b[26]! | (b[27]! << 8)) & 0x3fff, height: (b[28]! | (b[29]! << 8)) & 0x3fff };
  return undefined;
}

/** Bot logos live in the profile's media folder under a `logo-` name that only this class writes. */
export class LogoStore {
  constructor(private media: MediaStore) {}

  isId(id: unknown): id is string {
    return typeof id === "string" && ID_RE.test(id);
  }

  /** Checks the real content, then stores it; the reply is the id a bot config keeps in `logo`. */
  async save(bytes: Uint8Array): Promise<string> {
    if (bytes.length === 0) throw new LogoError(400, "the image is empty");
    if (bytes.length > MAX_LOGO_BYTES) throw new LogoError(413, `the image is too large: ${MAX_LOGO_BYTES / 1024} KB at most (the app scales it to about 512 px)`);
    const type = sniffLogo(bytes);
    if (!type) throw new LogoError(415, "the image must be a PNG, JPEG or WebP file");
    const size = logoSize(bytes, type);
    if (!size || size.width < 1 || size.height < 1) throw new LogoError(400, "the image header is not readable");
    if (size.width > MAX_LOGO_SIDE || size.height > MAX_LOGO_SIDE) {
      throw new LogoError(413, `the image is ${size.width} x ${size.height} px: ${MAX_LOGO_SIDE} px at most on a side (the app scales it to about 512 px)`);
    }
    const id = `logo-${crypto.randomUUID()}.${EXT[type]}`;
    await Bun.write(join(this.media.dir, id), bytes);
    return id;
  }

  /** Written by `save` in this profile's folder and still an image of the type its name says. */
  has(id: string): boolean {
    if (!this.isId(id)) return false;
    const path = join(this.media.dir, id);
    try {
      if (statSync(path).size > MAX_LOGO_BYTES) return false;
      const head = new Uint8Array(32);
      const fd = openSync(path, "r");
      try {
        readSync(fd, head, 0, 32, 0);
      } finally {
        closeSync(fd);
      }
      const type = sniffLogo(head);
      return !!type && id.endsWith(`.${EXT[type]}`);
    } catch {
      return false;
    }
  }

  /** A cloned bot gets its own file: deleting one bot must not take the other's image with it. */
  copy(id: string): string | undefined {
    if (!this.has(id)) return undefined;
    const next = `logo-${crypto.randomUUID()}.${id.split(".").pop()}`;
    copyFileSync(join(this.media.dir, id), join(this.media.dir, next));
    return next;
  }

  remove(ids: Iterable<string>) {
    for (const id of ids) if (this.isId(id)) rmSync(join(this.media.dir, id), { force: true });
  }
}
