import type { Database } from "bun:sqlite";
import { HttpError } from "../bots/service";
import { safeUrl } from "../browser/manager";
import type { Companions } from "../companion/service";
import { GATEWAY_TARGET } from "../companion/terminals";
import { newId, now } from "../store/store";
import type { ConversationWorktree } from "../protocol";
import { DEFAULT_REFS, defaultBranch, DIFF, EMPTY_TREE, GIT, parseChanges, parseStatus, parseWorktrees, shortRef, worktreePath, type FileChange, type Status, type WorktreeEntry } from "./git";
import { parsePullRequest, PR_FIELDS, type PullRequest } from "./github";
import type { Run, RunOptions, RunResult } from "./run";

const MAX_PROJECTS = 50;
const MAX_PATCH = 512 * 1024;
const MAX_FILES = 2000;
const FETCH_SEC = 45;
const CHECKOUT_SEC = 300;
/** How long a development server gets to answer after its command was typed. */
const START_SEC = 60;

export interface Project {
  id: string;
  name: string;
  path: string;
  /** `gateway`, or the id of a computer. */
  target: string;
  targetName: string;
  online: boolean;
  /** How to see it run: a command for a terminal of the worktree, and the address it answers at on that machine. */
  preview?: Preview;
}

export interface Preview {
  command?: string;
  url: string;
}

export interface Worktree extends Omit<WorktreeEntry, "bare">, Status {
  main: boolean;
  /** Commits made since the default branch. */
  commits: number;
}

export type Scope = "branch" | "uncommitted";

export interface Changes {
  /** What the files are compared to: the default branch's name, or nothing for the last commit. */
  base?: string;
  files: FileChange[];
  added: number;
  removed: number;
  truncated?: boolean;
}

interface Row {
  id: string;
  name: string;
  path: string;
  target: string;
  preview: string | null;
}

const line = (v: unknown, max: number, what: string): string => {
  const s = typeof v === "string" ? v.trim() : "";
  if (!s || s.length > max || /[\x00-\x1f\x7f]/.test(s)) throw new HttpError(400, `${what} must be one line of 1 to ${max} characters`);
  return s;
};

function parsePreview(raw: unknown): Preview | null {
  if (raw === null) return null;
  const { command, url } = (raw ?? {}) as Record<string, unknown>;
  const address = safeUrl(line(url, 2000, "preview.url"));
  if (!address) throw new HttpError(400, "preview.url must be an http(s) URL");
  return { url: address, ...(command === undefined || command === "" ? {} : { command: line(command, 2000, "preview.command") }) };
}

/** The git projects the owner follows from the app, on the gateway's machine and on their computers. */
export class CodeProjects {
  constructor(
    private db: Database,
    private companions: Companions,
    private gatewayName: () => string,
    private run: Run,
    private cli: string,
  ) {}

  // Registry

  private view(r: Row): Project {
    const here = r.target === GATEWAY_TARGET;
    const mac = here ? undefined : this.companions.list().find((c) => c.id === r.target);
    return {
      id: r.id,
      name: r.name,
      path: r.path,
      target: r.target,
      targetName: here ? this.gatewayName() : (mac?.name ?? "?"),
      online: here || !!mac?.online,
      ...(r.preview ? { preview: JSON.parse(r.preview) as Preview } : {}),
    };
  }

  private row(id: string): Row {
    const r = this.db.query("SELECT * FROM code_projects WHERE id = ?").get(id) as Row | null;
    if (!r) throw new HttpError(404, "project not found");
    return r;
  }

  list(): Project[] {
    return (this.db.query("SELECT * FROM code_projects ORDER BY name COLLATE NOCASE, created_at").all() as Row[]).map((r) => this.view(r));
  }

