import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LOCAL_HOST, type AgentHost } from "../../src/agents/host";
import { openCodePermission } from "../../src/agents/opencode";
import { OpenRouterRuntime, parseOriAuth } from "../../src/agents/openrouter";
import type { AgentSession, SessionOptions } from "../../src/agents/types";
import type { PermissionPolicy } from "../../src/protocol";

const FAKE = join(import.meta.dir, "fake-agent.ts");
const BIN = "/home/linuxbrew/.linuxbrew/bin";

const SIGNED_IN = JSON.stringify({ ok: true, command: "auth", data: { authenticated: true, source: { kind: "global", storage: "encrypted" } } });
const SIGNED_OUT = JSON.stringify({ ok: false, command: "auth", data: { authenticated: false, source: null } });

const dirs: string[] = [];
const sessions: AgentSession[] = [];
afterAll(async () => {
  await Promise.all(sessions.map((s) => s.close()));
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

function host(installed: string[]): AgentHost {
  return { ...LOCAL_HOST, which: (name) => (installed.includes(name) ? `${BIN}/${name}` : null), env: () => undefined };
}

function options(policy: PermissionPolicy, extra: Partial<SessionOptions> = {}): SessionOptions {
  return { workdir: "/home/julie/nuo/bots/homelab", model: "", mcpServers: [], permissionPolicy: policy, ...extra };
}

class InspectedOpenRouter extends OpenRouterRuntime {
  spec(opts?: SessionOptions, model?: string) {
    return this.spawnSpec(model, undefined, opts);
  }
}

const configOf = (env: Record<string, string> | undefined) => JSON.parse(env?.OPENCODE_CONFIG_CONTENT ?? "null") as Record<string, unknown> | null;

describe("openrouter", () => {
  test("Ori starts OpenCode with the OpenRouter provider only and the session's permissions", async () => {
    const rt = new InspectedOpenRouter(host(["ori", "opencode"]));
    const ask = await rt.spec(options("ask"), "openrouter/z-ai/glm-5.4");
    expect(ask.command).toBe(`${BIN}/ori`);
    expect(ask.args).toEqual(["opencode", "acp"]);
    expect(configOf(ask.env)).toEqual({
      enabled_providers: ["openrouter"],
      model: "openrouter/openrouter/auto",
      small_model: "openrouter/z-ai/glm-5.4",
      permission: openCodePermission("ask")!,
    });
    expect(configOf((await rt.spec(options("ask"), "")).env)!.small_model).toBe("openrouter/openrouter/auto");

    const nuo = { name: "nuo", command: "/srv/nuo/runtime/bin/bun", args: ["mcp.ts"], env: {} };
    const readonly = configOf((await rt.spec(options("readonly", { mcpServers: [nuo] }))).env)!;
    expect(readonly.permission).toEqual(openCodePermission("readonly", ["nuo"])!);
    expect(configOf((await rt.spec(options("auto"))).env)!.permission).toBeUndefined();
  });

  test("it needs both Ori and OpenCode, and says which one is missing", async () => {
    const noOri = new InspectedOpenRouter(host(["opencode"]));
    expect(await noOri.status()).toEqual({ available: false, authenticated: false, note: "curl -fsSL https://openrouter.ai/labs/ori/install.sh | bash" });
    await expect(noOri.spec(options("ask"))).rejects.toThrow("ori is not installed");

    const noOpenCode = new InspectedOpenRouter(host(["ori"]));
    expect(await noOpenCode.status()).toEqual({ available: false, authenticated: false, note: "OpenCode runs OpenRouter's models: curl -fsSL https://opencode.ai/install | bash" });
    await expect(noOpenCode.spec(options("ask"))).rejects.toThrow("opencode is not installed");
  });

  test("its status is Ori's own login check, asked once while it holds", async () => {
    const asked: string[] = [];
    const ready = new OpenRouterRuntime(host(["ori", "opencode"]), async (bin) => {
      asked.push(bin);
      return SIGNED_IN;
    });
    expect(await ready.status()).toEqual({ available: true, authenticated: true });
    expect(await ready.status()).toEqual({ available: true, authenticated: true });
    expect(asked).toEqual([`${BIN}/ori`]);

    const signedOut = new OpenRouterRuntime(host(["ori", "opencode"]), async () => SIGNED_OUT);
    expect(await signedOut.status()).toEqual({ available: true, authenticated: false, note: "run `ori login`, or set OPENROUTER_API_KEY" });
    expect(await signedOut.models()).toEqual([]);
  });

  test("an answer of `ori auth` that is not its JSON envelope is not a login", () => {
    expect(parseOriAuth(SIGNED_IN)).toBe(true);
    expect(parseOriAuth(SIGNED_OUT)).toBe(false);
    expect(parseOriAuth("")).toBe(false);
    expect(parseOriAuth("null")).toBe(false);
    expect(parseOriAuth("✗ Unknown command")).toBe(false);
  });

  test("the models drop the provider OpenCode puts before each name", () => {
    const models = new OpenRouterRuntime(host([])).modelsFrom({
      configOptions: [
        {
          id: "model",
          name: "Model",
          category: "model",
          type: "select",
          currentValue: "openrouter/openrouter/auto",
          options: [
            { value: "openrouter/z-ai/glm-5.4", name: "OpenRouter / GLM-5.4" },
            { value: "openrouter/openrouter/auto", name: "OpenRouter / Auto Router" },
          ],
        },
      ],
    });
    expect(models).toEqual([
      { id: "openrouter/z-ai/glm-5.4", name: "GLM-5.4" },
      { id: "openrouter/openrouter/auto", name: "Auto Router", isDefault: true },
    ]);
  });

  test("a session runs through Ori and switches models over ACP without restarting", async () => {
    const spawned: { command: string; args: string[] }[] = [];
    const fake: AgentHost = {
      ...host(["ori", "opencode"]),
      spawn: (command, args, o) => {
        spawned.push({ command, args });
        return LOCAL_HOST.spawn(process.execPath, [FAKE], o);
      },
    };
    const workdir = mkdtempSync(join(tmpdir(), "nuo-openrouter-test-"));
    dirs.push(workdir);
    const session = await new OpenRouterRuntime(fake).start(options("ask", { workdir, model: "m-small" }));
    sessions.push(session);
    await session.setModel("m-large");
    expect(spawned).toEqual([{ command: `${BIN}/ori`, args: ["opencode", "acp"] }]);
  });
});
