import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { setUpAgent, agentState } from "./agents";
import { checkFromInternet, internetOff, internetWizard, tunnelState } from "./cloudflare";
import { SCRIPTABLE, script } from "./commands";
import { EnvFile } from "./envfile";
import { cleared, type Feature, features } from "./features";
import { APP_DIR, IS_MAC, gatewayCli, gatewayUrls as gatewayUrlsOf, health, lanAddresses, localUrl, logsCommand, ownerAuth, restart, serviceActive, serviceKind, waitHealthy } from "./service";
import { banner, c, confirm, input, interactive, note, releaseTerminal, say, select, spin, step, tr } from "./tui";

/**
 * `nuo`: the gateway's own command once installed. Without arguments it opens a menu; `nuo setup` does only what the
 * apps need to work: an AI agent, then pairing the iPhone or the Mac. The rest is optional: `nuo internet` for away
 * from home, `nuo features` for what needs your own Google, Apple or Cloudflare setup.
 */

const USAGE = `usage: nuo [command] [arguments] [--json]

Type nuo alone for a menu of everything: no command to learn. In a terminal, a command without arguments opens its
own screen. With arguments, with --json, or without a terminal (a script, an AI assistant), nothing is asked:
plain text out, or JSON with --json (messages go to stderr), and a non-zero exit code with {"error","fix"} on
a failure.

Setup
  nuo setup                    the two steps the apps need: an AI agent, then pairing (terminal only)
  nuo status [--json]          gateway, service, URLs, internet, 2FA, devices, agents, features

AI agents
  nuo agents [--json]          each agent: installed, signed in
  nuo agents install <id>      installs it, no sudo; its sign-in command is printed (a person runs it once)

Pairing an iPhone or a Mac
  nuo 2fa [--json]             sets up 2FA once: QR code / otpauth URI and 10 recovery codes, for the person
  nuo pair [--json]            a pairing code (10 minutes) and the URLs to type in the app

Away from home
  nuo internet [--json]        the current state
  nuo internet vpn             through your VPN (Tailscale, WireGuard): nothing to set, shows the VPN address
  nuo internet off
  nuo internet cloudflare --host nuo.example.com --access-id <id> --access-secret <secret> --team <team> --aud <tag>
                               [--tunnel-from <ip of the machine running cloudflared>]
                               without --tunnel-from: cloudflared on this machine (downloaded, its sign-in link is
                               printed for the person to open, tunnel "nuo", DNS, user service); Access is required

Features (what needs your own setup; everything that needs no key is already on)
  nuo features [--all] [--json]          the list, with the keys each one takes
  nuo features <id> [--json]             one feature, its keys
  nuo features on <id> KEY=VALUE ...     checks the values, writes the env file, restarts the gateway
  nuo features off <id>

Service
  nuo restart
  nuo logs [-n 100]            the last lines; follows them in a terminal without -n
  nuo update                   the same as the install command
  nuo uninstall                removes Nuo, keeps the data

Example, for an assistant:
  nuo status --json && nuo agents install codex && nuo 2fa --json && nuo pair --json`;

const file = new EnvFile();
let dirty = false;

/** Runs one of the gateway's own commands and returns what it printed (errors go to the terminal). */
function cli(args: string[]): { ok: boolean; out: string } {
  releaseTerminal();
  return gatewayCli(args);
}

async function applyChanges(): Promise<void> {
  if (!dirty) return;
  dirty = false;
  const env = file.read();
  if (serviceKind() === "none") {
    note(tr("No service runs the gateway: restart it yourself for the changes to apply.", "Aucun service ne fait tourner la passerelle : redémarrez-la vous-même pour appliquer les changements."), "warn");
    return;
  }
  await spin(tr("Restarting the gateway", "Redémarrage de la passerelle"), (async () => {
    restart();
    await waitHealthy(env);
  })(), () => tr("Gateway restarted, it answers", "Passerelle redémarrée, elle répond"));
  if (env.NUO_PUBLIC_URL) await checkFromInternet(env).catch(() => note(tr("Check the tunnel and Access, then run: nuo internet", "Vérifiez le tunnel et Access, puis lancez : nuo internet"), "warn"));
}