  async add(b: Record<string, unknown>): Promise<Project> {
    const given = line(b.path, 1024, "path").replace(/(.)\/+$/, "$1");
    if (!/^(\/|~(\/|$))/.test(given)) throw new HttpError(400, "path must be absolute, or start with ~/");
    const target = b.target === undefined ? GATEWAY_TARGET : line(b.target, 64, "target");
    if (target !== GATEWAY_TARGET) this.companions.get(target);
    if (this.list().length >= MAX_PROJECTS) throw new HttpError(409, `${MAX_PROJECTS} projects at most`);
    const r = await this.run(target, [...GIT, "worktree", "list", "--porcelain"], { cwd: given });
    if (r.code !== 0) throw new HttpError(400, /not a git repository/.test(r.err) ? `not a git repository: ${given}` : fault(r));
    const main = parseWorktrees(r.out)[0];
    if (!main) throw new HttpError(400, `not a git repository: ${given}`);
    const path = main.path;
    if (this.db.query("SELECT 1 FROM code_projects WHERE path = ? AND target = ?").get(path, target)) throw new HttpError(409, "this project is already there");
    const name = b.name === undefined ? path.split("/").filter(Boolean).pop()!.replace(/\.git$/, "") : line(b.name, 60, "name");
    const id = newId();
    this.db.query("INSERT INTO code_projects (id, name, path, target, created_at) VALUES (?, ?, ?, ?, ?)").run(id, name, path, target, now());
    return this.view(this.row(id));
  }

  update(id: string, b: Record<string, unknown>): Project {
    this.row(id);
    const name = b.name === undefined ? undefined : line(b.name, 60, "name");
    const preview = b.preview === undefined ? undefined : parsePreview(b.preview);
    if (name) this.db.query("UPDATE code_projects SET name = ? WHERE id = ?").run(name, id);
    if (preview !== undefined) this.db.query("UPDATE code_projects SET preview = ? WHERE id = ?").run(preview && JSON.stringify(preview), id);
    return this.view(this.row(id));
  }

  /** Nuo forgets the project; nothing of it is deleted on its machine. */
  remove(id: string) {
    this.row(id);
    this.db.query("UPDATE conversations SET worktree = NULL WHERE json_extract(worktree, '$.projectId') = ?").run(id);
    this.db.query("DELETE FROM code_projects WHERE id = ?").run(id);
  }

  // Git

  private async git(r: Row, cwd: string, args: string[], o: Omit<RunOptions, "cwd"> & { codes?: number[] } = {}): Promise<RunResult> {
    const { codes = [0], ...run } = o;
    const res = await this.run(r.target, [...GIT, ...args], { cwd, ...run });
    if (!codes.includes(res.code) && !res.truncated) throw new HttpError(409, fault(res));
    return res;
  }

  private async entries(r: Row): Promise<WorktreeEntry[]> {
    return parseWorktrees((await this.git(r, r.path, ["worktree", "list", "--porcelain"])).out);
  }

  /** Only a worktree git itself lists for this project: the app never names a folder of its own. */
  private async worktree(r: Row, path: unknown): Promise<WorktreeEntry> {
    const w = (await this.entries(r)).find((e) => e.path === path && !e.bare);
    if (!w) throw new HttpError(404, "worktree not found");
    if (w.missing) throw new HttpError(409, `the folder of this worktree is gone: ${w.path}`);
    return w;
  }

  private async base(r: Row): Promise<string | undefined> {
    return defaultBranch((await this.git(r, r.path, ["for-each-ref", "--format=%(refname) %(symref)", ...DEFAULT_REFS])).out);
  }

  private async mergeBase(r: Row, w: WorktreeEntry, base: string | undefined): Promise<string | undefined> {
    if (!base || !w.head) return undefined;
    const m = await this.git(r, w.path, ["merge-base", base, "HEAD"], { codes: [0, 1, 128] });
    return m.code === 0 ? m.out.trim() : undefined;
  }

  async worktrees(id: string): Promise<{ base?: string; worktrees: Worktree[] }> {
    const r = this.row(id);
    const [entries, base] = await Promise.all([this.entries(r), this.base(r)]);
    const worktrees = await Promise.all(entries.map((w, i) => (w.bare ? undefined : this.state(r, w, i === 0, base))));
    return { ...(base ? { base: shortRef(base) } : {}), worktrees: worktrees.filter((w) => w !== undefined) };
  }

  private async state(r: Row, { bare: _, ...w }: WorktreeEntry, main: boolean, base: string | undefined): Promise<Worktree> {
    const none: Worktree = { ...w, main, ahead: 0, behind: 0, changed: 0, commits: 0 };
    if (w.missing) return none;
    const [status, commits] = await Promise.all([
      this.git(r, w.path, ["status", "--porcelain=v2", "--branch", "--untracked-files=all", "-z"]),
      base && w.head ? this.git(r, w.path, ["rev-list", "--count", `${base}..HEAD`], { codes: [0, 128] }) : undefined,
    ]);
    return { ...none, ...parseStatus(status.out), commits: Number(commits?.out.trim()) || 0 };
  }

