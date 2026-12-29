import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { findBinary } from "../agents/host";
import { Cdp } from "../browser/cdp";
import { fetchImage, Tab } from "../style/browse";
import { postLink } from "./links";
import { readPost, sheetsInPage, type PostInPage } from "./page";

export interface Picture {
  mime: string;
  bytes: Uint8Array;
}

/** Everything the gateway could get of one post: what a person sees and hears of it. */
export interface Post {
  url: string;
  code?: string;
  caption?: string;
  author?: string;
  /** The accounts tagged on the post, often the brands of what is shown. */
  tagged?: string[];
  cover?: Picture;
  /** The post's photos, or pictures taken along its video, four to a sheet. */
  pictures: Picture[];
  /** What is said in the video. */
  voice?: string;
  /** What could not be had, for the model not to guess it. */
  missing: string[];
}

/**
 * `gone`: deleted, private or refused to a visitor without an account; asking again gives nothing.
 * `wall`: Instagram asks everyone to sign in for now, which passes. `broken`: anything else, worth another try.
 */
export class ReadError extends Error {
  constructor(
    readonly reason: "gone" | "wall" | "broken",
    message: string,
  ) {
    super(message);
  }
}

export interface ReaderOptions {
  /** Starts the shared browser when needed and gives its DevTools address. */
  browser: () => Promise<string>;
  /** What is said in a sound file; undefined when the gateway has no transcription. */
  transcribe?: (audio: Picture, seconds: number) => Promise<string | undefined>;
  ffmpeg?: string | null;
  /** Tests serve the pages and files from this machine. */
  allowed?: (url: string) => boolean;
  settleMs?: number;
}

const SETTLE_MS = 12_000;
const VIDEO_BYTES = 80 * 1024 * 1024;
/** A bigger video goes neither to the browser's page nor to the transcription as it is. */
const WHOLE_BYTES = 24 * 1024 * 1024;
const LONGEST_S = 15 * 60;
const SHEETS = 2;
/** A caption this long usually holds the recipe or the list itself. */
const TELLING = 400;
const ffmpegHere = () => findBinary("ffmpeg");

/** The addresses a post's own page gives for its files: Instagram's, never another site's nor the house's. */
export const instagramFile = (raw: string) => {
  try {
    const url = new URL(raw);
    return url.protocol === "https:" && !url.port && /\.(cdninstagram\.com|fbcdn\.net)$/.test(url.hostname);
  } catch {
    return false;
  }
};

/**
 * Reads one post as a visitor without an account would: in a private window of the shared browser, so neither the
 * user's Instagram account nor their other sign-ins take part.
 */
export class PostReader {
  constructor(private o: ReaderOptions) {}

  /** `thrifty`: a video whose caption already says a lot is not transcribed (an import reads hundreds of posts). `silent`: none is. */
  async read(url: string, o: { thrifty?: boolean; silent?: boolean } = {}): Promise<Post> {
    let cdp: Cdp;
    try {
      cdp = await Cdp.connect(await this.o.browser());
    } catch (e) {
      throw new ReadError("broken", `the shared browser does not answer (${(e as Error).message})`);
    }
    const { browserContextId } = await cdp.send<{ browserContextId: string }>("Target.createBrowserContext", { disposeOnDetach: true });
    try {
      const page = await this.page(cdp, browserContextId, url);
      if (page.state === "wall") throw new ReadError("wall", "Instagram asks to sign in");
      if (page.state === "gone") throw new ReadError("gone", "the post is private or no longer there");
      if (!page.caption && !page.video && !page.cover) throw new ReadError("broken", "the page of the post stayed empty");
      return await this.gather(cdp, browserContextId, page, o.silent === true || (o.thrifty === true && (page.caption?.length ?? 0) >= TELLING));
    } finally {
      await cdp.send("Target.disposeBrowserContext", { browserContextId }).catch(() => {});
      cdp.close();
    }
  }

  private async page(cdp: Cdp, context: string, url: string): Promise<PostInPage> {
    const tab = await Tab.open(cdp, context);
    try {
      await tab.go(url).catch((e) => {
        throw new ReadError("broken", (e as Error).message);
      });
      const deadline = Date.now() + (this.o.settleMs ?? SETTLE_MS);
      for (;;) {
        const page = await tab.run(readPost).catch(() => undefined);
        if (page?.state || page?.whole) return page;
        if (Date.now() > deadline) {
          if (page) return page;
          throw new ReadError("broken", "the page could not be read");
        }
        await Bun.sleep(700);
      }
    } finally {
      await tab.close();
    }
  }

  private async gather(cdp: Cdp, context: string, page: PostInPage, silent: boolean): Promise<Post> {
    const allowed = this.o.allowed ?? instagramFile;
    const picture = async (address: string | undefined) => (address && allowed(address) ? await fetchImage(address, page.url) : undefined);
    const post: Post = {
      url: page.url,
      code: postLink(page.url)?.code,
      ...(page.caption ? { caption: page.caption } : {}),
      ...(page.author ? { author: page.author } : {}),
      ...(page.tagged?.length ? { tagged: page.tagged } : {}),
      cover: await picture(page.cover ?? page.photos[0]),
      pictures: [],
      missing: [],
    };
    for (const p of page.photos.slice(0, 4)) {
      const got = await picture(p);
      if (got) post.pictures.push(got);
    }
    if (page.video && allowed(page.video)) {
      const video = await download(page.video, page.url);
      if (!video) post.missing.push("the video, which could not be downloaded");
      else await this.watch(cdp, context, video, page.seconds, post, silent);
    }
    return post;
  }

