import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { arch, homedir } from "node:os";
import { join } from "node:path";
import type { EnvFile } from "./envfile";
import { INTERNET_KEYS, valid } from "./features";
import { IS_MAC, localUrl, which } from "./service";
import { c, confirm, input, note, releaseTerminal, say, select, spin, tr } from "./tui";

/**
 * The internet access wizard: a Cloudflare Tunnel on this machine (cloudflared fetched, logged in, tunnel created,
 * DNS routed, run as a user service), or one that runs elsewhere; then Cloudflare Access, then a check from the
 * outside. Every step can be skipped or gone back from with Esc.
 */

const HOME = homedir();
const CF_DIR = join(HOME, ".cloudflared");
const TUNNEL = "nuo";
const TUNNEL_CONFIG = join(CF_DIR, "nuo.yml");
const LOCAL_BIN = join(HOME, ".local/bin");
const UNIT = "nuo-tunnel.service";
const LABEL = "local.nuo.tunnel";

function run(cmd: string, args: string[], interactive = false): { ok: boolean; out: string } {
  if (interactive) releaseTerminal();
  const r = spawnSync(cmd, args, { encoding: "utf8", stdio: interactive ? "inherit" : ["ignore", "pipe", "pipe"] });
  return { ok: r.status === 0, out: `${r.stdout ?? ""}${r.stderr ?? ""}` };
}

function cloudflared(): string | undefined {
  return which("cloudflared") ?? (existsSync(join(LOCAL_BIN, "cloudflared")) ? join(LOCAL_BIN, "cloudflared") : undefined);
}

/** cloudflared's own release on GitHub, into ~/.local/bin: no sudo, no package repository. */
async function fetchCloudflared(): Promise<string> {
  const cpu = arch() === "arm64" ? "arm64" : arch() === "x64" ? "amd64" : undefined;
  if (!cpu) throw new Error(`no cloudflared build for ${arch()}`);
  const base = "https://github.com/cloudflare/cloudflared/releases/latest/download";
  mkdirSync(LOCAL_BIN, { recursive: true });
  const dest = join(LOCAL_BIN, "cloudflared");
  if (IS_MAC) {
    const r = await fetch(`${base}/cloudflared-darwin-${cpu}.tgz`);
    if (!r.ok) throw new Error(`download: HTTP ${r.status}`);
    const tgz = join(LOCAL_BIN, ".cloudflared.tgz");
    await Bun.write(tgz, r);
    const x = spawnSync("tar", ["-xzf", tgz, "-C", LOCAL_BIN, "cloudflared"]);
    spawnSync("rm", ["-f", tgz]);
    if (x.status !== 0) throw new Error("could not unpack cloudflared");
  } else {
    const r = await fetch(`${base}/cloudflared-linux-${cpu}`);
    if (!r.ok) throw new Error(`download: HTTP ${r.status}`);
    await Bun.write(dest, r);
  }
  chmodSync(dest, 0o755);
  return dest;
}

type Tunnel = { id: string; name: string };

function findTunnel(bin: string): Tunnel | undefined {
  const r = run(bin, ["tunnel", "list", "--output", "json", "--name", TUNNEL]);
  if (!r.ok) return undefined;
  try {
    const list = JSON.parse(r.out.slice(r.out.indexOf("["))) as Tunnel[];
    return list.find((t) => t.name === TUNNEL);
  } catch {
    return undefined;
  }
}

function tunnelYaml(t: Tunnel, host: string, port: string): string {
  return [
    `# Written by nuo setup: ${host} → the gateway on this machine.`,
    `tunnel: ${t.id}`,
    `credentials-file: ${join(CF_DIR, `${t.id}.json`)}`,
    "ingress:",
    `  - hostname: ${host}`,
    `    service: http://localhost:${port}`,
    "  - service: http_status:404",
    "",
  ].join("\n");
}

