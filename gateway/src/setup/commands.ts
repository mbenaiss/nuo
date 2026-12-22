import { spawnSync } from "node:child_process";
import { accessFrom, checkFromInternet, internetOff, saveInternet, tunnelHere, tunnelHost } from "./cloudflare";
import { installAgent } from "./agents";
import type { EnvFile } from "./envfile";
import { cleared, type Feature, features, valid } from "./features";
import { gatewayCli, gatewayUrls, health, lanAddresses, logsCommand, ownerAuth, restart, serviceActive, serviceKind, waitHealthy } from "./service";
import { messagesToStderr, note, spin } from "./tui";

/**
 * The same as the menus, without a question: for scripts and AI assistants. Each command takes its values as
 * arguments, prints plain text (or JSON with --json, messages then go to stderr) and exits non-zero on an error.
 */

export const SCRIPTABLE = ["status", "pair", "2fa", "features", "internet", "agents", "restart", "logs"];

type Args = { positional: string[]; flags: Record<string, string | true> };

export function parseArgs(argv: string[]): Args {
  const positional: string[] = [];
  const flags: Record<string, string | true> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === "-n") flags.lines = argv[++i] ?? "";
    else if (a.startsWith("--")) {
      const eq = a.indexOf("=");
      if (eq > 0) flags[a.slice(2, eq)] = a.slice(eq + 1);
      else if (["json", "yes", "all"].includes(a.slice(2)) || argv[i + 1] === undefined || argv[i + 1]!.startsWith("--")) flags[a.slice(2)] = true;
      else flags[a.slice(2)] = argv[++i]!;
    } else positional.push(a);
  }
  return { positional, flags };
}

class Failure extends Error {
  constructor(message: string, readonly fix?: string) {
    super(message);
  }
}

const str = (v: string | true | undefined) => (typeof v === "string" ? v : undefined);

async function applyRestart(file: EnvFile): Promise<boolean> {
  if (serviceKind() === "none") {
    note("no service runs the gateway: restart it yourself for the change to apply", "warn");
    return false;
  }
  const env = file.read();
  await spin("Restarting the gateway", (async () => {
    restart();
    await waitHealthy(env);
  })(), () => "Gateway restarted, it answers");
  return true;
}

async function status(file: EnvFile) {
  const env = file.read();
  const h = await health(env);
  const auth = ownerAuth();
  return {
    gateway: { running: !!h?.ok, version: h?.version ?? null },
    service: { kind: serviceKind(), active: serviceActive() ?? null },
    envFile: file.path,
    urls: gatewayUrls(env),
    internet: env.NUO_PUBLIC_URL ? { publicUrl: env.NUO_PUBLIC_URL, tunnelHere: tunnelHost() ?? null, access: !!(env.NUO_CF_ACCESS_TEAM && env.NUO_CF_ACCESS_AUD) } : null,
    twoFactor: auth.totp,
    devices: auth.devices,
    agents: (h?.agents ?? []).map((a) => ({ id: a.id, name: a.name, installed: a.available, signedIn: a.authenticated })),
    features: features()
      .filter((f) => f.listed)
      .map((f) => ({ id: f.id, title: f.title, on: f.enabled(env) })),
  };
}

function featureJson(f: Feature, env: Record<string, string>) {
  return {
    id: f.id,
    title: f.title,
    summary: f.summary,
    on: f.enabled(env),
    blocked: f.blocked?.(env) ?? null,
    fields: f.fields.map((x) => ({ key: x.key, label: x.label, secret: !!x.secret, optional: !!x.optional, generated: !!x.generate, help: x.help ?? null })),
  };
}

/** nuo features on <id> KEY=VALUE…: every field checked as the form checks it; shared secrets generated. */
export function featureValues(f: Feature, env: Record<string, string>, pairs: string[]): Record<string, string> {
  const given: Record<string, string> = {};
  for (const p of pairs) {
    const eq = p.indexOf("=");
    if (eq < 1) throw new Failure(`expected KEY=VALUE, got "${p}"`);
    given[p.slice(0, eq)] = p.slice(eq + 1);
  }
  const known = new Set(f.fields.map((x) => x.key));
  const unknown = Object.keys(given).filter((k) => !known.has(k));
  if (unknown.length) throw new Failure(`${f.id} has no ${unknown.join(", ")}`, `nuo features ${f.id} --json lists its keys`);
  const values: Record<string, string> = { ...f.fixed };
  for (const field of f.fields) {
    const v = given[field.key] ?? env[field.key] ?? "";
    if (!v && field.generate) {
      values[field.key] = field.generate();
      continue;
    }
    if (!v) {
      if (field.optional) continue;
      throw new Failure(`${field.key} is required (${field.label})`);
    }
    const bad = field.validate?.(v);
    if (bad) throw new Failure(`${field.key}: ${bad}`);
    values[field.key] = v;
  }
  return values;
}