// --- Steps ------------------------------------------------------------------------------------------------------

async function awayStep(): Promise<boolean | undefined> {
  const env = file.read();
  const on = !!env.NUO_PUBLIC_URL;
  say(tr(
    "At home, the apps reach the gateway on your Wi-Fi. Away from home they need a way in, without opening a port on your router.",
    "À la maison, les apps joignent la passerelle par votre Wi-Fi. Hors de chez vous, il leur faut un chemin, sans ouvrir de port sur votre box.",
  ));
  const how = await select(tr("Away from home?", "Hors de chez vous ?"), [
    { label: tr("No, at home only", "Non, seulement à la maison"), value: "no" },
    { label: tr("Through my VPN", "Par mon VPN"), value: "vpn", hint: tr("Tailscale, WireGuard: nothing to set here", "Tailscale, WireGuard : rien à régler ici") },
    { label: tr("Through Cloudflare", "Par Cloudflare"), value: "cloudflare", hint: on ? c.green(env.NUO_PUBLIC_URL!) : tr("free account and a domain, set up for you", "compte gratuit et un domaine, installé pour vous") },
  ], { initial: on ? 2 : 0 });
  if (!how) return undefined;
  if (how !== "cloudflare") {
    if (on && (await internetOff(file))) dirty = true;
    if (how === "vpn") {
      if (env.NUO_HOST === "127.0.0.1") note(tr("The gateway listens on this machine only (--listen local): a VPN cannot reach it. Install again without that flag.", "La passerelle n'écoute que sur cette machine (--listen local) : un VPN ne la joint pas. Réinstallez sans cette option."), "warn");
      const vpn = lanAddresses().filter((a) => a.startsWith("100."));
      say(tr(
        "Install the VPN on this machine and on your devices, then use this machine's VPN address as the gateway URL in the app.",
        "Installez le VPN sur cette machine et sur vos appareils, puis donnez à l'app l'adresse VPN de cette machine comme URL de la passerelle.",
      ));
      if (vpn.length) note(tr(`VPN address found: ${vpn.join(", ")}`, `Adresse VPN trouvée : ${vpn.join(", ")}`), "ok");
    }
    return true;
  }
  say();
  if (await internetWizard(file)) dirty = true;
  return true;
}

async function agentsStep(): Promise<boolean | undefined> {
  for (;;) {
    const h = await spin(tr("Asking the gateway which agents it finds", "La passerelle cherche les agents"), health(file.read(), 15000));
    const agents = h?.agents ?? [];
    if (!agents.length) {
      note(tr("The gateway does not answer: nuo logs shows why.", "La passerelle ne répond pas : nuo logs montre pourquoi."), "error");
      return true;
    }
    const ready = agents.filter((a) => a.available && a.authenticated).length;
    say(ready ? tr(`${ready} agent(s) ready. At least one is needed to talk to Nuo.`, `${ready} agent(s) prêt(s). Il en faut au moins un pour parler à Nuo.`) : tr("No agent is ready yet: Nuo needs at least one (a Claude, ChatGPT or Grok subscription, or a local model).", "Aucun agent n'est prêt : Nuo en a besoin d'au moins un (un abonnement Claude, ChatGPT ou Grok, ou un modèle local)."));
    const pick = await select(tr("Which agent?", "Quel agent ?"), [
      ...agents.map((a) => ({ label: a.name, value: a.id, hint: agentState(a) })),
      { label: ready ? tr("Continue", "Continuer") : tr("Continue without an agent", "Continuer sans agent"), value: "done" },
    ], { initial: agents.length });
    if (pick === undefined) return undefined;
    if (pick === "done") return true;
    const agent = agents.find((a) => a.id === pick)!;
    if (agent.available && agent.authenticated) {
      note(tr(`${agent.name} is ready.`, `${agent.name} est prêt.`), "ok");
      continue;
    }
    if (await setUpAgent(agent)) {
      dirty = true;
      await applyChanges();
    }
  }
}