/** cloudflared as a user service next to the gateway's: systemd user unit, or launchd agent on macOS. */
function installTunnelService(bin: string): void {
  if (IS_MAC) {
    const plist = join(HOME, "Library/LaunchAgents", `${LABEL}.plist`);
    const log = join(HOME, "Library/Logs/nuo-tunnel.log");
    writeFileSync(
      plist,
      `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${LABEL}</string>
  <key>ProgramArguments</key>
  <array><string>${bin}</string><string>--no-autoupdate</string><string>tunnel</string><string>--config</string><string>${TUNNEL_CONFIG}</string><string>run</string></array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>${log}</string>
  <key>StandardErrorPath</key><string>${log}</string>
</dict>
</plist>
`,
    );
    const domain = `gui/${process.getuid?.() ?? 0}`;
    spawnSync("launchctl", ["bootout", `${domain}/${LABEL}`], { stdio: "ignore" });
    const r = spawnSync("launchctl", ["bootstrap", domain, plist], { encoding: "utf8" });
    if (r.status !== 0) throw new Error(r.stderr.trim() || "launchctl bootstrap failed");
    return;
  }
  const dir = join(HOME, ".config/systemd/user");
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, UNIT),
    `[Unit]
Description=Cloudflare Tunnel to the Nuo Gateway
After=network-online.target
Wants=network-online.target

[Service]
ExecStart=${bin} --no-autoupdate tunnel --config ${TUNNEL_CONFIG} run
Restart=always
RestartSec=5

[Install]
WantedBy=default.target
`,
  );
  const env = { ...process.env, XDG_RUNTIME_DIR: process.env.XDG_RUNTIME_DIR || `/run/user/${process.getuid?.() ?? 0}` };
  spawnSync("systemctl", ["--user", "daemon-reload"], { env });
  const r = spawnSync("systemctl", ["--user", "enable", "--now", UNIT], { env, encoding: "utf8" });
  if (r.status !== 0) throw new Error(r.stderr.trim() || `systemctl --user enable --now ${UNIT} failed`);
  spawnSync("systemctl", ["--user", "restart", UNIT], { env });
}

function removeTunnelService(): void {
  if (IS_MAC) {
    spawnSync("launchctl", ["bootout", `gui/${process.getuid?.() ?? 0}/${LABEL}`], { stdio: "ignore" });
    spawnSync("rm", ["-f", join(HOME, "Library/LaunchAgents", `${LABEL}.plist`)]);
  } else {
    spawnSync("systemctl", ["--user", "disable", "--now", UNIT], { stdio: "ignore" });
    spawnSync("rm", ["-f", join(HOME, ".config/systemd/user", UNIT)]);
  }
}

/**
 * Sets up the tunnel on this machine; the values for the env file, or undefined when the user went back. With
 * `auto` nothing is asked: cloudflared is downloaded, and its sign-in link is printed for a person to open.
 */