function twoFactorJson(out: string) {
  const uri = out.match(/otpauth:\/\/\S+/)?.[0] ?? null;
  const at = out.indexOf("Recovery codes");
  const codes = at < 0 ? [] : out.slice(at).split("\n").slice(1).map((l) => l.trim()).filter((l) => /^[a-z0-9]{5}-[a-z0-9]{5}$/.test(l));
  return { twoFactor: true, otpauth: uri, recoveryCodes: codes };
}

/** Runs one command without a question. Returns the exit code. */
export async function script(name: string, argv: string[], file: EnvFile): Promise<number> {
  const { positional, flags } = parseArgs(argv);
  const json = flags.json === true;
  if (json) messagesToStderr();
  const print = (value: unknown, text: () => string) => console.log(json ? JSON.stringify(value, null, 2) : text());
  try {
    switch (name) {
      case "status": {
        const s = await status(file);
        print(s, () =>
          [
            `gateway     ${s.gateway.running ? `running, version ${s.gateway.version ?? "?"}` : "not answering"}`,
            `service     ${s.service.kind}${s.service.active === null ? "" : s.service.active ? " (active)" : " (inactive)"}`,
            `urls        ${s.urls.join(", ") || "-"}`,
            `internet    ${s.internet ? `${s.internet.publicUrl}${s.internet.tunnelHere ? " (tunnel on this machine)" : ""}` : "home network or VPN only"}`,
            `2fa         ${s.twoFactor ? "on" : "not set up (nuo 2fa)"}`,
            `devices     ${s.devices}`,
            `agents      ${s.agents.map((a) => `${a.id}:${a.signedIn ? "ready" : a.installed ? "not-signed-in" : "not-installed"}`).join(" ") || "-"}`,
            `features    ${s.features.filter((f) => f.on).map((f) => f.id).join(" ") || "none (everything that needs no key is on)"}`,
            `env file    ${s.envFile}`,
          ].join("\n"),
        );
        return 0;
      }

      case "2fa": {
        if (ownerAuth().totp) {
          print({ twoFactor: true, already: true }, () => "2FA is already set up.");
          return 0;
        }
        const r = gatewayCli(["src/cli.ts", "auth-totp-setup", "--account", process.env.USER || "owner"]);
        if (!r.ok) throw new Failure("2FA setup failed");
        print(twoFactorJson(r.out), () => r.out.split("\n").filter((l) => !l.startsWith("Restart the gateway")).join("\n"));
        return 0;
      }

      case "pair": {
        if (!ownerAuth().totp) throw new Failure("2FA is not set up: pairing is refused until it is", "nuo 2fa (shows a QR code and recovery codes to hand to the person)");
        const r = gatewayCli(["src/pair.ts"]);
        const code = r.out.match(/:\s*(\d{3} \d{3})\s/)?.[1];
        if (!code) throw new Failure(r.out.trim() || "no pairing code");
        const urls = gatewayUrls(file.read());
        print({ code, validMinutes: 10, profile: "owner", urls }, () =>
          [
            `In the Nuo app (iPhone or Mac), « Connect a gateway »:`,
            `  gateway URL   ${urls.join(" or ") || "http://<this machine's address>:8790"}`,
            `  profile       owner`,
            `  pairing code  ${code}   (valid 10 minutes, single use)`,
            `  then          the current code of the authenticator app (or a recovery code)`,
            `Pairing works only from the local network or this machine.`,
          ].join("\n"),
        );
        return 0;
      }

      case "features": {
        const [action, id, ...pairs] = positional;
        const env = file.read();
        const all = features().filter((f) => f.id !== "internet");
        if (!action || (action !== "on" && action !== "off")) {
          // nuo features [<id>] [--all]: what can be set, and how.
          const list = action ? all.filter((f) => f.id === action) : all.filter((f) => flags.all === true || f.listed);
          if (action && !list.length) throw new Failure(`no feature "${action}"`, "nuo features --all --json lists them");
          print(action ? featureJson(list[0]!, env) : list.map((f) => featureJson(f, env)), () =>
            list
              .map((f) => `${f.id.padEnd(14)} ${f.enabled(env) ? "on " : "off"}  ${f.title}${f.fields.length ? `\n${" ".repeat(20)}${f.fields.map((x) => `${x.key}${x.optional ? "?" : ""}${x.generate ? " (generated)" : ""}`).join(" ")}` : ""}`)
              .join("\n"),
          );
          return 0;
        }
        const f = all.find((x) => x.id === id);
        if (!f) throw new Failure(`no feature "${id ?? ""}"`, "nuo features --all lists them");
        if (action === "off") {
          file.set(cleared(f));
        } else {
          const why = f.blocked?.(env);
          if (why) throw new Failure(`${f.id}: ${why}`);
          file.set(featureValues(f, env, pairs));
        }
        const restarted = await applyRestart(file);
        print({ id: f.id, on: action === "on", restarted }, () => `${f.id}: ${action}`);
        return 0;
      }

      case "internet": {
        const [mode] = positional;
        const env = file.read();
        if (!mode) {
          const s = (await status(file)).internet;
          const vpn = lanAddresses().filter((a) => a.startsWith("100."));
          print({ internet: s, vpnAddresses: vpn }, () => (s ? `${s.publicUrl}${s.tunnelHere ? " (tunnel on this machine)" : " (tunnel elsewhere)"}, Access ${s.access ? "on" : "off"}` : `off${vpn.length ? `; VPN address: ${vpn.join(", ")}` : ""}`));
          return 0;
        }
        if (mode === "off" || mode === "vpn") {
          const was = !!env.NUO_PUBLIC_URL;
          if (was) await internetOff(file, false);
          const restarted = was ? await applyRestart(file) : false;
          const vpn = lanAddresses().filter((a) => a.startsWith("100."));
          print({ internet: null, vpnAddresses: vpn, restarted }, () =>
            mode === "vpn"
              ? `Away from home through the VPN: install it on this machine and the devices, then use this machine's VPN address in the app.${vpn.length ? ` Found: ${vpn.join(", ")}` : ""}`
              : "Internet access is off.",
          );
          return 0;
        }
        if (mode !== "cloudflare") throw new Failure(`unknown mode "${mode}"`, "nuo internet off | vpn | cloudflare --host …");
        const host = str(flags.host);
        if (!host || valid.host(host)) throw new Failure(`--host: ${host ? valid.host(host) : "required, e.g. nuo.example.com"}`);
        const access = accessFrom({ id: str(flags["access-id"]), secret: str(flags["access-secret"]), team: str(flags.team), aud: str(flags.aud) });
        if (typeof access === "string") throw new Failure(access, "Cloudflare dashboard, Zero Trust: Access › Service auth (token), Access › Applications (AUD), Settings › Custom pages (team)");
        const from = str(flags["tunnel-from"]);
        let tunnel: Record<string, string> | undefined;
        if (from) {
          const bad = valid.ip(from);
          if (bad) throw new Failure(`--tunnel-from: ${bad}`);
          tunnel = { NUO_TUNNEL_SOURCES: from };
        } else {
          const port = /^\d+$/.test(env.NUO_PORT ?? "") ? env.NUO_PORT! : "8790";
          tunnel = await tunnelHere(host, port, true);
          if (!tunnel) throw new Failure("the tunnel was not set up");
        }
        saveInternet(file, host, tunnel, access);
        const restarted = await applyRestart(file);
        let reachable = true;
        await checkFromInternet(file.read()).catch(() => (reachable = false));
        print({ internet: { publicUrl: `https://${host}`, tunnelHere: !from, access: true }, restarted, reachable }, () => `https://${host}: ${reachable ? "answers from the internet" : "not reachable yet (check the tunnel and the Access policy)"}`);
        return reachable ? 0 : 1;
      }

      case "agents": {
        const [action, id] = positional;
        const h = await health(file.read(), 15000);
        const agents = h?.agents ?? [];
        if (!agents.length) throw new Failure("the gateway does not answer", "nuo logs -n 100");
        if (!action) {
          print(agents.map((a) => ({ id: a.id, name: a.name, installed: a.available, signedIn: a.authenticated })), () =>
            agents.map((a) => `${a.id.padEnd(11)} ${a.available && a.authenticated ? "ready" : a.available ? "installed, not signed in" : "not installed"}  ${a.name}`).join("\n"),
          );
          return 0;
        }
        if (action !== "install") throw new Failure(`unknown action "${action}"`, "nuo agents install <id>");
        const agent = agents.find((a) => a.id === id);
        if (!agent) throw new Failure(`no agent "${id ?? ""}"`, `one of: ${agents.map((a) => a.id).join(", ")}`);
        const r = installAgent(agent);
        if (!r.ok) throw new Failure(r.error ?? "install failed");
        await applyRestart(file);
        print({ id: agent.id, installed: true, signIn: r.login ?? null }, () => (r.login ? `${agent.name} installed. The sign-in needs a person: run « ${r.login} » in a terminal on this machine, then nuo restart.` : `${agent.name} is ready.`));
        return 0;
      }

      case "restart": {
        await applyRestart(file);
        return 0;
      }

      case "logs": {
        const lines = Number(str(flags.lines) ?? "200") || 200;
        const cmd = logsCommand(lines, !!process.stdout.isTTY && flags.lines === undefined);
        if (!cmd) throw new Failure("no service: the log is where the gateway was started");
        return spawnSync(cmd[0]!, cmd.slice(1), { stdio: "inherit" }).status ?? 1;
      }
    }
    throw new Failure(`unknown command "${name}"`, "nuo help");
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    const fix = e instanceof Failure ? e.fix : undefined;
    if (json) console.log(JSON.stringify({ error: message, ...(fix ? { fix } : {}) }, null, 2));
    else if (!(e as { shown?: boolean }).shown) console.error(`nuo: ${message}${fix ? `\n  ${fix}` : ""}`);
    return 1;
  }
}
