import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { EnvFile, parseEnv, setEnv, unsupportedValue } from "../src/setup/envfile";
import { featureValues, parseArgs } from "../src/setup/commands";
import { cleared, features, valid } from "../src/setup/features";

const EXAMPLE = `# --- Server ---
NUO_PORT=
NUO_HOST=
NUO_LOCAL_TOKEN=Zq3vS1x9kLmN0pQrStUvWxYz0123456789abcdEFG
# --- Auth ---
# NUO_AUTH_KEY=
NUO_PUBLIC_URL=
# Shared with the mail Worker (its MAIL_SECRET secret)
#NUO_AERODATABOX_HOST=
`;

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe("env file", () => {
  test("a key already there is replaced in place, comments and order kept", () => {
    const out = setEnv(EXAMPLE, { NUO_PUBLIC_URL: "https://nuo.martin-famille.fr" });
    expect(out).toContain("NUO_HOST=\nNUO_LOCAL_TOKEN=Zq3v");
    expect(out).toContain("# NUO_AUTH_KEY=\nNUO_PUBLIC_URL=https://nuo.martin-famille.fr\n");
    expect(out.split("\n").length).toBe(EXAMPLE.split("\n").length);
  });

  test("a commented key is taken over, an unknown one goes at the end", () => {
    const out = setEnv(EXAMPLE, { NUO_AERODATABOX_HOST: "prod.api.market", NUO_SNCF_API_KEY: "sncf-4f2a9c" });
    expect(out).toContain("NUO_AERODATABOX_HOST=prod.api.market\n");
    expect(out).not.toContain("#NUO_AERODATABOX_HOST");
    expect(out.trimEnd().split("\n").at(-1)).toBe("NUO_SNCF_API_KEY=sncf-4f2a9c");
    // The comment that only mentions a key in its text is left alone.
    expect(out).toContain("# Shared with the mail Worker (its MAIL_SECRET secret)");
  });

  test("the last of two lines for a key is the one changed, as both readers take the last", () => {
    const out = setEnv("NUO_PORT=8790\nNUO_PORT=8791\n", { NUO_PORT: "8792" });
    expect(out).toBe("NUO_PORT=8790\nNUO_PORT=8792\n");
    expect(parseEnv(out).NUO_PORT).toBe("8792");
  });

  test("turning a feature off writes empty values, which the gateway reads as not set", () => {
    const parcels = features().find((f) => f.id === "parcels")!;
    const on = setEnv(EXAMPLE, { NUO_SHIP24_API_KEY: "ship24-7d1e" });
    expect(parcels.enabled(parseEnv(on))).toBe(true);
    const off = setEnv(on, cleared(parcels));
    expect(parcels.enabled(parseEnv(off))).toBe(false);
    expect(off).toContain("NUO_SHIP24_API_KEY=\n");
  });

  test("a value with spaces or # is quoted; quotes, backslashes and $ are refused", () => {
    expect(setEnv("", { NUO_BOOKING_OWNER: "Julie Martin" })).toBe('NUO_BOOKING_OWNER="Julie Martin"\n');
    expect(parseEnv('NUO_BOOKING_OWNER="Julie Martin"\n').NUO_BOOKING_OWNER).toBe("Julie Martin");
    expect(parseEnv("NUO_LANGUAGE=fr # follow the apps\n").NUO_LANGUAGE).toBe("fr");
    for (const v of ['a"b', "a\\b", "pa$$word", "two\nlines"]) expect(unsupportedValue(v)).toBeDefined();
    expect(() => setEnv("", { NUO_DROP_API_KEY: "k$y" })).toThrow();
  });

  test("the file is rewritten whole, mode 600", () => {
    const dir = mkdtempSync(join(tmpdir(), "nuo-setup-"));
    dirs.push(dir);
    const path = join(dir, "nuo.env");
    writeFileSync(path, EXAMPLE, { mode: 0o644 });
    const f = new EnvFile(path);
    f.set({ NUO_LANGUAGE: "fr" });
    expect(statSync(path).mode & 0o777).toBe(0o600);
    expect(f.get("NUO_LANGUAGE")).toBe("fr");
    expect(readFileSync(path, "utf8").startsWith(EXAMPLE)).toBe(true);
  });
});

describe("features", () => {
  test("every key a feature writes is one of deploy/nuo.env.example", () => {
    const example = readFileSync(join(import.meta.dir, "../../deploy/nuo.env.example"), "utf8");
    for (const f of features()) for (const k of Object.keys(cleared(f))) expect(example).toMatch(new RegExp(`^#?\\s*${k}=`, "m"));
  });

  test("nuo features lists only what does not work on its own", () => {
    expect(features().filter((f) => f.listed).map((f) => f.id)).toEqual(["google", "booking", "mail", "wallet", "drop"]);
  });

  test("terminals from the internet wait for the Cloudflare Access check", () => {
    const terminal = features().find((f) => f.id === "terminal")!;
    expect(terminal.blocked?.({})).toBeDefined();
    expect(terminal.blocked?.({ NUO_CF_ACCESS_TEAM: "martin.cloudflareaccess.com", NUO_CF_ACCESS_AUD: "4f1c9e" })).toBeUndefined();
  });

  test("validators", () => {
    expect(valid.host("nuo.martin-famille.fr")).toBeUndefined();
    expect(valid.host("https://nuo.martin-famille.fr")).toBeDefined();
    expect(valid.https("https://drop.martin-famille.fr")).toBeUndefined();
    expect(valid.https("http://drop.martin-famille.fr")).toBeDefined();
    expect(valid.emails("julie@martin-famille.fr, alex@martin-famille.fr")).toBeUndefined();
    expect(valid.languages("en-GB,fr")).toBeUndefined();
    expect(valid.ip("192.168.1.20,::1")).toBeUndefined();
  });
});

describe("commands without questions", () => {
  test("arguments: positionals, --flag value, --flag=value, -n", () => {
    expect(parseArgs(["on", "drop", "A=1", "--json", "--host", "h.example.com", "--aud=x", "-n", "50"])).toEqual({
      positional: ["on", "drop", "A=1"],
      flags: { json: true, host: "h.example.com", aud: "x", lines: "50" },
    });
  });

  test("a feature's values are checked like the form checks them", () => {
    const drop = features().find((f) => f.id === "drop")!;
    expect(() => featureValues(drop, {}, ["NUO_DROP_URL=https://drop.example.com"])).toThrow("NUO_DROP_API_KEY is required");
    expect(() => featureValues(drop, {}, ["NUO_DROP_URL=ftp://x", "NUO_DROP_API_KEY=abc123"])).toThrow("NUO_DROP_URL");
    expect(() => featureValues(drop, {}, ["NOPE=1"])).toThrow("drop has no NOPE");
    expect(featureValues(drop, {}, ["NUO_DROP_URL=https://drop.example.com", "NUO_DROP_API_KEY=abc123"])).toEqual({ NUO_DROP_URL: "https://drop.example.com", NUO_DROP_API_KEY: "abc123" });
  });

  test("a shared secret left out is generated", () => {
    const mail = features().find((f) => f.id === "mail")!;
    const gen = mail.fields.filter((f) => f.generate).map((f) => f.key);
    expect(gen.length).toBeGreaterThan(0);
    const values = featureValues(mail, {}, ["NUO_HOOKS_HOSTS=hooks.example.com", "NUO_MAIL_DOMAIN=bots.example.com"]);
    for (const k of gen) expect(values[k]!.length).toBeGreaterThan(20);
  });
});