export async function tunnelHere(host: string, port: string, auto = false): Promise<Record<string, string> | undefined> {
  let bin = cloudflared();
  if (bin) note(tr(`cloudflared found: ${bin}`, `cloudflared trouvé : ${bin}`), "ok");
  else {
    say(tr("cloudflared, Cloudflare's tunnel program, is not installed.", "cloudflared, le programme de tunnel de Cloudflare, n'est pas installé."));
    if (!auto && !(await confirm(tr("Download it from Cloudflare's GitHub releases into ~/.local/bin (no sudo)?", "Le télécharger depuis les versions GitHub de Cloudflare dans ~/.local/bin (sans sudo) ?")))) return undefined;
    bin = await spin(tr("Downloading cloudflared", "Téléchargement de cloudflared"), fetchCloudflared(), (p) => tr(`cloudflared installed: ${p}`, `cloudflared installé : ${p}`));
  }

  if (!existsSync(join(CF_DIR, "cert.pem"))) {
    note(
      tr(
        "Next, cloudflared prints a link: open it in a browser, sign in to Cloudflare and pick the domain of " + host + ". Come back here once the page says it worked.",
        "cloudflared va afficher un lien : ouvrez-le dans un navigateur, connectez-vous à Cloudflare et choisissez le domaine de " + host + ". Revenez ici quand la page dit que c'est bon.",
      ),
    );
    if (!auto && !(await confirm(tr("Sign in to Cloudflare now?", "Se connecter à Cloudflare maintenant ?")))) return undefined;
    const r = run(bin, ["tunnel", "login"], true);
    if (!r.ok || !existsSync(join(CF_DIR, "cert.pem"))) throw new Error(tr("the Cloudflare sign-in did not finish", "la connexion à Cloudflare n'a pas abouti"));
  }

  let tunnel = findTunnel(bin);
  if (!tunnel) {
    tunnel = await spin(tr(`Creating the tunnel "${TUNNEL}"`, `Création du tunnel « ${TUNNEL} »`), (async () => {
      const r = run(bin, ["tunnel", "create", TUNNEL]);
      if (!r.ok) throw new Error(r.out.trim().split("\n").at(-1) ?? "cloudflared tunnel create failed");
      const t = findTunnel(bin);
      if (!t) throw new Error("tunnel created but not listed");
      return t;
    })());
  } else note(tr(`Tunnel "${TUNNEL}" already exists (${tunnel.id}).`, `Le tunnel « ${TUNNEL} » existe déjà (${tunnel.id}).`), "ok");

  await spin(tr(`Pointing ${host} at the tunnel (DNS)`, `${host} pointe vers le tunnel (DNS)`), (async () => {
    const r = run(bin, ["tunnel", "route", "dns", "--overwrite-dns", TUNNEL, host]);
    if (!r.ok) throw new Error(r.out.trim().split("\n").at(-1) ?? "cloudflared tunnel route dns failed");
  })());

  mkdirSync(CF_DIR, { recursive: true });
  writeFileSync(TUNNEL_CONFIG, tunnelYaml(tunnel, host, port));
  await spin(tr("Starting the tunnel as a service", "Démarrage du tunnel comme service"), (async () => installTunnelService(bin))());
  return { NUO_TUNNEL_SOURCES: "127.0.0.1,::1" };
}

async function accessFields(env: Record<string, string>, host: string): Promise<Record<string, string> | undefined> {
  note(
    tr(
      `In the Cloudflare dashboard, Zero Trust: (1) Access → Service auth → Create service token, keep its Client ID and Secret; (2) Access → Applications → Add a self-hosted application for ${host}, with a policy whose action is « Service Auth » and that includes this token; (3) the application's Overview shows its Application Audience (AUD) tag; your team domain is under Settings → Custom pages.`,
      `Dans le tableau de bord Cloudflare, Zero Trust : (1) Access → Service auth → Create service token, gardez son Client ID et son Secret ; (2) Access → Applications → ajoutez une application auto-hébergée pour ${host}, avec une règle d'action « Service Auth » qui inclut ce jeton ; (3) l'onglet Overview de l'application montre son tag Application Audience (AUD) ; votre domaine d'équipe est dans Settings → Custom pages.`,
    ),
  );
  const id = await input(tr("Service token Client ID", "Client ID du jeton de service"), { initial: env.NUO_CF_ACCESS_CLIENT_ID, placeholder: "xxxx.access", validate: valid.token });
  if (id === undefined) return undefined;
  const secret = await input(tr("Service token Client Secret", "Client Secret du jeton de service"), { initial: env.NUO_CF_ACCESS_CLIENT_SECRET, secret: true, validate: valid.token });
  if (secret === undefined) return undefined;
  const team = await input(tr("Team domain", "Domaine d'équipe"), {
    initial: env.NUO_CF_ACCESS_TEAM,
    placeholder: "alex.cloudflareaccess.com",
    validate: (v) => valid.host(v.includes(".") ? v : `${v}.cloudflareaccess.com`),
  });
  if (team === undefined) return undefined;
  const aud = await input(tr("Application Audience (AUD) tag", "Tag Application Audience (AUD)"), { initial: env.NUO_CF_ACCESS_AUD, validate: valid.token });
  if (aud === undefined) return undefined;
  return {
    NUO_CF_ACCESS_CLIENT_ID: id,
    NUO_CF_ACCESS_CLIENT_SECRET: secret,
    NUO_CF_ACCESS_TEAM: team.includes(".") ? team : `${team}.cloudflareaccess.com`,
    NUO_CF_ACCESS_AUD: aud,
  };
}

