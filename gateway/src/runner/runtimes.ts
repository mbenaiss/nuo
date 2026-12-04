import type { AgentRuntime } from "../agents/types";
import type { AgentInfo } from "../protocol";

export interface Runtimes {
  get(id: string): AgentRuntime | undefined;
  all(): AgentRuntime[];
}

export function runtimesFrom(list: AgentRuntime[]): Runtimes {
  return { get: (id) => list.find((r) => r.id === id), all: () => list };
}

const INFO_TTL_MS = 60_000;
const DESCRIBE_TIMEOUT_MS = 5_000;

/** Agent status probes spawn CLIs, so results are cached briefly. */
export class AgentDirectory {
  private cache?: { at: number; info: Promise<AgentInfo[]> };
  private last?: AgentInfo[];

  constructor(
    readonly runtimes: Runtimes,
    private readonly describeTimeoutMs = DESCRIBE_TIMEOUT_MS,
    private readonly infoTtlMs = INFO_TTL_MS,
  ) {}

  info(): Promise<AgentInfo[]> {
    if (!this.cache || Date.now() - this.cache.at > this.infoTtlMs) {
      const info = Promise.all(this.runtimes.all().map((rt) => describe(rt, this.describeTimeoutMs)));
      this.cache = { at: Date.now(), info };
      info.then(
        (list) => (this.last = list),
        () => (this.cache = undefined),
      );
    }
    return this.cache.info;
  }

  /** The previous list when the probes take longer than `ms`: the apps take a slow answer for a gateway out of reach. */
  async infoWithin(ms: number): Promise<AgentInfo[]> {
    const info = this.info();
    const last = this.last;
    if (!last) return info;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<AgentInfo[]>((resolve) => (timer = setTimeout(() => resolve(last), ms)));
    return Promise.race([info, late]).finally(() => clearTimeout(timer));
  }

  async defaultModel(id: string): Promise<string> {
    const rt = this.runtimes.get(id);
    if (!rt) return "";
    const models = await rt.models().catch(() => []);
    return (models.find((m) => m.isDefault) ?? models[0])?.id ?? "";
  }
}

/** One hung CLI must not hold back the others: past the timeout the agent is listed as not responding. */
async function describe(rt: AgentRuntime, timeoutMs: number): Promise<AgentInfo> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => (timer = setTimeout(() => resolve(null), timeoutMs)));
  const probe = Promise.all([
    rt.status().catch((e) => ({ available: false, authenticated: false, note: String(e?.message ?? e) })),
    rt.models().catch(() => []),
  ]);
  const done = await Promise.race([probe, timeout]).finally(() => clearTimeout(timer));
  if (!done) return { id: rt.id, name: rt.name, available: false, authenticated: false, note: "not responding", models: [] };
  const [status, models] = done;
  return { id: rt.id, name: rt.name, ...status, models };
}
