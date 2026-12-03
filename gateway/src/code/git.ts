/** Reading git's machine formats. Nothing here runs a command. */

/** The repository's own settings cannot change what is parsed, nor start a program to show a diff. */
export const GIT = ["git", "--literal-pathspecs", "-c", "core.quotepath=false", "-c", "core.fsmonitor=false", "-c", "diff.noprefix=false", "-c", "diff.mnemonicPrefix=false", "-c", "diff.srcPrefix=a/", "-c", "diff.dstPrefix=b/"];
export const DIFF = ["diff", "--no-color", "--no-ext-diff", "--no-textconv", "--find-renames"];
/** What a repository without a first commit is compared to. */
export const EMPTY_TREE = "4b825dc642cb6eb9a060e54bf8d69288fbee4904";

export interface WorktreeEntry {
  path: string;
  head?: string;
  branch?: string;
  bare: boolean;
  locked: boolean;
  /** Its folder is gone. */
  missing: boolean;
}

/** `git worktree list --porcelain`: the main one first. */
export function parseWorktrees(out: string): WorktreeEntry[] {
  return out
    .split("\n\n")
    .filter((b) => b.startsWith("worktree "))
    .map((block) => {
      const w: WorktreeEntry = { path: "", bare: false, locked: false, missing: false };
      for (const line of block.split("\n")) {
        const at = line.indexOf(" ");
        const key = at < 0 ? line : line.slice(0, at);
        const value = at < 0 ? "" : line.slice(at + 1);
        if (key === "worktree") w.path = value;
        else if (key === "HEAD") w.head = /^0+$/.test(value) ? undefined : value;
        else if (key === "branch") w.branch = value.replace(/^refs\/heads\//, "");
        else if (key === "bare") w.bare = true;
        else if (key === "locked") w.locked = true;
        else if (key === "prunable") w.missing = true;
      }
      return w;
    });
}

export interface Status {
  upstream?: string;
  ahead: number;
  behind: number;
  /** Files that differ from the last commit, new ones included. */
  changed: number;
}

/** `git status --porcelain=v2 --branch -z`. */
export function parseStatus(out: string): Status {
  const s: Status = { ahead: 0, behind: 0, changed: 0 };
  const records = out.split("\0");
  for (let i = 0; i < records.length; i++) {
    const r = records[i]!;
    if (r.startsWith("# branch.upstream ")) s.upstream = r.slice("# branch.upstream ".length);
    else if (r.startsWith("# branch.ab ")) {
      const m = /\+(\d+) -(\d+)/.exec(r);
      if (m) Object.assign(s, { ahead: Number(m[1]), behind: Number(m[2]) });
    } else if (/^[12u?] /.test(r)) {
      s.changed++;
      // A rename is followed by the name the file had.
      if (r.startsWith("2 ")) i++;
    }
  }
  return s;
}

export type ChangeKind = "added" | "modified" | "deleted" | "renamed" | "untracked";

export interface FileChange {
  path: string;
  oldPath?: string;
  kind: ChangeKind;
  /** Unknown for a binary file and for one git does not follow yet. */
  added?: number;
  removed?: number;
  binary?: boolean;
}

const KINDS: Record<string, ChangeKind> = { A: "added", C: "added", D: "deleted", R: "renamed" };

/** `git diff --raw --numstat -z`: every file once with its kind, then once with its counts. */
export function parseChanges(out: string): FileChange[] {
  const files = new Map<string, FileChange>();
  const fields = out.split("\0");
  for (let i = 0; i < fields.length; i++) {
    const f = fields[i]!;
    if (f.startsWith(":")) {
      const letter = f.split(" ").at(-1)![0]!;
      const first = fields[++i]!;
      const moved = letter === "R" || letter === "C";
      const path = moved ? fields[++i]! : first;
      files.set(path, { path, ...(letter === "R" ? { oldPath: first } : {}), kind: KINDS[letter] ?? "modified" });
      continue;
    }
    const m = /^(\d+|-)\t(\d+|-)\t([\s\S]*)$/.exec(f);
    if (!m) continue;
    let path = m[3]!;
    if (!path) {
      i += 2;
      path = fields[i]!;
    }
    const file = files.get(path);
    if (!file) continue;
    if (m[1] === "-") file.binary = true;
    else Object.assign(file, { added: Number(m[1]), removed: Number(m[2]) });
  }
  return [...files.values()];
}

/** The branch the others start from, out of `git for-each-ref` on the usual names. */
export function defaultBranch(out: string): string | undefined {
  const refs = new Map(out.split("\n").filter(Boolean).map((l) => [l.split(" ")[0]!, l.split(" ")[1] ?? ""] as const));
  const head = refs.get("refs/remotes/origin/HEAD");
  if (head) return head;
  return DEFAULT_REFS.find((r) => r !== "refs/remotes/origin/HEAD" && refs.has(r));
}

export const DEFAULT_REFS = ["refs/remotes/origin/HEAD", "refs/remotes/origin/main", "refs/remotes/origin/master", "refs/heads/main", "refs/heads/master"];

export const shortRef = (ref: string) => ref.replace(/^refs\/(heads|remotes)\//, "");

/** A new worktree goes next to the project, not inside it: its files would show as new in the main one. */
export function worktreePath(project: string, branch: string): string {
  const slug = branch.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^[-.]+|[-.]+$/g, "") || "worktree";
  return `${project.replace(/\/+$/, "")}.worktrees/${slug}`;
}
