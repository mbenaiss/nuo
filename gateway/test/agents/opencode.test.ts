import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LOCAL_HOST, launcherArgs, type AgentHost } from "../../src/agents/host";
import { OllamaRuntime, ollamaBaseUrl, ollamaProviderConfig, parseOllamaTags } from "../../src/agents/ollama";
import { OpenCodeRuntime, mcpPermission, openCodePermission } from "../../src/agents/opencode";
import { allRuntimes, getRuntime } from "../../src/agents/registry";
import type { AgentSession, SessionOptions } from "../../src/agents/types";
import type { PermissionPolicy } from "../../src/protocol";

const FAKE = join(import.meta.dir, "fake-agent.ts");
const BIN = "/home/linuxbrew/.linuxbrew/bin";

const OLLAMA_TAGS = {
  models: [
    { name: "qwen3:8b", model: "qwen3:8b", size: 5_225_388_164 },
    { name: "gpt-oss:20b", model: "gpt-oss:20b", size: 13_780_173_839 },
  ],
};

const dirs: string[] = [];
const sessions: AgentSession[] = [];
afterAll(async () => {
  await Promise.all(sessions.map((s) => s.close()));
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

function host(installed: string[], env: Record<string, string> = {}): AgentHost {
  return { ...LOCAL_HOST, which: (name) => (installed.includes(name) ? `${BIN}/${name}` : null), env: (name) => env[name] };
}

function options(policy: PermissionPolicy, extra: Partial<SessionOptions> = {}): SessionOptions {
  return { workdir: "/home/julie/nuo/bots/homelab", model: "", mcpServers: [], permissionPolicy: policy, ...extra };
}

class InspectedOpenCode extends OpenCodeRuntime {
  spec(opts?: SessionOptions, model?: string) {
    return this.spawnSpec(model, undefined, opts);
  }
}

class InspectedOllama extends OllamaRuntime {
  spec(opts?: SessionOptions, model?: string) {
    return this.spawnSpec(model, undefined, opts);
  }
}

const configOf = (env: Record<string, string> | undefined) => JSON.parse(env?.OPENCODE_CONFIG_CONTENT ?? "null") as Record<string, unknown> | null;

describe("opencode", () => {
  test("only auto lets OpenCode act unasked; ask and readonly leave the reads alone", () => {
    expect(openCodePermission("auto")).toBeUndefined();
    for (const policy of ["ask", "readonly"] as const) {
      const p = openCodePermission(policy)!;
      expect(p["*"]).toBe("ask");
      expect(p.grep).toBe("allow");
      expect(p.read).toEqual({ "*": "allow", "*.env": "ask", "*.env.*": "ask", "*.env.example": "allow" });
      expect(p.bash).toBeUndefined();
    }
  });

  test("readonly still lets the bot's own MCP tools run, which OpenCode names `<server>_<tool>`", () => {
    expect(mcpPermission("nuo")).toBe("nuo_*");
    expect(mcpPermission("mcp.travel")).toBe("mcp_travel_*");
    expect(openCodePermission("readonly", ["nuo", "lightpanda"])).toMatchObject({ "*": "ask", "nuo_*": "allow", "lightpanda_*": "allow" });
    expect(openCodePermission("ask", ["nuo"])!["nuo_*"]).toBeUndefined();
  });

  test("runs `opencode acp` with the session's permissions in its own config only", async () => {
    const rt = new InspectedOpenCode(host(["opencode"]));
    const auto = await rt.spec(options("auto"));
    expect(auto).toEqual({ command: `${BIN}/opencode`, args: ["acp"], env: {} });
    const ask = await rt.spec(options("ask"));
    expect(configOf(ask.env)).toEqual({ permission: openCodePermission("ask")! });
    const nuo = { name: "nuo", command: "/srv/nuo/runtime/bin/bun", args: ["mcp.ts"], env: {} };
    const readonly = configOf((await rt.spec(options("readonly", { mcpServers: [nuo] }))).env)!;
    expect((readonly.permission as Record<string, unknown>)["nuo_*"]).toBe("allow");
    const toolless = configOf((await rt.spec(options("readonly", { mcpServers: [nuo], noTools: true }))).env)!;
    expect((toolless.permission as Record<string, unknown>)["nuo_*"]).toBeUndefined();
  });

  test("not installed, it says how to install it", async () => {
    const rt = new InspectedOpenCode(host([]));
    expect(await rt.status()).toEqual({ available: false, authenticated: false, note: "curl -fsSL https://opencode.ai/install | bash" });
    await expect(rt.spec(options("auto"))).rejects.toThrow("opencode is not installed");
    expect(await new InspectedOpenCode(host(["opencode"])).status()).toEqual({ available: true, authenticated: true });
  });

  test("a session spawns `opencode acp` with its config and switches models over ACP", async () => {
    const spawned: { command: string; args: string[]; env?: Record<string, string> }[] = [];
    const fake: AgentHost = {
      ...host(["opencode"]),
      spawn: (command, args, o) => {
        spawned.push({ command, args, env: o.env });
        return LOCAL_HOST.spawn(process.execPath, [FAKE], o);
      },
    };
    const workdir = mkdtempSync(join(tmpdir(), "nuo-opencode-test-"));
    dirs.push(workdir);
    const session = await new OpenCodeRuntime(fake).start({ workdir, model: "m-small", mcpServers: [], permissionPolicy: "ask" });
    sessions.push(session);
    expect(spawned).toHaveLength(1);
    expect(spawned[0]!.command).toBe(`${BIN}/opencode`);
    expect(spawned[0]!.args).toEqual(["acp"]);
    expect(configOf(spawned[0]!.env)).toEqual({ permission: openCodePermission("ask")! });
    await session.setModel("m-large");
    expect(spawned).toHaveLength(1);
  });
});

describe("ollama", () => {
  test("OLLAMA_HOST is read the way the ollama CLI reads it", () => {
    expect(ollamaBaseUrl(undefined)).toBe("http://127.0.0.1:11434");
    expect(ollamaBaseUrl("0.0.0.0")).toBe("http://127.0.0.1:11434");
    expect(ollamaBaseUrl("gpu-box.lan")).toBe("http://gpu-box.lan:11434");
    expect(ollamaBaseUrl("gpu-box.lan:11500")).toBe("http://gpu-box.lan:11500");
    expect(ollamaBaseUrl("https://ollama.homelab.example/")).toBe("https://ollama.homelab.example");
    expect(() => ollamaBaseUrl("gpu box:abc")).toThrow("OLLAMA_HOST is not an address: gpu box:abc");
  });

  test("the server's models become `ollama/<tag>`, the newest being the default", () => {
    expect(parseOllamaTags(OLLAMA_TAGS)).toEqual([
      { id: "ollama/qwen3:8b", name: "qwen3:8b", isDefault: true },
      { id: "ollama/gpt-oss:20b", name: "gpt-oss:20b" },
    ]);
    expect(parseOllamaTags({ models: [] })).toEqual([]);
    expect(parseOllamaTags(null)).toEqual([]);
  });

  test("its status tells a stopped server from one without models", async () => {
    const down = new OllamaRuntime(host(["opencode"]), async () => {
      throw new Error("connect ECONNREFUSED 127.0.0.1:11434");
    });
    expect(await down.status()).toEqual({ available: true, authenticated: false, note: "Ollama is not reachable at http://127.0.0.1:11434: run `ollama serve`" });
    expect(await down.models()).toEqual([]);

    const empty = new OllamaRuntime(host(["opencode"]), async () => ({ models: [] }));
    expect(await empty.status()).toEqual({ available: true, authenticated: false, note: "no model yet: run `ollama pull <model>`" });

    const ready = new OllamaRuntime(host(["opencode"]), async () => OLLAMA_TAGS);
    expect(await ready.status()).toEqual({ available: true, authenticated: true });
    expect((await ready.models()).map((m) => m.id)).toEqual(["ollama/qwen3:8b", "ollama/gpt-oss:20b"]);

    const misspelt = new OllamaRuntime(host(["opencode"], { OLLAMA_HOST: "gpu box:abc" }), async () => OLLAMA_TAGS);
    expect(await misspelt.status()).toEqual({ available: true, authenticated: false, note: "OLLAMA_HOST is not an address: gpu box:abc" });

    const noOpenCode = new OllamaRuntime(host([]), async () => OLLAMA_TAGS);
    expect((await noOpenCode.status()).available).toBe(false);
  });

  test("OpenCode gets the Ollama provider only, on OLLAMA_HOST, starting on the chosen model", async () => {
    const asked: string[] = [];
    const rt = new InspectedOllama(host(["opencode"], { OLLAMA_HOST: "gpu-box.lan" }), async (url) => {
      asked.push(url);
      return OLLAMA_TAGS;
    });
    const spec = await rt.spec(options("readonly"), "ollama/gpt-oss:20b");
    expect(spec.command).toBe(`${BIN}/opencode`);
    expect(spec.args).toEqual(["acp"]);
    expect(asked).toEqual(["http://gpu-box.lan:11434"]);
    expect(configOf(spec.env)).toEqual({
      provider: {
        ollama: {
          npm: "@ai-sdk/openai-compatible",
          name: "Ollama",
          options: { baseURL: "http://gpu-box.lan:11434/v1" },
          models: { "qwen3:8b": { name: "qwen3:8b" }, "gpt-oss:20b": { name: "gpt-oss:20b" } },
        },
      },
      enabled_providers: ["ollama"],
      model: "ollama/gpt-oss:20b",
      small_model: "ollama/gpt-oss:20b",
      permission: openCodePermission("readonly")!,
    });

    const unknown = configOf((await rt.spec(options("auto"), "ollama/llama3.3:70b")).env)!;
    expect(unknown.model).toBe("ollama/qwen3:8b");
    expect(unknown.permission).toBeUndefined();
  });

  test("the provider entry lists every pulled model", () => {
    const models = parseOllamaTags(OLLAMA_TAGS);
    expect(ollamaProviderConfig("http://127.0.0.1:11434", models).options).toEqual({ baseURL: "http://127.0.0.1:11434/v1" });
  });
});

describe("registry", () => {
  test("OpenCode and Ollama are offered next to the other agents", () => {
    expect(allRuntimes().map((r) => r.id)).toEqual(["claude", "codex", "grok", "gemini", "opencode", "ollama"]);
    expect(getRuntime("opencode").name).toBe("OpenCode");
    expect(getRuntime("ollama").name).toBe("Ollama");
  });

  test("a profile's OpenCode config goes through the launcher", () => {
    const config = JSON.stringify({ permission: { "*": "ask" } });
    expect(launcherArgs("nuo-alice", "/usr/local/lib/nuo/nuo-agent", "/usr/local/bin/opencode", ["acp"], { OPENCODE_CONFIG_CONTENT: config })).toEqual([
      "-n",
      "-u",
      "nuo-alice",
      "/usr/local/lib/nuo/nuo-agent",
      `OPENCODE_CONFIG_CONTENT=${config}`,
      "--",
      "/usr/local/bin/opencode",
      "acp",
    ]);
  });
});