async function featureForm(f: Feature): Promise<boolean> {
  const env = file.read();
  say(c.dim(f.summary));
  const values: Record<string, string> = { ...f.fixed };
  for (const field of f.fields) {
    if (field.generate && !env[field.key]) {
      values[field.key] = field.generate();
      note(tr(`${field.label}: generated.`, `${field.label} : généré.`), "ok");
      continue;
    }
    const v = await input(field.label, { initial: env[field.key], placeholder: field.placeholder, help: field.help, secret: field.secret, optional: field.optional, validate: field.validate });
    if (v === undefined) return false;
    values[field.key] = v;
  }
  file.set(values);
  dirty = true;
  note(tr(`${f.title}: on.`, `${f.title} : activé.`), "ok");
  return true;
}

async function turnOn(f: Feature): Promise<boolean> {
  const why = f.blocked?.(file.read());
  if (why) {
    note(`${f.title}: ${why}`, "warn");
    return false;
  }
  return featureForm(f);
}

const TWO_FACTOR_HELP = () => tr(
  "Pairing asks for the code of an authenticator app (Apple Passwords, 1Password, Google Authenticator…). Next: a QR code to scan and ten recovery codes to keep offline, shown once.",
  "L'appairage demande le code d'une app d'authentification (Mots de passe d'Apple, 1Password, Google Authenticator…). Ensuite : un QR code à scanner et dix codes de secours à garder hors ligne, affichés une seule fois.",
);

/** Sets up 2FA (QR code + recovery codes). Returns whether it is on. */
function twoFactor(): boolean {
  if (ownerAuth().totp) return true;
  const r = cli(["src/cli.ts", "auth-totp-setup", "--account", process.env.USER || "owner"]);
  // The key exists since the install, before the gateway started: no restart to ask for.
  process.stdout.write(r.out.split("\n").filter((l) => !l.startsWith("Restart the gateway")).join("\n"));
  if (r.ok) note(tr("2FA is on. Keep the recovery codes above somewhere safe, offline.", "La double authentification est en place. Gardez les codes de secours ci-dessus en lieu sûr, hors ligne."), "ok");
  const uri = r.out.match(/otpauth:\/\/\S+/)?.[0];
  // On a Mac there may be no phone to scan the QR code with: the Passwords app takes the otpauth link itself.
  if (r.ok && uri && IS_MAC) {
    if (spawnSync("open", [uri], { stdio: "ignore" }).status === 0) note(tr("The Passwords app opened to add the code. Otherwise scan the QR code above.", "L'app Mots de passe s'est ouverte pour ajouter le code. Sinon, scannez le QR code ci-dessus."), "ok");
  }
  return r.ok && ownerAuth().totp;
}

/** `nuo 2fa`: 2FA alone, after asking. */
async function securityStep(): Promise<boolean | undefined> {
  if (ownerAuth().totp) {
    note(tr("2FA is set up.", "La double authentification est en place."), "ok");
    return true;
  }
  say(TWO_FACTOR_HELP());
  const go = await confirm(tr("Set up 2FA now?", "Mettre en place la double authentification maintenant ?"));
  if (go === undefined) return undefined;
  if (go) twoFactor();
  return true;
}

const gatewayUrls = () => gatewayUrlsOf(file.read());