  /** What the video shows and says. Each part may fail without losing the rest. */
  private async watch(cdp: Cdp, context: string, video: Uint8Array, told: number | undefined, post: Post, silent: boolean) {
    const ffmpeg = this.o.ffmpeg === undefined ? ffmpegHere() : this.o.ffmpeg;
    const dir = mkdtempSync(join(tmpdir(), "nuo-reel-"));
    const file = join(dir, "reel.mp4");
    try {
      await Bun.write(file, video);
      let seconds = told;
      let sound: Picture | undefined = video.length <= WHOLE_BYTES ? { mime: "video/mp4", bytes: video } : undefined;
      if (ffmpeg) {
        seconds ??= await duration(ffmpeg, file);
        const spread = Math.min(seconds ?? 30, LONGEST_S);
        await run([ffmpeg, "-v", "error", "-i", file, "-an", "-vf", `fps=${(SHEETS * 4) / spread},scale='min(540,iw)':-2,tile=2x2`, "-frames:v", String(SHEETS), "-q:v", "4", join(dir, "sheet-%d.jpg")]);
        for (let i = 1; i <= SHEETS; i++) {
          const sheet = Bun.file(join(dir, `sheet-${i}.jpg`));
          if (await sheet.exists()) post.pictures.push({ mime: "image/jpeg", bytes: await sheet.bytes() });
        }
        if (silent) return;
        const audio = join(dir, "voice.m4a");
        const heard = await run([ffmpeg, "-v", "error", "-i", file, "-vn", "-t", String(LONGEST_S), "-ac", "1", "-b:a", "64k", audio]);
        // A video without sound fails here: nothing to transcribe, rather than its bytes sent for nothing.
        sound = heard && (await Bun.file(audio).exists()) ? { mime: "audio/mp4", bytes: await Bun.file(audio).bytes() } : undefined;
      } else if (video.length <= WHOLE_BYTES) {
        const seen = await this.framesInBrowser(cdp, context, video).catch((e) => {
          console.warn(`[ideas] pictures of the video: ${(e as Error).message}`);
          return undefined;
        });
        seconds ??= seen?.seconds;
        for (const s of seen?.sheets ?? []) post.pictures.push({ mime: "image/jpeg", bytes: new Uint8Array(Buffer.from(s.slice(s.indexOf(",") + 1), "base64")) });
      }
      if (!post.pictures.length) post.missing.push("the pictures of the video");
      if (!sound || silent) return;
      if (!this.o.transcribe) return void post.missing.push("what is said in the video, the gateway having no transcription");
      const voice = await this.o.transcribe(sound, Math.ceil(Math.min(seconds ?? 60, LONGEST_S))).catch((e) => {
        console.warn(`[ideas] voice: ${(e as Error).message}`);
        return null;
      });
      if (voice === null || voice === undefined) post.missing.push("what is said in the video");
      else if (voice.trim()) post.voice = voice.trim();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }

  private async framesInBrowser(cdp: Cdp, context: string, video: Uint8Array): Promise<{ sheets: string[]; seconds: number }> {
    const tab = await Tab.open(cdp, context);
    try {
      const source = `data:video/mp4;base64,${Buffer.from(video).toString("base64")}`;
      // DevTools gives a call 15 seconds: the page works on its own and is asked now and then.
      await tab.run(`void (window.nuo = {}, (${sheetsInPage})(${JSON.stringify(source)}, ${SHEETS}).then((r) => (window.nuo.done = r), (e) => (window.nuo.failed = String(e?.message ?? e))))`);
      for (let i = 0; i < 90; i++) {
        await Bun.sleep(500);
        const state = await tab.run<{ done?: { sheets: string[]; seconds: number }; failed?: string }>("window.nuo");
        if (state.failed) throw new Error(state.failed);
        if (state.done) return state.done;
      }
      throw new Error("the browser took too long");
    } finally {
      await tab.close();
    }
  }
}

async function download(url: string, page: string): Promise<Uint8Array | undefined> {
  try {
    const res = await fetch(url, { headers: { referer: `${new URL(page).origin}/` }, redirect: "error", signal: AbortSignal.timeout(120_000) });
    if (!res.ok || !res.body || Number(res.headers.get("content-length") ?? 0) > VIDEO_BYTES) return undefined;
    const parts: Uint8Array[] = [];
    let size = 0;
    for await (const part of res.body) {
      size += part.length;
      if (size > VIDEO_BYTES) return undefined;
      parts.push(part);
    }
    return size ? Buffer.concat(parts) : undefined;
  } catch {
    return undefined;
  }
}

async function run(command: string[]): Promise<boolean> {
  const p = Bun.spawn(command, { stdin: "ignore", stdout: "ignore", stderr: "ignore", timeout: 120_000 });
  return (await p.exited) === 0;
}

async function duration(ffmpeg: string, file: string): Promise<number | undefined> {
  const p = Bun.spawn([ffmpeg, "-hide_banner", "-i", file], { stdin: "ignore", stdout: "ignore", stderr: "pipe", timeout: 30_000 });
  const m = (await new Response(p.stderr).text()).match(/Duration: (\d+):(\d+):([\d.]+)/);
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : undefined;
}
