import { spawnSync } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import { type AgentInfo, which } from "./service";
import { c, confirm, note, releaseTerminal, say, tr } from "./tui";

/** How each agent is installed (no sudo) and logged in, for the setup to run them on the user's yes. */

export type AgentRecipe = {
  /** Shell commands, run one after the other. */
  install?: string[];
  needsNode?: boolean;
  /** Run in the terminal, for the user to sign in. */
  login?: string;
  /** What to do by hand when there is nothing to run. */
  manual?: string;
};

const NPM = `npm install --global --prefix "${join(homedir(), ".npm-global")}"`;

export const RECIPES: Record<string, AgentRecipe> = {
  claude: {
    install: ["curl -fsSL https://claude.ai/install.sh | bash", `${NPM} @agentclientprotocol/claude-agent-acp`],
    needsNode: true,
    login: "claude",
  },
  codex: { install: [`${NPM} @agentclientprotocol/codex-acp @openai/codex`], needsNode: true, login: "codex login" },
  grok: { install: [`${NPM} @xai-official/grok`], needsNode: true, login: "grok login" },
  opencode: { install: ["curl -fsSL https://opencode.ai/install | bash"], login: "opencode auth login" },
  gemini: { manual: tr("Install the Antigravity CLI into ~/.local/bin/agy, then run agy once to sign in with Google.", "Installez la CLI Antigravity dans ~/.local/bin/agy, puis lancez agy une fois pour vous connecter avec Google.") },
  ollama: { manual: tr("Install OpenCode (above) and Ollama (ollama.com/download), then: ollama pull qwen3:8b", "Installez OpenCode (ci-dessus) et Ollama (ollama.com/download), puis : ollama pull qwen3:8b") },
  openrouter: { install: ["curl -fsSL https://openrouter.ai/labs/ori/install.sh | bash"], login: "ori login" },
};

export function agentState(a: AgentInfo): string {
  if (a.available && a.authenticated) return c.green(tr("ready", "prêt"));
  if (a.available) return c.yellow(tr("installed, not signed in", "installé, pas connecté"));
  return c.dim(tr("not installed", "pas installé"));
}

function nodeMajor(): number | undefined {
  const r = spawnSync("node", ["--version"], { encoding: "utf8" });
  const m = r.stdout?.match(/^v(\d+)/);
  return m ? Number(m[1]) : undefined;
}

function shell(cmd: string): boolean {
  releaseTerminal();
  process.stdout.write(`\n  ${c.dim("$")} ${cmd}\n`);
  return spawnSync("bash", ["-c", cmd], { stdio: "inherit" }).status === 0;
}

/**
 * Installs one agent without asking (for scripts and assistants). The sign-in needs a person in a terminal: its
 * command is returned. An error message when it cannot be installed from here.
 */
export function installAgent(a: AgentInfo): { ok: boolean; login?: string; error?: string } {
  const recipe = RECIPES[a.id];
  if (!recipe || !recipe.install) return { ok: false, error: recipe?.manual ?? "see docs/install.md, Requirements" };
  if (recipe.needsNode && (nodeMajor() ?? 0) < 20) return { ok: false, error: `${a.name} needs Node.js 20 or newer (Debian/Ubuntu: nodesource.com or fnm; Mac: brew install node)` };
  if (!a.available) {
    for (const cmd of recipe.install) {
      process.stderr.write(`$ ${cmd}\n`);
      if (spawnSync("bash", ["-c", cmd], { stdio: ["ignore", process.stderr, process.stderr] }).status !== 0) return { ok: false, error: `this command failed: ${cmd}` };
    }
  }
  return { ok: true, login: a.authenticated ? undefined : recipe.login };
}

/** Installs then signs in one agent, asking first. Returns true when something ran. */
export async function setUpAgent(a: AgentInfo): Promise<boolean> {
  const recipe = RECIPES[a.id];
  if (!recipe || (recipe.manual && !recipe.install)) {
    note(recipe?.manual ?? tr("See docs/install.md, Requirements.", "Voir docs/install.md, Requirements."));
    return false;
  }
  let ran = false;
  if (!a.available && recipe.install) {
    if (recipe.needsNode && (nodeMajor() ?? 0) < 20) {
      note(
        tr(
          `${a.name} needs Node.js 20 or newer, which is missing here. Install it first (Debian/Ubuntu: nodesource.com, or a package manager such as fnm; Mac: brew install node), then come back.`,
          `${a.name} a besoin de Node.js 20 ou plus récent, absent ici. Installez-le d'abord (Debian/Ubuntu : nodesource.com, ou un gestionnaire comme fnm ; Mac : brew install node), puis revenez.`,
        ),
        "warn",
      );
      return false;
    }
    say(tr("This runs, as you, without sudo:", "Ceci va être lancé, en votre nom, sans sudo :"));
    for (const cmd of recipe.install) say(c.dim(`  ${cmd}`));
    if (!(await confirm(tr(`Install ${a.name}?`, `Installer ${a.name} ?`)))) return false;
    for (const cmd of recipe.install) {
      if (!shell(cmd)) {
        note(tr(`This command failed: ${cmd}`, `Cette commande a échoué : ${cmd}`), "error");
        return true;
      }
    }
    ran = true;
  }
  if (!a.authenticated && recipe.login) {
    const bin = recipe.login.split(" ")[0]!;
    if (!which(bin)) {
      note(tr(`${bin} is not on the PATH of this shell yet: open a new terminal and run ${recipe.login}.`, `${bin} n'est pas encore dans le PATH de ce terminal : ouvrez-en un nouveau et lancez ${recipe.login}.`), "warn");
      return ran;
    }
    if (a.id === "claude") note(tr("In the program that opens, type /login, sign in, then /exit to come back here.", "Dans le programme qui s'ouvre, tapez /login, connectez-vous, puis /exit pour revenir ici."));
    if (await confirm(tr(`Sign in to ${a.name} now (${recipe.login})?`, `Se connecter à ${a.name} maintenant (${recipe.login}) ?`))) {
      shell(recipe.login);
      ran = true;
    }
  }
  return ran;
}
