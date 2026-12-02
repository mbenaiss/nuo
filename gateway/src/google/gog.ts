import { HttpError } from "../bots/service";
import type { CommandRunner } from "../calendar/google";
import { isEmail } from "../calendar/validate";
import { t } from "../i18n/language";
import { draftFromPayload, draftIdArg, recipients, type EmailDraft, type GmailPart } from "./api";

type Args = Record<string, unknown>;

const bad = (m: string) => new HttpError(400, m);
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** `--account` also takes gog's aliases and `auto`: only a plain address reaches it. */
export function gogAccount(email: string): string {
  const e = email.trim().toLowerCase();
  if (!isEmail(e)) throw bad(t("google.draftAccountUnavailable"));
  return e;
}

/**
 * Drafts of the Google accounts the gateway host's gog CLI holds and Nuo does not, so the `::email` card works for
 * them too. Owner profile only, like every other use of gog.
 */
export class GogDrafts {
  constructor(
    private run: CommandRunner,
    private timeoutMs = 30_000,
  ) {}

  private async gog(email: string, args: string[]): Promise<any> {
    const r = await this.run(["gmail", "drafts", ...args, `--account=${gogAccount(email)}`, "--json", "--no-input"], this.timeoutMs).catch((e) => {
      throw bad(`${t("google.gogUnavailable")} (${clip(String((e as Error)?.message ?? e), 200)})`);
    });
    if (r.code !== 0) {
      const why = (r.stderr || r.stdout).trim();
      if (/\b404\b|not ?found/i.test(why)) throw new HttpError(404, t("google.draftGone"));
      // A 400 with gog's own words: a 403 would read as "pair again" in the app, and a version gap shows on the card.
      throw bad(`gog gmail drafts ${args[0]}: ${clip(why, 300) || `exit ${r.code}`}`);
    }
    try {
      return r.stdout.trim() ? JSON.parse(r.stdout) : {};
    } catch {
      throw bad(`gog gmail drafts ${args[0]} returned invalid JSON`);
    }
  }

  async readDraft(email: string, id: string): Promise<EmailDraft> {
    const out = await this.gog(email, ["get", draftIdArg(id), "--format=raw"]);
    const d = out?.draft ?? out;
    const m = d?.message ?? {};
    const payload: GmailPart | undefined = typeof m.raw === "string" ? parseMime(Buffer.from(m.raw, "base64url").toString("latin1")) : m.payload;
    if (!payload) throw bad("gog gmail drafts get returned no message");
    return draftFromPayload(gogAccount(email), String(d?.id ?? id), payload);
  }

  /** Passes only the fields given, so gog keeps the thread, the reply headers and the attachments. */
  async updateDraft(email: string, id: string, a: Args): Promise<EmailDraft> {
    const current = await this.readDraft(email, id);
    if (a.subject !== undefined && typeof a.subject !== "string") throw bad("subject must be a string");
    if (a.body !== undefined && typeof a.body !== "string") throw bad("body must be a string");
    const args = ["update", draftIdArg(id)];
    if (a.to !== undefined) {
      const to = recipients(a.to, "to");
      if (!to.length) throw bad(t("google.draftNoRecipient"));
      args.push(`--to=${to.join(", ")}`);
    }
    if (a.cc !== undefined) args.push(`--cc=${recipients(a.cc, "cc").join(", ")}`);
    if (a.bcc !== undefined) args.push(`--bcc=${recipients(a.bcc, "bcc").join(", ")}`);
    const subject = a.subject === undefined ? current.subject : (a.subject as string).trim();
    if (/[\r\n]/.test(subject)) throw bad("subject contains a line break");
    args.push(`--subject=${subject}`);
    if (a.body !== undefined) args.push(`--body=${a.body as string}`);
    await this.gog(email, args);
    return this.readDraft(email, id);
  }

  async sendDraft(email: string, id: string): Promise<{ account: string; messageId?: string }> {
    const out = await this.gog(email, ["send", draftIdArg(id)]);
    const sent = out?.message ?? out?.sent ?? out;
    const messageId = sent?.id ?? out?.messageId;
    return { account: gogAccount(email), messageId: typeof messageId === "string" ? messageId : undefined };
  }
}

/** Header bytes are read as latin1; a header written raw in UTF-8 (8-bit headers) is decoded as such. */
function headerText(latin1: string): string {
  const bytes = Buffer.from(latin1, "latin1");
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return latin1;
  }
}

const param = (value: string | undefined, name: string) => value?.match(new RegExp(`(?:^|;)\\s*${name}\\*?="?([^";]+)"?`, "i"))?.[1]?.trim();

/**
 * An RFC 822 message (its bytes as a latin1 string) as the MIME tree Gmail's `format=full` returns: leaves carry
 * their decoded bytes in base64url, so the reading of an API draft applies unchanged.
 */
export function parseMime(raw: string): GmailPart {
  const sep = raw.search(/\r?\n\r?\n/);
  const head = sep < 0 ? raw : raw.slice(0, sep);
  const body = sep < 0 ? "" : raw.slice(sep).replace(/^\r?\n\r?\n/, "");
  const headers = head
    .replace(/\r?\n[ \t]+/g, " ")
    .split(/\r?\n/)
    .filter((l) => l.includes(":"))
    .map((l) => ({ name: l.slice(0, l.indexOf(":")).trim(), value: headerText(l.slice(l.indexOf(":") + 1).trim()) }));
  const get = (name: string) => headers.find((h) => h.name.toLowerCase() === name)?.value;
  const contentType = get("content-type") ?? "text/plain";
  const mimeType = contentType.split(";")[0]!.trim().toLowerCase() || "text/plain";
  const filename = param(get("content-disposition"), "filename") ?? param(contentType, "name");
  const boundary = param(contentType, "boundary");
  if (mimeType.startsWith("multipart/") && boundary) {
    const parts: string[][] = [];
    let current: string[] | undefined;
    for (const line of body.split(/\r?\n/)) {
      const l = line.trimEnd();
      if (l === `--${boundary}` || l === `--${boundary}--`) {
        if (current) parts.push(current);
        current = l.endsWith(`${boundary}--`) ? undefined : [];
        if (!current) break;
      } else current?.push(line);
    }
    if (current) parts.push(current);
    return { mimeType, headers, parts: parts.map((p) => parseMime(p.join("\r\n"))) };
  }
  const encoding = (get("content-transfer-encoding") ?? "").toLowerCase();
  const bytes =
    encoding === "base64"
      ? Buffer.from(body.replace(/\s+/g, ""), "base64")
      : encoding === "quoted-printable"
        ? Buffer.from(body.replace(/=\r?\n/g, "").replace(/=([0-9A-Fa-f]{2})/g, (_m, h: string) => String.fromCharCode(parseInt(h, 16))), "latin1")
        : Buffer.from(body, "latin1");
  return { mimeType, ...(filename ? { filename } : {}), headers, body: { data: bytes.toString("base64url"), size: bytes.length } };
}