/** 2FA when it is not there yet, then a pairing code and where to type it. */
async function pairStep(): Promise<boolean | undefined> {
  if (!ownerAuth().totp) {
    say(TWO_FACTOR_HELP());
    if (!twoFactor()) return true;
    say();
  }
  const urls = gatewayUrls();
  say(c.bold(tr("In the Nuo app (iPhone or Mac), « Connect a gateway »:", "Dans l'app Nuo (iPhone ou Mac), « Connecter une passerelle » :")));
  say(`  ${tr("Gateway URL", "URL de la passerelle")}  ${urls.length ? urls.map((u) => c.cyan(u)).join(c.dim(tr(" or ", " ou "))) : c.dim(`http://<${tr("this machine's address", "adresse de cette machine")}>:8790`)}`);
  say(`  ${tr("Profile", "Profil")}             ${c.cyan("owner")}`);
  const r = cli(["src/pair.ts"]);
  const code = r.out.match(/:\s*(\d{3} \d{3})\s/)?.[1];
  if (!code) throw new Error(r.out.trim() || tr("no pairing code", "pas de code d'appairage"));
  say(`  ${tr("Pairing code", "Code d'appairage")}    ${c.bold(c.green(code))}  ${c.dim(tr("valid 10 minutes, single use", "valable 10 minutes, une seule fois"))}`);
  say(`  ${tr("Then", "Puis")}                ${tr("the current code of your authenticator app (or a recovery code)", "le code actuel de votre app d'authentification (ou un code de secours)")}`);
  say();
  say(c.dim(tr("Pairing works only from your local network, or this machine. Another code later: nuo pair.", "L'appairage ne marche que depuis votre réseau local, ou cette machine. Un autre code plus tard : nuo pair.")));
  return true;
}

/** The setup's phone step: 2FA and the pairing code in one go, after one question. */
async function phoneStep(): Promise<boolean | undefined> {
  const { devices } = ownerAuth();
  if (devices) note(tr(`${devices} device(s) already paired.`, `${devices} appareil(s) déjà appairé(s).`), "ok");
  else say(tr("Connect the Nuo app of your iPhone or your Mac to this gateway (the iPhone on the same Wi-Fi). Everything else is set from the app.", "Connectez l'app Nuo de votre iPhone ou de votre Mac à cette passerelle (l'iPhone sur le même Wi-Fi). Le reste se règle depuis l'app."));
  const go = await confirm(devices ? tr("Pair another device now?", "Appairer un autre appareil maintenant ?") : tr("Pair your iPhone or Mac now?", "Appairer votre iPhone ou votre Mac maintenant ?"), !devices);
  if (go === undefined) return undefined;
  if (!go) return true;
  say();
  return pairStep();
}

/**
 * Runs a step and shows what went wrong instead of leaving: a download refused, a Cloudflare command that failed.
 * The step then counts as done; it can be run again from the menu.
 */
async function guarded<T>(work: () => Promise<T>): Promise<T | true> {
  try {
    return await work();
  } catch (e) {
    releaseTerminal();
    if (!(e as { shown?: boolean }).shown) note(e instanceof Error ? e.message : String(e), "error");
    return true;
  }
}

// --- Commands ---------------------------------------------------------------------------------------------------

async function setup(): Promise<void> {
  banner("Nuo", tr("Setup, step by step. Esc goes back, Ctrl-C leaves: what is done stays done.", "Configuration, pas à pas. Esc revient en arrière, Ctrl-C quitte : ce qui est fait reste fait."));
  const steps: [string, () => Promise<boolean | undefined>][] = [
    [tr("AI agent", "Agent IA"), agentsStep],
    [tr("Pairing", "Appairage"), phoneStep],
  ];
  for (let i = 0; i < steps.length; ) {
    const [title, run] = steps[i]!;
    step(i, steps.length, title);
    const r = await guarded(run);
    if (r === undefined) {
      i = Math.max(0, i - 1);
      continue;
    }
    i++;
  }
  await applyChanges();
  say();
  note(tr("All set: everything that needs no key is on, the rest is set from the app.", "C'est prêt : tout ce qui marche sans clé est activé, le reste se règle depuis l'app."), "ok");
  say(c.dim(tr("Away from home (VPN or Cloudflare): nuo internet. Everything else: nuo.", "Hors de chez vous (VPN ou Cloudflare) : nuo internet. Tout le reste : nuo.")));
}

async function status(): Promise<void> {
  const env = file.read();
  const h = await health(env);
  const auth = ownerAuth();
  const active = serviceActive();
  const row = (k: string, v: string) => say(`${c.dim(k.padEnd(18))} ${v}`);
  banner("Nuo", file.path);
  row(tr("Gateway", "Passerelle"), h?.ok ? c.green(tr(`running, version ${h.version ?? "?"}`, `en marche, version ${h.version ?? "?"}`)) : c.red(tr("not answering", "ne répond pas")));
  row("Service", serviceKind() === "none" ? c.dim(tr("none (started by hand)", "aucun (lancée à la main)")) : `${serviceKind()} ${active ? c.green("●") : c.red("●")}`);
  const urls = gatewayUrls();
  row(tr("Address", "Adresse"), urls.length ? urls.join(c.dim(", ")) : localUrl(env));
  const tunnel = tunnelState();
  if (tunnel) row("", tunnel);
  row("2FA", auth.totp ? c.green(tr("on", "activée")) : c.yellow(tr("not set up (nuo pair)", "pas encore (nuo pair)")));
  row(tr("Devices", "Appareils"), String(auth.devices));
  const agents = h?.agents ?? [];
  row(tr("Agents", "Agents"), agents.length ? agents.filter((a) => a.available).map((a) => `${a.name} ${agentState(a)}`).join(c.dim(", ")) || c.yellow(tr("none installed (nuo agents)", "aucun installé (nuo agents)")) : c.dim("?"));
  const on = features().filter((f) => f.listed && f.enabled(env));
  row(tr("Extras", "En plus"), on.length ? on.map((f) => f.title).join(c.dim(", ")) : c.dim(tr("defaults only (nuo features)", "réglages par défaut (nuo features)")));
}

async function featureMenu(f: Feature): Promise<void> {
  const env = file.read();
  if (!f.enabled(env)) await turnOn(f);
  else {
    const what = await select(f.title, [
      ...(f.fields.length ? [{ label: tr("Change its settings", "Modifier ses réglages"), value: "edit" }] : []),
      { label: tr("Turn it off", "La désactiver"), value: "off" },
    ]);
    if (what === "edit") await featureForm(f);
    if (what === "off") {
      file.set(cleared(f));
      dirty = true;
      note(tr(`${f.title}: off.`, `${f.title} : désactivée.`), "ok");
    }
  }
  await applyChanges();
}

/** `nuo features`: what Nuo does not do on its own, because it needs your own Google, Apple or Cloudflare setup. */
async function featuresMenu(): Promise<void> {
  say(c.dim(tr("Everything that needs no key is already on. Here: what needs your own Google, Apple or Cloudflare setup.", "Tout ce qui marche sans clé est déjà activé. Ici : ce qui demande votre propre réglage Google, Apple ou Cloudflare.")));
  for (;;) {
    const env = file.read();
    const list = features().filter((f) => f.listed);
    const id = await select(tr("Features", "Fonctionnalités"), [
      ...list.map((f) => ({ label: f.title, value: f.id, hint: f.enabled(env) ? c.green(tr("on", "activée")) : c.dim(f.blocked?.(env) ?? tr("off", "désactivée")) })),
      { label: tr("Back", "Retour"), value: "back" },
    ]);
    if (!id || id === "back") return;
    await featureMenu(list.find((x) => x.id === id)!);
  }
}

function installer(args: string[]): void {
  releaseTerminal();
  const checkout = process.env.NUO_CHECKOUT || join(homedir(), ".local/share/nuo");
  const local = join(checkout, "install.sh");
  const cmd = existsSync(local)
    ? ["bash", local, ...args]
    : ["bash", "-c", `curl -fsSL https://raw.githubusercontent.com/mbenaiss/nuo/main/install.sh | bash -s -- ${args.join(" ")}`];
  const r = spawnSync(cmd[0]!, cmd.slice(1), { stdio: "inherit", env: { ...process.env, NUO_INSTALL_DIR: checkout } });
  process.exit(r.status ?? 1);
}

async function menu(): Promise<void> {
  banner("Nuo", tr("What do you want to do? Esc or Ctrl-C leaves.", "Que voulez-vous faire ? Esc ou Ctrl-C pour quitter."));
  for (;;) {
    const env = file.read();
    const auth = ownerAuth();
    const what = await select("Nuo", [
      { label: tr("Status", "État"), value: "status", hint: c.dim("nuo status") },
      { label: tr("Pair a device", "Appairer un appareil"), value: "pair", hint: auth.totp ? c.dim("nuo pair") : `${c.yellow(tr("2FA first", "2FA d'abord"))}  ${c.dim("nuo pair")}` },
      { label: tr("Away from home (VPN, Cloudflare)", "Hors de chez vous (VPN, Cloudflare)"), value: "internet", hint: `${env.NUO_PUBLIC_URL ? c.green(env.NUO_PUBLIC_URL) : c.dim(tr("off", "désactivé"))}  ${c.dim("nuo internet")}` },
      { label: tr("Features", "Fonctionnalités"), value: "features", hint: c.dim(tr(`${features().filter((f) => f.listed && f.enabled(env)).length} set`, `${features().filter((f) => f.listed && f.enabled(env)).length} réglée(s)`)) + c.dim("  nuo features") },
      { label: tr("AI agents", "Agents IA"), value: "agents", hint: c.dim("nuo agents") },
      { label: tr("Step-by-step setup", "Configuration pas à pas"), value: "setup", hint: c.dim("nuo setup") },
      { label: tr("Restart the gateway", "Redémarrer la passerelle"), value: "restart", hint: c.dim("nuo restart") },
      { label: tr("Follow the log", "Suivre le journal"), value: "logs", hint: c.dim("nuo logs") },
      { label: tr("Update Nuo", "Mettre à jour Nuo"), value: "update", hint: c.dim("nuo update") },
      { label: tr("Commands (scripts, AI assistant)", "Commandes (scripts, assistant IA)"), value: "help", hint: c.dim("nuo help") },
      { label: tr("Leave", "Quitter"), value: "quit" },
    ]);
    if (!what || what === "quit") return;
    await guarded(() => command(what));
    say();
  }
}

async function command(name: string): Promise<void> {
  switch (name) {
    case "setup":
      return setup();
    case "status":
      return status();
    case "pair":
      await pairStep();
      return;
    case "2fa":
      await securityStep();
      return;
    case "features":
      return featuresMenu();
    case "internet":
      await awayStep();
      return applyChanges();
    case "agents":
      await agentsStep();
      return;
    case "restart":
      dirty = true;
      return applyChanges();
    case "logs": {
      const cmd = logsCommand();
      if (!cmd) return note(tr("No service: the log is where you started the gateway.", "Pas de service : le journal est là où vous avez lancé la passerelle."), "warn");
      releaseTerminal();
      spawnSync(cmd[0]!, cmd.slice(1), { stdio: "inherit" });
      return;
    }
    case "help":
      releaseTerminal();
      console.log(USAGE);
      return;
    case "update":
      return installer(["--yes", "--no-2fa"]);
    case "uninstall":
      return installer(["--uninstall"]);
    default:
      console.error(USAGE);
      process.exit(2);
  }
}

const [arg, ...rest] = process.argv.slice(2);
if (arg === "-h" || arg === "--help" || arg === "help") {
  console.log(USAGE);
  process.exit(0);
}
if (!existsSync(APP_DIR)) {
  console.error(`nuo: no gateway in ${APP_DIR}: install it first (docs/install.md)`);
  process.exit(1);
}
if (arg && !["setup", ...SCRIPTABLE, "update", "uninstall"].includes(arg)) {
  console.error(`nuo: unknown command "${arg}"\n\n${USAGE}`);
  process.exit(2);
}
// With arguments, or without a terminal, a command asks nothing (scripts, AI assistants).
if (arg && SCRIPTABLE.includes(arg) && (rest.length > 0 || !interactive())) process.exit(await script(arg, rest, file));
const needsTerminal = !["update", "uninstall"].includes(arg ?? "");
if (needsTerminal && !interactive()) {
  console.error(arg
    ? `nuo: ${arg} needs a terminal. Without one: nuo help lists the commands that ask nothing.`
    : "nuo: the menu needs a terminal. Without one: nuo help lists the commands that ask nothing (nuo status --json, …).");
  process.exit(2);
}
try {
  if (arg) await command(arg);
  else await menu();
} catch (e) {
  releaseTerminal();
  note(e instanceof Error ? e.message : String(e), "error");
  process.exit(1);
} finally {
  releaseTerminal();
}
process.exit(0);
