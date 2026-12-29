import { accessSync, constants, copyFileSync, chmodSync, existsSync, lstatSync, mkdirSync, readdirSync, readlinkSync, realpathSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { findBinary, PROFILE_RUNTIME_DIR } from "../agents/host";
import { NUO_MCP_SERVER } from "../runner/runner";
import { PAGE_ASSETS, pageScript } from "../parts/page/page";
import { REMOTE_BRIDGE } from "../remote-mcp/service";
import { AGENT_GATEWAY_ENV } from "../browser/profile";

const BROWSER_SCRIPT = fileURLToPath(new URL("../../scripts/nuo-chrome.sh", import.meta.url));
const PART_CLI = fileURLToPath(new URL("../parts/cli.ts", import.meta.url));
const STYLE_CLI = fileURLToPath(new URL("../style/cli.ts", import.meta.url));
const BROWSER_CLI = fileURLToPath(new URL("../browser/agent-cli.ts", import.meta.url));

export interface ProfileRuntime {
  /** The built-in `nuo` MCP server as a profile's user starts it. */
  nuoMcp: { command: string; args: string[] };
  /** The bridge to the services the user signs in to (src/remote-mcp). */
  httpMcp: { command: string; args: string[] };
  /** A copy of the gateway user's lightpanda, for the profile's bots to browse. */
  lightpanda?: string;
}

function copyIfChanged(src: string, dst: string) {
  const s = statSync(src);
  if (existsSync(dst) && statSync(dst).size === s.size && statSync(dst).mtimeMs >= s.mtimeMs) return;
  const tmp = `${dst}.tmp-${process.pid}`;
  copyFileSync(src, tmp);
  chmodSync(tmp, 0o755);
  renameSync(tmp, dst);
}

function link(target: string, path: string) {
  try {
    if (lstatSync(path).isSymbolicLink() && readlinkSync(path) === target) return;
    rmSync(path, { force: true });
  } catch {
    // missing
  }
  symlinkSync(target, path);
}

/**
 * Profile users cannot reach anything in the gateway user's home (bun, the gateway code): the gateway keeps a
 * copy of bun, bundles of the `nuo` MCP server and of the MCP bridge, a link to the Claude CLI bundled with claude-agent-acp, copies of agy and lightpanda, the browser script, `nuo-browser`, the stylist `nuo-style` and the 3D workshop `nuo-part` in
 * /srv/nuo/runtime (created by scripts/profile-os-setup.sh, owned by the gateway user, world-readable).
 * Returns undefined when that folder is not set up.
 */
export async function prepareProfileRuntime(dir = PROFILE_RUNTIME_DIR): Promise<ProfileRuntime | undefined> {
  try {
    accessSync(dir, constants.W_OK);
  } catch {
    return undefined;
  }
  const bin = join(dir, "bin");
  mkdirSync(bin, { recursive: true, mode: 0o755 });
  copyIfChanged(process.execPath, join(bin, "bun"));
  const out = await Bun.build({ entrypoints: [NUO_MCP_SERVER], target: "bun", outdir: dir, naming: "nuo-mcp.js" });
  if (!out.success) throw new Error(`cannot bundle the nuo MCP server: ${out.logs.map(String).join("; ")}`);
  chmodSync(join(dir, "nuo-mcp.js"), 0o644);
  const bridge = await Bun.build({ entrypoints: [REMOTE_BRIDGE], target: "bun", outdir: dir, naming: "nuo-mcp-http.js" });
  if (!bridge.success) throw new Error(`cannot bundle the MCP bridge: ${bridge.logs.map(String).join("; ")}`);
  chmodSync(join(dir, "nuo-mcp-http.js"), 0o644);
  copyIfChanged(BROWSER_SCRIPT, join(bin, "nuo-chrome"));
  const cli = await Bun.build({ entrypoints: [BROWSER_CLI], target: "bun", outdir: dir, naming: "nuo-browser.js" });
  if (!cli.success) throw new Error(`cannot bundle nuo-browser: ${cli.logs.map(String).join("; ")}`);
  chmodSync(join(dir, "nuo-browser.js"), 0o644);
  // HOME is <tree>/home (scripts/profile-os-setup.sh); the gateway writes the profile's local token next to it.
  const wrapper = join(bin, "nuo-browser");
  writeFileSync(wrapper, `#!/bin/sh\nexport NUO_ENV_FILE="$(dirname "$HOME")/${AGENT_GATEWAY_ENV}"\nexec "${join(bin, "bun")}" "${join(dir, "nuo-browser.js")}" "$@"\n`);
  chmodSync(wrapper, 0o755);
  const style = await Bun.build({ entrypoints: [STYLE_CLI], target: "bun", outdir: dir, naming: "nuo-style.js" });
  if (!style.success) throw new Error(`cannot bundle nuo-style: ${style.logs.map(String).join("; ")}`);
  chmodSync(join(dir, "nuo-style.js"), 0o644);
  const styleWrapper = join(bin, "nuo-style");
  writeFileSync(styleWrapper, `#!/bin/sh\nexport NUO_STYLE_NAME=nuo-style NUO_ENV_FILE="$(dirname "$HOME")/${AGENT_GATEWAY_ENV}"\nexec "${join(bin, "bun")}" "${join(dir, "nuo-style.js")}" "$@"\n`);
  chmodSync(styleWrapper, 0o755);
  const part = await Bun.build({ entrypoints: [PART_CLI], target: "bun", outdir: dir, naming: { entry: "nuo-part.js", asset: "[name].[ext]" } });
  if (!part.success) throw new Error(`cannot bundle nuo-part: ${part.logs.map(String).join("; ")}`);
  chmodSync(join(dir, "nuo-part.js"), 0o644);
  const page = join(dir, "nuo-part-page.js");
  writeFileSync(page, await pageScript(), { mode: 0o644 });
  const assets = join(dir, "nuo-part-assets");
  mkdirSync(assets, { recursive: true, mode: 0o755 });
  for (const f of readdirSync(PAGE_ASSETS)) copyIfChanged(join(PAGE_ASSETS, f), join(assets, f));
  const wasm = join(dir, "nuo-part.wasm");
  copyIfChanged(fileURLToPath(import.meta.resolve("replicad-opencascadejs/wasm")), wasm);
  const partWrapper = join(bin, "nuo-part");
  writeFileSync(partWrapper, `#!/bin/sh\nexport NUO_PART_NAME=nuo-part NUO_PART_WASM="${wasm}" NUO_PART_PAGE="${page}" NUO_PART_ASSETS="${assets}"\nexec "${join(bin, "bun")}" "${join(dir, "nuo-part.js")}" "$@"\n`);
  chmodSync(partWrapper, 0o755);
  const adapter = findBinary("claude-agent-acp");
  if (adapter) {
    const pkg = dirname(dirname(realpathSync(adapter)));
    const claude = join(pkg, "node_modules", "@anthropic-ai", `claude-agent-sdk-linux-${process.arch}`, "claude");
    if (existsSync(claude)) link(claude, join(bin, "claude"));
  }
  // agy installs itself in the gateway user's ~/.local/bin and self-updates there: a copy follows each restart.
  const agy = findBinary("agy");
  if (agy) copyIfChanged(realpathSync(agy), join(bin, "agy"));
  const lightpanda = findBinary("lightpanda");
  if (lightpanda) copyIfChanged(realpathSync(lightpanda), join(bin, "lightpanda"));
  return { nuoMcp: { command: join(bin, "bun"), args: ["run", join(dir, "nuo-mcp.js")] }, httpMcp: { command: join(bin, "bun"), args: ["run", join(dir, "nuo-mcp-http.js")] }, ...(lightpanda ? { lightpanda: join(bin, "lightpanda") } : {}) };
}
