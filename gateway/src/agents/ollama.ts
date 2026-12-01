import type { ModelInfo } from "../protocol";
import type { Status } from "./acp";
import type { AgentHost } from "./host";
import { OPENCODE_INSTALL, OpenCodeRuntime } from "./opencode";

const DEFAULT_PORT = 11434;
const TAGS_TIMEOUT_MS = 3_000;
/** The provider id OpenCode knows Ollama by: its models are `ollama/<tag>`. */
const PROVIDER = "ollama";

/** OLLAMA_HOST as the ollama CLI reads it ("0.0.0.0", "host:port", "https://host"), as a base URL. */
export function ollamaBaseUrl(raw?: string): string {
  let v = (raw ?? "").trim().replace(/\/+$/, "");
  if (!v) return `http://127.0.0.1:${DEFAULT_PORT}`;
  if (!/^https?:\/\//.test(v)) v = `http://${v}`;
  let url: URL;
  try {
    url = new URL(v);
  } catch {
    throw new Error(`OLLAMA_HOST is not an address: ${raw}`);
  }
  if (url.hostname === "0.0.0.0" || url.hostname === "[::]") url.hostname = "127.0.0.1";
  if (!url.port && !raw!.includes("://")) url.port = String(DEFAULT_PORT);
  return url.origin;
}

/** The models of `GET /api/tags`, newest first as Ollama lists them; the newest is the default. */
export function parseOllamaTags(body: unknown): ModelInfo[] {
  const models = (body as { models?: { name?: unknown; model?: unknown }[] } | null)?.models ?? [];
  const out: ModelInfo[] = [];
  for (const m of models) {
    const tag = typeof m.name === "string" ? m.name : typeof m.model === "string" ? m.model : "";
    if (!tag) continue;
    out.push({ id: `${PROVIDER}/${tag}`, name: tag, ...(out.length ? {} : { isDefault: true }) });
  }
  return out;
}

/** OpenCode's provider entry for the Ollama server: the V1 shape `ollama launch opencode` passes, which V2 still reads. */
export function ollamaProviderConfig(baseUrl: string, models: ModelInfo[]): Record<string, unknown> {
  return {
    npm: "@ai-sdk/openai-compatible",
    name: "Ollama",
    options: { baseURL: `${baseUrl}/v1` },
    models: Object.fromEntries(models.map((m) => [m.name, { name: m.name }])),
  };
}

type Tags = { ok: true; models: ModelInfo[] } | { ok: false; error: string };

/**
 * Ollama has no agent of its own: its models are run by OpenCode, given only the Ollama provider. No login either,
 * the server just has to be up with a model pulled.
 */
export class OllamaRuntime extends OpenCodeRuntime {
  readonly id = "ollama" as const;
  readonly name = "Ollama";

  constructor(
    host?: AgentHost,
    private readonly fetchTags: (baseUrl: string) => Promise<unknown> = defaultFetchTags,
  ) {
    super(host);
  }

  baseUrl(): string {
    return ollamaBaseUrl(this.host.env("OLLAMA_HOST"));
  }

  private async tags(): Promise<Tags> {
    try {
      return { ok: true, models: parseOllamaTags(await this.fetchTags(this.baseUrl())) };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
  }

  protected async extraConfig(model?: string): Promise<Record<string, unknown>> {
    const tags = await this.tags();
    const models = tags.ok ? tags.models : [];
    const chosen = model && models.some((m) => m.id === model) ? model : models.find((m) => m.isDefault)?.id;
    return {
      provider: { [PROVIDER]: ollamaProviderConfig(this.baseUrl(), models) },
      enabled_providers: [PROVIDER],
      ...(chosen ? { model: chosen, small_model: chosen } : {}),
    };
  }

  async status(): Promise<Status> {
    if (!this.host.which("opencode")) return { available: false, authenticated: false, note: `OpenCode runs Ollama's models: ${OPENCODE_INSTALL}` };
    let base: string;
    try {
      base = this.baseUrl();
    } catch (e) {
      return { available: true, authenticated: false, note: e instanceof Error ? e.message : String(e) };
    }
    const tags = await this.tags();
    if (!tags.ok) return { available: true, authenticated: false, note: `Ollama is not reachable at ${base}: run \`ollama serve\`` };
    if (!tags.models.length) return { available: true, authenticated: false, note: "no model yet: run `ollama pull <model>`" };
    return { available: true, authenticated: true };
  }

  /** Straight from the server: an OpenCode session would list the other providers' models too. */
  async models(): Promise<ModelInfo[]> {
    const tags = await this.tags();
    return tags.ok ? tags.models : [];
  }

  protected async fallbackModels(): Promise<ModelInfo[]> {
    return this.models();
  }
}

async function defaultFetchTags(baseUrl: string): Promise<unknown> {
  const r = await fetch(`${baseUrl}/api/tags`, { signal: AbortSignal.timeout(TAGS_TIMEOUT_MS) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
