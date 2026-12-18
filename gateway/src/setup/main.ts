import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { setUpAgent, agentState } from "./agents";
import { checkFromInternet, internetOff, internetWizard, tunnelState } from "./cloudflare";
import { EnvFile } from "./envfile";
import { cleared, type Feature, features, groups } from "./features";
import { APP_DIR, health, lanAddresses, localUrl, logsCommand, ownerAuth, restart, serviceActive, serviceKind, waitHealthy } from "./service";
import { banner, c, confirm, input, interactive, note, releaseTerminal, say, select, spin, step, tr } from "./tui";

/**
 * `nuo`: the gateway's own command once installed. Without arguments it opens a menu; `nuo setup` asks the three
 * questions an install needs (which agent, pair the phone, away from home?). Everything else is optional and waits in
 * `nuo features`, in three families.
 */

const USAGE = `usage: nuo [command]
  (none)      menu
  setup       three steps: the AI agent, pairing your phone, access away from home
  status      what runs, how to reach it, what is on
  pair        a pairing code for a new device (sets up 2FA first when needed)
  features    optional features: services, Google and appointments, advanced
  internet    access away from home through Cloudflare (Tunnel + Access)
  agents      install and sign in to the AI agents
  restart     restart the gateway
  logs        follow the gateway's log
  update      update Nuo (the same as the install command)
  uninstall   remove Nuo (data kept; asks first)`;

const file = new EnvFile();
let dirty = false;

/** Runs one of the gateway's own commands and returns what it printed (errors go to the terminal). */
function cli(args: string[]): { ok: boolean; out: string } {
  releaseTerminal();
  const r = spawnSync(process.execPath, ["run", ...args], { cwd: APP_DIR, stdio: ["ignore", "pipe", "inherit"], env: process.env, encoding: "utf8" });
  return { ok: r.status === 0, out: r.stdout ?? "" };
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

function gatewayUrls(): string[] {
  const env = file.read();
  const port = /^\d+$/.test(env.NUO_PORT ?? "") ? env.NUO_PORT : "8790";
  const urls: string[] = [];
  if (env.NUO_PUBLIC_URL) urls.push(env.NUO_PUBLIC_URL);
  if (env.NUO_HOST === "127.0.0.1") urls.push(localUrl(env));
  else for (const a of lanAddresses()) urls.push(`http://${a}:${port}`);
  return urls;
}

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
  else say(tr("Connect the Nuo app on your iPhone (or Mac) to this gateway. Keep the phone at hand, on the same Wi-Fi.", "Connectez l'app Nuo de votre iPhone (ou Mac) à cette passerelle. Gardez le téléphone à portée, sur le même Wi-Fi."));
  const go = await confirm(devices ? tr("Pair another device now?", "Appairer un autre appareil maintenant ?") : tr("Pair your phone now?", "Appairer votre téléphone maintenant ?"), !devices);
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
    [tr("Your phone", "Votre téléphone"), phoneStep],
    [tr("Away from home", "Hors de chez vous"), awayStep],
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
  note(tr("All set. The rest is optional: nuo features (services, Google, advanced). Run nuo at any time.", "C'est prêt. Le reste est facultatif : nuo features (services, Google, avancé). Lancez nuo à tout moment."), "ok");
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
  const on = features().filter((f) => f.group && f.enabled(env));
  row(tr("Extras", "En plus"), on.length ? on.map((f) => f.title).join(c.dim(", ")) : c.dim(tr("defaults only (nuo features)", "réglages par défaut (nuo features)")));
}

/** On, or what already works without it (most features add to something that works with nothing set), or off. */
function featureState(f: Feature, env: Record<string, string>): string {
  if (f.enabled(env)) return c.green(f.without ? tr("key added", "clé ajoutée") : tr("on", "activée"));
  if (f.without) return c.dim(tr(`by default: ${f.without}`, `par défaut : ${f.without}`));
  return c.dim(f.blocked?.(env) ?? tr("off", "désactivée"));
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

/** `nuo features`: a family, then its features. Nothing here is needed for Nuo to work. */
async function featuresMenu(): Promise<void> {
  say(c.dim(tr("Everything works already. These add to it: a key for a richer service, your own Apple keys, Google.", "Tout marche déjà. Ceci ajoute un plus : une clé pour un service plus complet, vos propres clés Apple, Google.")));
  for (;;) {
    const env = file.read();
    const list = features();
    const family = await select(tr("Features", "Fonctionnalités"), [
      ...groups().map((g) => {
        const on = list.filter((f) => f.group === g.id && f.enabled(env)).length;
        return { label: g.title, value: g.id, hint: on ? `${c.green(tr(`${on} set`, `${on} réglée(s)`))} ${c.dim(g.hint)}` : c.dim(g.hint) };
      }),
      { label: tr("Back", "Retour"), value: "back" },
    ]);
    if (!family || family === "back") return;
    for (;;) {
      const now = file.read();
      const inside = list.filter((f) => f.group === family);
      const id = await select(groups().find((g) => g.id === family)!.title, [
        ...inside.map((f) => ({ label: f.title, value: f.id, hint: featureState(f, now) })),
        { label: tr("Back", "Retour"), value: "back" },
      ]);
      if (!id || id === "back") break;
      await featureMenu(inside.find((x) => x.id === id)!);
    }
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
      { label: tr("Status", "État"), value: "status" },
      { label: tr("Pair a device", "Appairer un appareil"), value: "pair", hint: auth.totp ? undefined : c.yellow(tr("2FA first", "2FA d'abord")) },
      { label: tr("Away from home (Cloudflare)", "Hors de chez vous (Cloudflare)"), value: "internet", hint: env.NUO_PUBLIC_URL ? c.green(env.NUO_PUBLIC_URL) : c.dim(tr("off", "désactivé")) },
      { label: tr("Features", "Fonctionnalités"), value: "features", hint: c.dim(tr(`${features().filter((f) => f.group && f.enabled(env)).length} set`, `${features().filter((f) => f.group && f.enabled(env)).length} réglée(s)`)) },
      { label: tr("AI agents", "Agents IA"), value: "agents" },
      { label: tr("Step-by-step setup", "Configuration pas à pas"), value: "setup" },
      { label: tr("Restart the gateway", "Redémarrer la passerelle"), value: "restart" },
      { label: tr("Follow the log", "Suivre le journal"), value: "logs" },
      { label: tr("Update Nuo", "Mettre à jour Nuo"), value: "update" },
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
      if (await internetWizard(file)) dirty = true;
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
    case "update":
      return installer(["--yes", "--no-2fa"]);
    case "uninstall":
      return installer(["--uninstall"]);
    default:
      console.error(USAGE);
      process.exit(2);
  }
}

const [arg] = process.argv.slice(2);
if (arg === "-h" || arg === "--help" || arg === "help") {
  console.log(USAGE);
  process.exit(0);
}
const needsTerminal = !["status", "restart", "logs", "update", "uninstall"].includes(arg ?? "");
if (needsTerminal && !interactive()) {
  console.error(tr("nuo: this needs a terminal (run it in an ssh session, or use: nuo status).", "nuo : il faut un terminal (lancez-le dans une session ssh, ou : nuo status)."));
  process.exit(2);
}
if (!existsSync(APP_DIR)) {
  console.error(`nuo: no gateway in ${APP_DIR}: install it first (docs/install.md)`);
  process.exit(1);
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