/** From the outside: the public URL answers with the service token, and Access stops a request without it. */
export async function checkFromInternet(env: Record<string, string>): Promise<void> {
  const url = env.NUO_PUBLIC_URL;
  if (!url) return;
  const headers: Record<string, string> = {};
  if (env.NUO_CF_ACCESS_CLIENT_ID) {
    headers["CF-Access-Client-Id"] = env.NUO_CF_ACCESS_CLIENT_ID;
    headers["CF-Access-Client-Secret"] = env.NUO_CF_ACCESS_CLIENT_SECRET ?? "";
  }
  let tries = 0;
  await spin(
    tr(`Reaching ${url} from the internet`, `Connexion à ${url} depuis Internet`),
    (async () => {
      // A new tunnel and DNS record take a few seconds to answer.
      for (;;) {
        tries++;
        try {
          const r = await fetch(`${url}/api/health`, { headers, redirect: "manual", signal: AbortSignal.timeout(8000) });
          const body = await r.text();
          if (r.ok && body.includes('"ok":true')) return;
          if (tries >= 8) throw new Error(r.status >= 300 && r.status < 400 ? tr("Cloudflare Access refused the service token (check the policy)", "Cloudflare Access a refusé le jeton de service (vérifiez la règle)") : `HTTP ${r.status}`);
        } catch (e) {
          if (tries >= 8) throw e;
        }
        await Bun.sleep(4000);
      }
    })(),
    () => tr(`${url} answers from the internet`, `${url} répond depuis Internet`),
  );
  if (env.NUO_CF_ACCESS_CLIENT_ID) {
    const bare = await fetch(`${url}/api/health`, { redirect: "manual", signal: AbortSignal.timeout(8000) }).catch(() => undefined);
    if (bare && bare.ok) note(tr("Without the service token the gateway still answers: Cloudflare Access does not cover this host yet.", "Sans le jeton de service la passerelle répond quand même : Cloudflare Access ne couvre pas encore ce nom d'hôte."), "warn");
    else note(tr("Without the service token, Cloudflare Access stops the request: good.", "Sans le jeton de service, Cloudflare Access bloque la requête : c'est bien."), "ok");
  }
}

/** Turns internet access off, after asking. Returns true when the env file changed. */
export async function internetOff(file: EnvFile, ask = true): Promise<boolean> {
  if (ask && !(await confirm(tr("Turn internet access off? Devices away from home lose the gateway.", "Couper l'accès Internet ? Les appareils hors de chez vous perdent la passerelle."), false))) return false;
  file.set(Object.fromEntries(INTERNET_KEYS.map((k) => [k, ""])));
  if (existsSync(TUNNEL_CONFIG)) {
    removeTunnelService();
    note(tr(`Tunnel service removed. The tunnel itself stays in your Cloudflare account (cloudflared tunnel delete ${TUNNEL}).`, `Service du tunnel retiré. Le tunnel reste dans votre compte Cloudflare (cloudflared tunnel delete ${TUNNEL}).`), "ok");
  }
  return true;
}