  async createWorktree(id: string, b: Record<string, unknown>): Promise<Worktree> {
    const r = this.row(id);
    const branch = line(b.branch, 200, "branch");
    if (branch.startsWith("-") || (await this.git(r, r.path, ["check-ref-format", "--branch", branch], { codes: [0, 1, 128] })).code !== 0) throw new HttpError(400, `"${branch}" is not a valid branch name`);
    const base = await this.base(r);
    const exists = (await this.git(r, r.path, ["rev-parse", "--verify", "--quiet", `refs/heads/${branch}`], { codes: [0, 1] })).code === 0;
    const path = worktreePath(r.path, branch);
    if (exists) await this.git(r, r.path, ["worktree", "add", path, branch], { timeoutSec: CHECKOUT_SEC });
    else {
      // From what the others see now; offline, from what was last fetched.
      if (base?.startsWith("refs/remotes/origin/")) await this.git(r, r.path, ["fetch", "--quiet", "origin", base.slice("refs/remotes/origin/".length)], { timeoutSec: FETCH_SEC }).catch(() => {});
      await this.git(r, r.path, ["worktree", "add", "--no-track", "-b", branch, path, base ?? "HEAD"], { timeoutSec: CHECKOUT_SEC });
    }
    const made = (await this.entries(r)).find((w) => w.branch === branch);
    if (!made) throw new HttpError(500, "the worktree was not created");
    return this.state(r, made, false, base);
  }

  /** The branch stays. Without `force`, git refuses to lose files that are not committed. */
  async removeWorktree(id: string, path: unknown, force: boolean) {
    const r = this.row(id);
    const all = await this.entries(r);
    const at = all.findIndex((w) => w.path === path);
    if (at < 0) throw new HttpError(404, "worktree not found");
    if (at === 0) throw new HttpError(400, "the project's main folder is not removed from here");
    if (all[at]!.missing) await this.git(r, r.path, ["worktree", "prune"]);
    else await this.git(r, r.path, ["worktree", "remove", ...(force ? ["--force"] : []), all[at]!.path], { timeoutSec: CHECKOUT_SEC });
    this.db.query("UPDATE conversations SET worktree = NULL WHERE json_extract(worktree, '$.projectId') = ? AND json_extract(worktree, '$.path') = ?").run(id, all[at]!.path);
  }

  private async from(r: Row, w: WorktreeEntry, scope: Scope): Promise<{ rev: string; base?: string }> {
    const head = w.head ? "HEAD" : EMPTY_TREE;
    if (scope !== "branch") return { rev: head };
    const base = await this.base(r);
    const rev = await this.mergeBase(r, w, base);
    return rev ? { rev, base: shortRef(base!) } : { rev: head };
  }

  async changes(id: string, path: unknown, scope: Scope): Promise<Changes> {
    const r = this.row(id);
    const w = await this.worktree(r, path);
    const { rev, base } = await this.from(r, w, scope);
    const [diff, untracked] = await Promise.all([
      this.git(r, w.path, [...DIFF, "--raw", "--numstat", "-z", rev, "--"]),
      this.git(r, w.path, ["ls-files", "--others", "--exclude-standard", "-z"]),
    ]);
    const files = [...parseChanges(diff.out), ...untracked.out.split("\0").filter(Boolean).map((p): FileChange => ({ path: p, kind: "untracked" }))].sort((a, b) => a.path.localeCompare(b.path));
    const sum = (k: "added" | "removed") => files.reduce((n, f) => n + (f[k] ?? 0), 0);
    return { ...(base ? { base } : {}), files: files.slice(0, MAX_FILES), added: sum("added"), removed: sum("removed"), ...(files.length > MAX_FILES || diff.truncated || untracked.truncated ? { truncated: true } : {}) };
  }

