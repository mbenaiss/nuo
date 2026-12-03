export const PR_FIELDS = "number,title,url,state,isDraft,baseRefName,headRefName,reviewDecision,mergeable,additions,deletions,statusCheckRollup";

export type CheckState = "pending" | "passed" | "failed" | "skipped";

export interface PullRequestCheck {
  name: string;
  state: CheckState;
  url?: string;
}

export interface PullRequest {
  number: number;
  title: string;
  url: string;
  state: "open" | "draft" | "merged" | "closed";
  base: string;
  head: string;
  review?: "approved" | "changes_requested" | "required";
  conflicts: boolean;
  added: number;
  removed: number;
  checks: PullRequestCheck[];
}

type Json = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : "");
const web = (v: unknown) => (/^https?:\/\//.test(str(v)) ? str(v) : undefined);

const PASSED = new Set(["SUCCESS"]);
const SKIPPED = new Set(["SKIPPED", "NEUTRAL", "STALE"]);
const WAITING = new Set(["", "PENDING", "EXPECTED"]);

/** A check run has a status then a conclusion; an older commit status only a state. */
function check(c: Json): PullRequestCheck & { at: string } {
  const run = c.__typename !== "StatusContext" && c.state === undefined;
  const result = (run ? (str(c.status) === "COMPLETED" ? str(c.conclusion) : "") : str(c.state)).toUpperCase();
  const state: CheckState = WAITING.has(result) ? "pending" : PASSED.has(result) ? "passed" : SKIPPED.has(result) ? "skipped" : "failed";
  const job = str(c.name) || str(c.context) || "check";
  const name = str(c.workflowName) ? `${str(c.workflowName)} / ${job}` : job;
  const url = web(c.detailsUrl) ?? web(c.targetUrl);
  return { name, state, ...(url ? { url } : {}), at: str(c.startedAt) };
}

/** `gh pr view --json …`. A check that ran again counts once, with its last result. */
export function parsePullRequest(raw: string): PullRequest {
  const p = JSON.parse(raw) as Json;
  const checks = new Map<string, PullRequestCheck & { at: string }>();
  for (const c of Array.isArray(p.statusCheckRollup) ? (p.statusCheckRollup as Json[]) : []) {
    const k = check(c);
    const known = checks.get(k.name);
    if (!known || k.at >= known.at) checks.set(k.name, k);
  }
  const state = str(p.state).toLowerCase();
  const review = { APPROVED: "approved", CHANGES_REQUESTED: "changes_requested", REVIEW_REQUIRED: "required" }[str(p.reviewDecision)] as PullRequest["review"];
  return {
    number: Number(p.number),
    title: str(p.title),
    url: web(p.url) ?? "",
    state: state === "merged" || state === "closed" ? state : p.isDraft ? "draft" : "open",
    base: str(p.baseRefName),
    head: str(p.headRefName),
    ...(review ? { review } : {}),
    conflicts: p.mergeable === "CONFLICTING",
    added: Number(p.additions) || 0,
    removed: Number(p.deletions) || 0,
    checks: [...checks.values()].map(({ at: _, ...c }) => c),
  };
}
