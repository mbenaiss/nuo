import type { ModelInfo } from "../protocol";
import type { Status } from "./acp";
import type { AgentHost } from "./host";
import { OPENCODE_INSTALL, OpenCodeRuntime } from "./opencode";

const DEFAULT_PORT = 11434;
const TAGS_TIMEOUT_MS = 3_000;
const LOAD_TIMEOUT_MS = 120_000;
const PS_TIMEOUT_MS = 5_000;
const MAX_OUTPUT_TOKENS = 8_192;
/** The provider id OpenCode knows Ollama by: its models are `ollama/<tag>`. */
const PROVIDER = "ollama";

/** The Ollama server's HTTP API, as this runtime uses it. */
export interface OllamaApi {
  /** `GET /api/tags`: the pulled models. */
  tags(baseUrl: string): Promise<unknown>;
  /** Loads the model, then `GET /api/ps`: the running models with the context each was given. */
  load(baseUrl: string, tag: string): Promise<unknown>;
}

export interface OllamaLimit {
  context: number;
  input: number;
  output: number;
}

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

/**
 * The context a running model was given (`GET /api/ps`), which the server's memory or OLLAMA_CONTEXT_LENGTH may hold
 * well below the model's own maximum, the one OpenCode would otherwise assume.
 */
export function loadedContextLength(ps: unknown, tag: string): number | undefined {
  const running = (ps as { models?: { name?: unknown; model?: unknown; context_length?: unknown }[] } | null)?.models ?? [];
  const m = running.find((r) => r.name === tag || r.model === tag);
  return typeof m?.context_length === "number" && m.context_length > 0 ? m.context_length : undefined;
}

/** The limits `ollama launch opencode` sets: the whole context as input, a quarter of it for output, at most 8k. */
export function ollamaLimit(context: number): OllamaLimit {
  return { context, input: context, output: Math.min(MAX_OUTPUT_TOKENS, Math.floor(context / 4)) };
}

/** OpenCode's provider entry for the Ollama server: the V1 shape `ollama launch opencode` passes, which V2 still reads. */
export function ollamaProviderConfig(baseUrl: string, models: ModelInfo[], limits: Record<string, OllamaLimit> = {}): Record<string, unknown> {
  return {
    npm: "@ai-sdk/openai-compatible",
    name: "Ollama",
    options: { baseURL: `${baseUrl}/v1` },
    models: Object.fromEntries(models.map((m) => [m.name, { name: m.name, ...(limits[m.name] ? { limit: limits[m.name] } : {}) }])),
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
    private readonly api: OllamaApi = DEFAULT_API,
  ) {
    super(host);
  }

  baseUrl(): string {
    return ollamaBaseUrl(this.host.env("OLLAMA_HOST"));
  }

  private async tags(): Promise<Tags> {
    try {
      return { ok: true, models: parseOllamaTags(await this.api.tags(this.baseUrl())) };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
  }

  /** Unknown when the model cannot be loaded: OpenCode then keeps its own idea of the context, and its request fails visibly. */
  private async loadedContext(baseUrl: string, tag: string): Promise<number | undefined> {
    try {
      return loadedContextLength(await this.api.load(baseUrl, tag), tag);
    } catch {
      return undefined;
    }
  }

  /**
   * Only the starting model gets the context the server gave it, as with `ollama launch opencode`: loading every model
   * would take their memory, and one switched to later keeps the maximum OpenCode assumes.
   */
  protected async extraConfig(model?: string): Promise<Record<string, unknown>> {
    const tags = await this.tags();
    const models = tags.ok ? tags.models : [];
    const chosen = models.find((m) => m.id === model) ?? models.find((m) => m.isDefault);
    const base = this.baseUrl();
    const context = chosen ? await this.loadedContext(base, chosen.name) : undefined;
    return {
      provider: { [PROVIDER]: ollamaProviderConfig(base, models, chosen && context ? { [chosen.name]: ollamaLimit(context) } : {}) },
      enabled_providers: [PROVIDER],
      ...(chosen ? { model: chosen.id, small_model: chosen.id } : {}),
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

async function getJson(url: string, timeoutMs: number, init: RequestInit = {}): Promise<unknown> {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

const DEFAULT_API: OllamaApi = {
  tags: (baseUrl) => getJson(`${baseUrl}/api/tags`, TAGS_TIMEOUT_MS),
  async load(baseUrl, tag) {
    // A prompt-less generate only loads the model, with the context the server gives it for the /v1 calls that follow.
    await getJson(`${baseUrl}/api/generate`, LOAD_TIMEOUT_MS, { method: "POST", body: JSON.stringify({ model: tag }) });
    return getJson(`${baseUrl}/api/ps`, PS_TIMEOUT_MS);
  },
};