  async diff(id: string, path: unknown, scope: Scope, file: unknown): Promise<{ patch: string; truncated?: boolean }> {
    const r = this.row(id);
    const w = await this.worktree(r, path);
    const f = (await this.changes(id, path, scope)).files.find((c) => c.path === file);
    if (!f) throw new HttpError(404, "this file has no change");
    const { rev } = await this.from(r, w, scope);
    const args = f.kind === "untracked" ? ["--no-index", "--", "/dev/null", f.path] : [rev, "--", ...(f.oldPath ? [f.oldPath] : []), f.path];
    // `--no-index` answers 1 when the files differ, which they always do here.
    const res = await this.git(r, w.path, [...DIFF, ...args], { maxBytes: MAX_PATCH, codes: f.kind === "untracked" ? [0, 1] : [0] });
    return { patch: res.out, ...(res.truncated ? { truncated: true } : {}) };
  }

  // Preview

  /** Whether something answers at the preview's address, seen from the machine that runs it; `wait` while it starts. */
  async previewAnswers(id: string, wait: boolean): Promise<{ answers: boolean }> {
    const r = this.row(id);
    const preview = r.preview ? (JSON.parse(r.preview) as Preview) : undefined;
    if (!preview) throw new HttpError(409, "this project has no preview address");
    const retry = wait ? ["--retry", String(START_SEC), "--retry-connrefused", "--retry-delay", "1", "--retry-max-time", String(START_SEC)] : [];
    // A development certificate is nobody's: it is the address that matters, and it is the user's own.
    const res = await this.run(r.target, ["curl", "--silent", "--insecure", "--output", "/dev/null", "--max-time", "5", ...retry, "--", preview.url], { cwd: r.path, timeoutSec: wait ? START_SEC + 15 : 10 });
    return { answers: res.code === 0 };
  }

  // Pull request

  /** `reason` says why there is nothing to show; a branch without a pull request answers neither field. */
  async pullRequest(id: string, path: unknown): Promise<{ pullRequest?: PullRequest; reason?: "gh_missing" | "gh_login" | "not_github" }> {
    const r = this.row(id);
    const w = await this.worktree(r, path);
    if (!w.branch) return {};
    const res = await this.run(r.target, ["gh", "pr", "view", "--json", PR_FIELDS], { cwd: w.path });
    if (res.code === 0) return { pullRequest: parsePullRequest(res.out) };
    if (res.code === 127 || /command not found|no such file or directory/i.test(res.err)) return { reason: "gh_missing" };
    if (/gh auth login|authentication|HTTP 401/i.test(res.err)) return { reason: "gh_login" };
    if (/none of the git remotes|no git remotes|not a github/i.test(res.err)) return { reason: "not_github" };
    if (/no pull requests found/i.test(res.err)) return {};
    throw new HttpError(502, fault(res));
  }

  // Conversations

  /** From then on the bot works in that worktree; `null` lets it go back to its own folder. */
  async attach(conversationId: string, b: Record<string, unknown>) {
    if (!this.db.query("SELECT 1 FROM conversations WHERE id = ?").get(conversationId)) throw new HttpError(404, "conversation not found");
    let value: string | null = null;
    if (b.projectId !== null && b.projectId !== undefined) {
      const r = this.row(String(b.projectId));
      const w = await this.worktree(r, b.path);
      value = JSON.stringify({ projectId: r.id, path: w.path } satisfies ConversationWorktree);
    }
    this.db.query("UPDATE conversations SET worktree = ? WHERE id = ?").run(value, conversationId);
  }

  /** For the agent only, like the attachments note: what the user typed is kept as it is. */
  note(at: ConversationWorktree | undefined): string {
    if (!at) return "";
    const r = this.db.query("SELECT * FROM code_projects WHERE id = ?").get(at.projectId) as Row | null;
    if (!r) return "";
    const p = this.view(r);
    const where =
      r.target === GATEWAY_TARGET
        ? "It is on this machine, outside your own folder: use absolute paths, or `cd` there first."
        : `It is on the computer "${p.targetName}", not on this machine: every command and every file goes through \`${this.cli} mac-exec --mac '${p.targetName.replaceAll("'", "'\\''")}' --cwd '${at.path.replaceAll("'", "'\\''")}' -- '<shell command>'\`.`;
    return (
      `\n\n[Nuo] This conversation works on the project "${p.name}", in the git worktree ${at.path}. ${where} ` +
      "Read, edit, run and commit there, and leave the project's other worktrees alone: other work is going on in them. " +
      "The user reads the diff of this worktree in the app: do not paste it in your answers."
    );
  }
}

const fault = (r: RunResult) => r.err.trim().split("\n").slice(-4).join("\n").slice(0, 500) || `exit code ${r.code}`;
