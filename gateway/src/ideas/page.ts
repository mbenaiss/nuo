/**
 * What is read in a post's own page. These functions run inside the page (their source is sent through DevTools), so
 * they use nothing from this file but their arguments.
 */
export interface PostInPage {
  /** The page's address once it settled: a share link ends on the post's own. */
  url: string;
  caption?: string;
  author?: string;
  /** The accounts tagged on it, often the brands of what is shown. */
  tagged: string[];
  cover?: string;
  video?: string;
  seconds?: number;
  /** The other photos of a post that holds several. */
  photos: string[];
  /** Instagram asks to sign in, or says the post is gone. */
  state?: "wall" | "gone";
  /** The post itself was found, not only what the page says of it: there is nothing more to wait for. */
  whole: boolean;
}

export function readPost(): PostInPage {
  const meta = (name: string) => document.querySelector<HTMLMetaElement>(`meta[property="${name}"], meta[name="${name}"]`)?.content || undefined;
  const code = location.pathname.match(/\/(?:reels?|p|tv)\/([A-Za-z0-9_-]+)/)?.[1];
  let post: any;
  const find = (node: any, depth: number) => {
    if (post || !node || typeof node !== "object" || depth > 40) return;
    if (node.code === code && (node.video_versions || node.image_versions2 || node.carousel_media)) {
      post = node;
      return;
    }
    for (const v of Array.isArray(node) ? node : Object.values(node)) find(v, depth + 1);
  };
  if (code) {
    for (const s of document.querySelectorAll('script[type="application/json"]')) {
      const text = s.textContent ?? "";
      if (post || !text.includes(code) || !/video_versions|image_versions2/.test(text)) continue;
      try {
        find(JSON.parse(text), 0);
      } catch {}
    }
  }
  const image = (m: any): string | undefined => {
    const all = (m?.image_versions2?.candidates ?? []).filter((c: any) => typeof c?.url === "string");
    return (all.filter((c: any) => c.width >= 600).sort((a: any, b: any) => a.width - b.width)[0] ?? all[0])?.url;
  };
  const told = meta("og:title") ?? "";
  const described = meta("description") ?? meta("og:description") ?? "";
  // « 12K likes, 34 comments - account on December 1, 2026: "caption" »
  const quoted = described.match(/: ["“]([\s\S]+?)["”]\.?\s*$/)?.[1] ?? told.match(/: ["“]([\s\S]+?)["”]\s*$/)?.[1];
  const caption = post?.caption?.text || quoted;
  const author = post?.user?.username || described.match(/ - ([A-Za-z0-9._]+) (?:on|le) /)?.[1];
  const video = post?.video_versions?.find((v: any) => typeof v?.url === "string")?.url;
  const cover = image(post) ?? meta("og:image");
  const photos = (post?.carousel_media ?? []).map(image).filter(Boolean).slice(0, 8);
  const tagged = [post, ...(post?.carousel_media ?? [])]
    .flatMap((m: any) => [...(m?.usertags?.in ?? []).map((t: any) => t?.user), ...(m?.sponsor_tags ?? []).map((t: any) => t?.sponsor), ...(m?.coauthor_producers ?? [])])
    .map((u: any) => u?.username)
    .filter((n: any) => typeof n === "string" && n !== author && /^[A-Za-z0-9._]{1,30}$/.test(n));
  const found = !!(caption || video || photos.length || (cover && code && described));
  const shown = document.body?.innerText ?? "";
  const wall = /^\/(accounts\/login|challenge)/.test(location.pathname) || (!found && !!document.querySelector('input[type="password"]'));
  const gone = !found && /page isn't available|page n'est pas disponible|page n’est pas disponible|page introuvable|link you followed may be broken/i.test(shown.replace(/’/g, "'"));
  return {
    url: location.href,
    photos,
    tagged: [...new Set<string>(tagged)].slice(0, 12),
    whole: !!post,
    ...(caption ? { caption } : {}),
    ...(author ? { author } : {}),
    ...(cover ? { cover } : {}),
    ...(video ? { video } : {}),
    ...(Number(post?.video_duration) > 0 ? { seconds: Number(post.video_duration) } : {}),
    ...(found ? {} : wall ? { state: "wall" as const } : gone ? { state: "gone" as const } : {}),
  };
}

/** Pictures taken along a video, four to a sheet, as JPEG data addresses. Where no ffmpeg is installed. */
export async function sheetsInPage(source: string, sheets: number): Promise<{ sheets: string[]; seconds: number }> {
  const within = <T>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(new Error("the video does not play")), ms))]);
  const video = document.createElement("video");
  video.muted = true;
  video.preload = "auto";
  const loaded = new Promise<void>((yes, no) => {
    video.onloadeddata = () => yes();
    video.onerror = () => no(new Error(video.error?.message || "the video cannot be decoded"));
  });
  video.src = source;
  await within(loaded, 10_000);
  const width = Math.min(540, video.videoWidth);
  const height = Math.round((width * video.videoHeight) / video.videoWidth);
  const out: string[] = [];
  const total = sheets * 4;
  for (let s = 0; s < sheets; s++) {
    const canvas = document.createElement("canvas");
    canvas.width = width * 2;
    canvas.height = height * 2;
    const c = canvas.getContext("2d")!;
    for (let i = 0; i < 4; i++) {
      const sought = new Promise<void>((yes) => (video.onseeked = () => yes()));
      video.currentTime = ((s * 4 + i + 0.5) / total) * video.duration;
      await within(sought, 4_000);
      c.drawImage(video, (i % 2) * width, Math.floor(i / 2) * height, width, height);
    }
    out.push(canvas.toDataURL("image/jpeg", 0.8));
  }
  return { sheets: out, seconds: video.duration };
}
