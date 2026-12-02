import type { ModelInfo } from "../protocol";
import { runQuick, type DiscoveredModels, type SpawnSpec, type Status } from "./acp";
import type { AgentHost } from "./host";
import { OPENCODE_INSTALL, OpenCodeRuntime } from "./opencode";
import type { SessionOptions } from "./types";

export const ORI_INSTALL = "curl -fsSL https://openrouter.ai/labs/ori/install.sh | bash";

/** The provider id OpenCode knows OpenRouter by: its models are `openrouter/<vendor>/<model>`. */
const PROVIDER = "openrouter";
/** Ori's own default, OpenRouter's router: left to itself, OpenCode starts on an arbitrary model of the catalog. */
const DEFAULT_MODEL = `${PROVIDER}/openrouter/auto`;
const AUTH_TIMEOUT_MS = 15_000;
const AUTH_OK_TTL_MS = 10 * 60_000;
const AUTH_FAIL_TTL_MS = 30_000;

/** `ori auth --json`: whether a login or an OPENROUTER_API_KEY resolves. */
export function parseOriAuth(out: string): boolean {
  try {
    return (JSON.parse(out) as { data?: { authenticated?: unknown } } | null)?.data?.authenticated === true;
  } catch {
    return false;
  }
}

/**
 * OpenRouter's models run by OpenCode, which Ori starts with its OpenRouter login. Not Ori's own agent (`ori code`):
 * it never asks before acting and its headless mode prints only the final text, so `ask` and `readonly` could not apply.
 */
export class OpenRouterRuntime extends OpenCodeRuntime {
  readonly id = "openrouter" as const;
  readonly name = "OpenRouter";
  private auth: { at: number; ttl: number; p: Promise<boolean> } | null = null;

  constructor(
    host?: AgentHost,
    private readonly readAuth: (bin: string, host: AgentHost) => Promise<string> = async (bin, h) => (await runQuick(bin, ["auth", "--json"], AUTH_TIMEOUT_MS, h)).stdout,
  ) {
    super(host);
  }

  /** Session titles go to the bot's own model too: OpenCode would otherwise bill them to a small model of its choosing. */
  protected async extraConfig(model?: string): Promise<Record<string, unknown>> {
    return { enabled_providers: [PROVIDER], model: DEFAULT_MODEL, small_model: model || DEFAULT_MODEL };
  }

  /** Ori lays its endpoint and credential over the OPENCODE_CONFIG_CONTENT it is given, keeping the permissions. */
  protected async spawnSpec(model?: string, effort?: string, opts?: SessionOptions): Promise<SpawnSpec> {
    const ori = this.host.which("ori");
    if (!ori) throw new Error(`ori is not installed (${ORI_INSTALL})`);
    const spec = await super.spawnSpec(model, effort, opts);
    return { ...spec, command: ori, args: ["opencode", ...spec.args] };
  }

  private authenticated(bin: string): Promise<boolean> {
    if (this.auth && Date.now() - this.auth.at < this.auth.ttl) return this.auth.p;
    const p = this.readAuth(bin, this.host).then((out) => {
      const ok = parseOriAuth(out);
      if (!ok && this.auth?.p === p) this.auth.ttl = AUTH_FAIL_TTL_MS;
      return ok;
    });
    this.auth = { at: Date.now(), ttl: AUTH_OK_TTL_MS, p };
    return p;
  }

  async status(): Promise<Status> {
    const ori = this.host.which("ori");
    if (!ori) return { available: false, authenticated: false, note: ORI_INSTALL };
    if (!this.host.which("opencode")) return { available: false, authenticated: false, note: `OpenCode runs OpenRouter's models: ${OPENCODE_INSTALL}` };
    if (await this.authenticated(ori)) return { available: true, authenticated: true };
    return { available: true, authenticated: false, note: "run `ori login`, or set OPENROUTER_API_KEY" };
  }

  /** OpenCode names each model after its provider ("OpenRouter / Aion 3.5"), which here is always the same. */
  modelsFrom(d: DiscoveredModels): ModelInfo[] {
    return super.modelsFrom(d).map((m) => ({ ...m, name: m.name.replace(/^OpenRouter \/ /, "") }));
  }
}
