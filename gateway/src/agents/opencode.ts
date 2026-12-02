import type { ModelInfo, PermissionPolicy } from "../protocol";
import { AcpRuntime, type SpawnSpec, type Status } from "./acp";
import type { SessionOptions } from "./types";

export const OPENCODE_INSTALL = "curl -fsSL https://opencode.ai/install | bash";

/**
 * Tools that only read, left to run unasked under `ask` and `readonly`: asked about, every turn would be a string of
 * questions. `.env` files stay asked about, as in OpenCode's own defaults.
 */
const READ_ONLY_PERMISSIONS: Record<string, unknown> = {
  read: { "*": "allow", "*.env": "ask", "*.env.*": "ask", "*.env.example": "allow" },
  glob: "allow",
  grep: "allow",
  list: "allow",
  lsp: "allow",
  todoread: "allow",
  todowrite: "allow",
  question: "allow",
  skill: "allow",
};

/**
 * OpenCode 2 tools that change something without ever asking, so `ask` has no effect on them; only a deny does, by
 * taking them out of what `execute` can call. `session.rename` never asks either but only changes a title.
 */
const UNASKED_WRITES = [
  "opencode_worktree_create",
  "opencode_session_move",
  "opencode_session_interrupt",
  "opencode_artifact_create",
  "opencode_artifact_update",
  "opencode_artifact_delete",
  "automation_create",
  "automation_pause",
  "automation_resume",
  "automation_delete",
  "console_watch_watch",
  "console_watch_unwatch",
  "machine_unforward",
];

/** OpenCode's permission name for every tool of an MCP server: `<server>_<tool>`, other characters as `_`. */
export function mcpPermission(server: string): string {
  return `${server.replace(/[^A-Za-z0-9_-]/g, "_")}_*`;
}

/**
 * OpenCode allows almost everything by default, so without this the gateway would never be asked and `ask` and
 * `readonly` could not apply. Under `readonly` the bot's own MCP tools still run, as with the
 * other agents: the gateway cannot tell them apart in a request, OpenCode not naming them `mcp__server__tool`.
 * The V1 `permission` shape, which V2 still reads. The last matching rule wins: the denies stay at the end, where an
 * MCP server named `opencode` or `automation` cannot lift them.
 */
export function openCodePermission(policy: PermissionPolicy, mcpServers: string[] = []): Record<string, unknown> | undefined {
  if (policy === "auto") return undefined;
  const own = policy === "readonly" ? Object.fromEntries(mcpServers.map((s) => [mcpPermission(s), "allow"])) : {};
  const denied = Object.fromEntries(UNASKED_WRITES.map((tool) => [tool, "deny"]));
  return { "*": "ask", ...READ_ONLY_PERMISSIONS, ...own, ...denied };
}

/** OPENCODE_CONFIG_CONTENT, laid over the user's own config for this process only; nothing is written to disk. */
export function openCodeEnv(config: Record<string, unknown>): Record<string, string> {
  return Object.keys(config).length ? { OPENCODE_CONFIG_CONTENT: JSON.stringify(config) } : {};
}

export class OpenCodeRuntime extends AcpRuntime {
  readonly id: "opencode" | "ollama" | "openrouter" = "opencode";
  readonly name: string = "OpenCode";

  /** Settings this runtime adds to the process's config, besides the permissions. */
  protected async extraConfig(_model?: string): Promise<Record<string, unknown>> {
    return {};
  }

  protected async spawnSpec(model?: string, _effort?: string, opts?: SessionOptions): Promise<SpawnSpec> {
    const bin = this.host.which("opencode");
    if (!bin) throw new Error(`opencode is not installed (${OPENCODE_INSTALL})`);
    const servers = opts?.noTools ? [] : (opts?.mcpServers ?? []).map((s) => s.name);
    const permission = openCodePermission(opts?.permissionPolicy ?? "readonly", servers);
    const config = { ...(await this.extraConfig(model)), ...(permission ? { permission } : {}) };
    return { command: bin, args: ["acp"], env: openCodeEnv(config) };
  }

  async status(): Promise<Status> {
    if (!this.host.which("opencode")) return { available: false, authenticated: false, note: OPENCODE_INSTALL };
    // Its models are those of the providers it is connected to, which only a session lists.
    return { available: true, authenticated: true };
  }

  /** `opencode models` would start OpenCode's shared background service: only a session is asked. */
  protected async fallbackModels(): Promise<ModelInfo[]> {
    return [];
  }
}