/** The whole wizard. Returns true when the env file changed. */
export async function internetWizard(file: EnvFile): Promise<boolean> {
  const env = file.read();
  const on = !!env.NUO_PUBLIC_URL;
  say(tr(
    "A Cloudflare Tunnel carries the traffic (no port opened on your router), and Cloudflare Access only lets your devices in. You need a domain in a Cloudflare account (the free plan is enough).",
    "Un tunnel Cloudflare transporte le trafic (aucun port ouvert sur la box), et Cloudflare Access ne laisse entrer que vos appareils. Il faut un domaine dans un compte Cloudflare (l'offre gratuite suffit).",
  ));
  say();
  const mode = await select(tr("How?", "Comment ?"), [
    { label: tr("A Cloudflare Tunnel on this machine", "Un tunnel Cloudflare sur cette machine"), value: "here", hint: tr("recommended, set up for you", "recommandé, installé pour vous") },
    { label: tr("A tunnel that already runs on another machine", "Un tunnel qui tourne déjà sur une autre machine"), value: "elsewhere" },
    ...(on ? [{ label: tr("Turn internet access off", "Couper l'accès Internet"), value: "off" }] : []),
  ]);
  if (!mode) return false;

  if (mode === "off") return internetOff(file);

  const current = env.NUO_PUBLIC_URL ? new URL(env.NUO_PUBLIC_URL).host : "";
  const host = await input(tr("Public host name of the gateway", "Nom d'hôte public de la passerelle"), {
    initial: current,
    placeholder: "nuo.example.com",
    help: tr("A name under a domain of your Cloudflare account.", "Un nom sous un domaine de votre compte Cloudflare."),
    validate: valid.host,
  });
  if (!host) return false;

  const port = /^\d+$/.test(env.NUO_PORT ?? "") ? env.NUO_PORT! : "8790";
  let values: Record<string, string> | undefined;
  if (mode === "here") values = await tunnelHere(host, port);
  else {
    say(tr(
      `On the tunnel's machine, route ${host} to ${localUrl(env).replace("127.0.0.1", "<this machine's address>")}.`,
      `Sur la machine du tunnel, faites pointer ${host} vers ${localUrl(env).replace("127.0.0.1", "<adresse de cette machine>")}.`,
    ));
    const src = await input(tr("Address of the machine that runs cloudflared", "Adresse de la machine qui fait tourner cloudflared"), {
      initial: env.NUO_TUNNEL_SOURCES,
      placeholder: "192.168.1.20",
      help: tr("The gateway treats requests from it as internet requests.", "La passerelle traite ses requêtes comme venant d'Internet."),
      validate: valid.ip,
    });
    if (src === undefined) return false;
    values = { NUO_TUNNEL_SOURCES: src };
  }
  if (!values) return false;

  // Access is not optional: without it the gateway's sign-in would face the whole internet.
  say();
  say(c.bold(tr("Cloudflare Access", "Cloudflare Access")));
  const accessValues = await accessFields(env, host);
  if (!accessValues) return false;

  // With Access in place, terminals from the internet need no key either: on by default (each one still takes
  // Face ID from outside). Advanced in nuo features turns them off.
  saveInternet(file, host, values, accessValues);
  return true;
}

/** Writes the public URL, the tunnel's values and Access. With Access in place, terminals from the internet need no
 * key either: on by default (each one still takes Face ID from outside); nuo features turns them off. */
export function saveInternet(file: EnvFile, host: string, tunnel: Record<string, string>, access: Record<string, string>): void {
  file.set({ NUO_PUBLIC_URL: `https://${host}`, ...tunnel, ...access, NUO_TERMINAL_REMOTE: "1" });
  note(tr(`Saved in ${file.path}. Terminals from the internet are on (Face ID each time).`, `Enregistré dans ${file.path}. Les terminaux depuis Internet sont activés (Face ID à chaque fois).`), "ok");
}

/** Access values from flags, checked like the wizard checks them; an error message for the first bad one. */
export function accessFrom(o: { id?: string; secret?: string; team?: string; aud?: string }): Record<string, string> | string {
  const team = o.team && !o.team.includes(".") ? `${o.team}.cloudflareaccess.com` : o.team;
  const checks: [string, string | undefined, (v: string) => string | undefined][] = [
    ["--access-id", o.id, valid.token],
    ["--access-secret", o.secret, valid.token],
    ["--team", team, valid.host],
    ["--aud", o.aud, valid.token],
  ];
  for (const [flag, v, check] of checks) {
    if (!v) return `${flag} is required: Cloudflare Access is always on with Cloudflare`;
    const bad = check(v);
    if (bad) return `${flag}: ${bad}`;
  }
  return { NUO_CF_ACCESS_CLIENT_ID: o.id!, NUO_CF_ACCESS_CLIENT_SECRET: o.secret!, NUO_CF_ACCESS_TEAM: team!, NUO_CF_ACCESS_AUD: o.aud! };
}

export function tunnelHost(): string | undefined {
  if (!existsSync(TUNNEL_CONFIG)) return undefined;
  return readFileSync(TUNNEL_CONFIG, "utf8").match(/hostname:\s*(\S+)/)?.[1];
}

export function tunnelState(): string | undefined {
  if (!existsSync(TUNNEL_CONFIG)) return undefined;
  const host = readFileSync(TUNNEL_CONFIG, "utf8").match(/hostname:\s*(\S+)/)?.[1];
  return host ? c.dim(tr(`tunnel on this machine → ${host}`, `tunnel sur cette machine → ${host}`)) : undefined;
}
