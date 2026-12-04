import { afterAll, afterEach, beforeAll, describe, expect, spyOn, test } from "bun:test";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NuoTools, toolDefinitions } from "../src/mcp/nuo-server";
import { draftPass } from "../src/wallet/pass";
import { zip } from "../src/wallet/zip";
import { startTestApp, type TestApp } from "./helpers";

const LOCAL = "local-wallet-test-token";
const IDENTITY = { passTypeIdentifier: "pass.com.lumenstudio.nuo", teamIdentifier: "A1B2C3D4E5" };
const LIBRARY = {
  title: "Médiathèque de Lyon",
  kind: "store_card",
  background_color: "#0A5C36",
  fields: [
    { label: "Abonnée", value: "Julie Martin", place: "primary" },
    { label: "Catégorie", value: "Adulte" },
    { label: "Horaires", value: "Du mardi au samedi, 10 h à 19 h", place: "back" },
  ],
  code: { format: "code128", value: "29041700318845", text: "2904 1700 318845" },
};

let dir: string;
let t: TestApp | undefined;

const openssl = (...args: string[]) => {
  const p = Bun.spawnSync(["openssl", ...args], { cwd: dir, stderr: "pipe" });
  if (p.exitCode !== 0) throw new Error(p.stderr.toString());
  return p.stdout;
};
const at = (name: string) => join(dir, name);
const bundle = (name: string, ...parts: string[]) => {
  writeFileSync(at(name), parts.map((p) => readFileSync(at(p), "utf8")).join("\n"));
  return at(name);
};

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "nuo-wallet-test-"));
  openssl("req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", "wwdr.key", "-out", "wwdr.pem", "-days", "30", "-subj", "/C=US/O=Apple Inc./OU=G4/CN=Apple Worldwide Developer Relations Certification Authority");
  openssl("req", "-newkey", "rsa:2048", "-nodes", "-keyout", "pass.key", "-out", "pass.csr", "-subj", "/UID=pass.com.lumenstudio.nuo/CN=Pass Type ID: pass.com.lumenstudio.nuo/OU=A1B2C3D4E5/O=Lumen Studio/C=FR");
  openssl("x509", "-req", "-in", "pass.csr", "-CA", "wwdr.pem", "-CAkey", "wwdr.key", "-set_serial", "7", "-days", "20", "-out", "pass.pem");
  bundle("wallet.pem", "pass.key", "pass.pem", "wwdr.pem");
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));
afterEach(async () => {
  await t?.close();
  t = undefined;
});

const create = (args: Record<string, unknown>, token = LOCAL) =>
  fetch(`${t!.base}/api/wallet/tools/wallet_pass_create`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(args) }).then(async (r) => ({
    status: r.status,
    data: (await r.json()) as any,
  }));

const cardIn = (text: string) => JSON.parse(text.match(/^::artifact (\{.*\})$/m)![1]!);

function unzip(bytes: Uint8Array): string {
  const out = mkdtempSync(join(dir, "card-"));
  writeFileSync(join(out, "card.pkpass"), bytes);
  const p = Bun.spawnSync(["unzip", "-q", "card.pkpass"], { cwd: out, stderr: "pipe" });
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  return out;
}

describe("wallet_pass_create", () => {
  test("gives the bot a signed card whose hashes and signature hold", async () => {
    t = await startTestApp({ localToken: LOCAL, wallet: { certificatePath: at("wallet.pem") } });
    const text = await new NuoTools({ url: t.base, token: LOCAL, botId: "cobot" }).call("wallet_pass_create", LIBRARY);
    const card = cardIn(text);
    expect(card).toMatchObject({ title: "Médiathèque de Lyon", name: "Médiathèque de Lyon.pkpass", mime: "application/vnd.apple.pkpass" });

    const res = await fetch(t.base + card.url, { headers: { authorization: `Bearer ${t.token}` } });
    expect(res.status).toBe(200);
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect(bytes.length).toBe(card.size);

    const out = unzip(bytes);
    const manifest = JSON.parse(readFileSync(join(out, "manifest.json"), "utf8"));
    expect(Object.keys(manifest).sort()).toEqual(["icon.png", "icon@2x.png", "icon@3x.png", "pass.json"]);
    for (const [name, hash] of Object.entries(manifest)) expect(createHash("sha1").update(readFileSync(join(out, name))).digest("hex")).toBe(hash as string);
    openssl("smime", "-verify", "-binary", "-inform", "DER", "-in", join(out, "signature"), "-content", join(out, "manifest.json"), "-CAfile", "wwdr.pem", "-purpose", "any");

    const pass = JSON.parse(readFileSync(join(out, "pass.json"), "utf8"));
    expect(pass).toMatchObject({ ...IDENTITY, formatVersion: 1, organizationName: "Médiathèque de Lyon", backgroundColor: "rgb(10, 92, 54)", foregroundColor: "rgb(255, 255, 255)" });
    expect(text).toContain(pass.serialNumber);
    expect(readFileSync(join(out, "signature")).includes("PRIVATE KEY")).toBe(false);
  });

  test("without a certificate, the bot learns how to set it up and what the user can do meanwhile", async () => {
    t = await startTestApp({ localToken: LOCAL });
    const r = await create(LIBRARY);
    expect(r.status).toBe(503);
    expect(r.data.error).toContain("NUO_WALLET_CERT_PATH");
    expect(r.data.error).toContain("Create a Pass");
  });

  test("a certificate file that cannot sign says what it lacks", async () => {
    openssl("req", "-newkey", "rsa:2048", "-nodes", "-keyout", "other.key", "-out", "other.csr", "-subj", "/CN=Julie Martin");
    openssl("rsa", "-in", "pass.key", "-aes256", "-passout", "pass:lyon-2026", "-out", "locked.key");
    const cases: [string, string][] = [
      [at("absent.pem"), "cannot be read (ENOENT)"],
      [bundle("no-chain.pem", "pass.key", "pass.pem"), "intermediate certificate"],
      [bundle("no-key.pem", "pass.pem", "wwdr.pem"), "no readable private key"],
      [bundle("locked.pem", "locked.key", "pass.pem", "wwdr.pem"), "no readable private key"],
      [bundle("wrong-key.pem", "other.key", "pass.pem", "wwdr.pem"), "is not the one of its Pass Type ID certificate"],
      [bundle("only-apple.pem", "wwdr.key", "wwdr.pem"), "no Pass Type ID certificate"],
    ];
    for (const [certificatePath, reason] of cases) {
      t = await startTestApp({ localToken: LOCAL, wallet: { certificatePath } });
      const r = await create(LIBRARY);
      expect(r.status).toBe(503);
      expect(r.data.error).toContain(reason);
      await t.close();
    }
    t = undefined;
  });

  test("an expired certificate is named as such", async () => {
    t = await startTestApp({ localToken: LOCAL, wallet: { certificatePath: at("wallet.pem") } });
    const later = Date.now() + 25 * 86_400_000;
    const now = spyOn(Date, "now").mockReturnValue(later);
    try {
      const { PassSigner } = await import("../src/wallet/signer");
      await expect(PassSigner.load(at("wallet.pem"))).rejects.toThrow("expired on");
    } finally {
      now.mockRestore();
    }
  });

  test("a card that cannot be made is refused with what to change; only the bots' own server reaches the route", async () => {
    t = await startTestApp({ localToken: LOCAL, wallet: { certificatePath: at("wallet.pem") } });
    const r = await create({ title: "Salle d'escalade" });
    expect(r.status).toBe(400);
    expect(r.data.error).toContain("the card would be empty");
    expect((await create(LIBRARY, t.token)).status).toBe(404);
    expect(toolDefinitions().map((d) => d.name)).toContain("wallet_pass_create");
  });
});

describe("the card's content", () => {
  const draft = (a: Record<string, unknown>) => draftPass(a, IDENTITY).json as any;

  test("each kind and place lands where Wallet reads it", () => {
    const card = draft(LIBRARY);
    expect(card.storeCard).toEqual({
      primaryFields: [{ key: "primary1", label: "Abonnée", value: "Julie Martin" }],
      secondaryFields: [{ key: "secondary1", label: "Catégorie", value: "Adulte" }],
      backFields: [{ key: "back1", label: "Horaires", value: "Du mardi au samedi, 10 h à 19 h" }],
    });
    expect(card.barcodes).toEqual([{ format: "PKBarcodeFormatCode128", message: "29041700318845", messageEncoding: "iso-8859-1", altText: "2904 1700 318845" }]);
    expect(draft({ ...LIBRARY, kind: "event" }).eventTicket).toBeDefined();
    expect(draft({ ...LIBRARY, kind: undefined }).generic).toBeDefined();
  });

  test("a wall-clock time is read in the given zone", () => {
    const concert = { title: "Concert Auditorium", kind: "event", fields: [{ label: "Place", value: "Rang F, 12" }], date: "2026-12-18T20:30", expires: "2026-12-19T02:00" };
    expect(draft(concert)).toMatchObject({ relevantDates: [{ date: "2026-12-18T19:30:00Z" }], expirationDate: "2026-12-19T01:00:00Z" });
    expect(draft({ ...concert, timezone: "America/Montreal" }).expirationDate).toBe("2026-12-19T07:00:00Z");
    expect(draft({ ...concert, date: "2026-12-18T20:30:00-05:00" }).relevantDates).toEqual([{ date: "2026-12-19T01:30:00Z" }]);
  });

  test("the text stays readable on a light card, and a code keeps its exact content", () => {
    const card = draft({ title: "Café Lumière", background_color: "#FFD60A", code: { value: " https://cafe-lumiere.example/fidélité/œuvre " } });
    expect(card.foregroundColor).toBe("rgb(0, 0, 0)");
    expect(card.barcodes[0]).toEqual({ format: "PKBarcodeFormatQR", message: " https://cafe-lumiere.example/fidélité/œuvre ", messageEncoding: "utf-8" });
  });

  test("the id of an earlier card is kept, so the new one replaces it", () => {
    expect(draft({ ...LIBRARY, id: "7d0c6a52-6f0e-4a55-9a43-2f3f7c1f9b10" }).serialNumber).toBe("7d0c6a52-6f0e-4a55-9a43-2f3f7c1f9b10");
    expect(draft(LIBRARY).serialNumber).not.toBe(draft(LIBRARY).serialNumber);
  });

  test("what Wallet would drop or refuse is said to the bot", () => {
    const refused = (a: Record<string, unknown>, reason: string) => expect(() => draft({ ...LIBRARY, ...a })).toThrow(reason);
    refused({ title: "" }, "title is required");
    refused({ kind: "boarding_pass" }, "kind must be one of");
    refused({ kind: "constructor" }, "kind must be one of");
    refused({ fields: [1, 2].map((n) => ({ label: "Solde", value: `${n} points`, place: "primary" })) }, '1 "primary" field at most');
    refused({ fields: [{ label: "Solde" }] }, "fields[0] has no value");
    refused({ code: { format: "ean13", value: "3664346306584" } }, "code.format must be one of");
    refused({ code: { format: "code128", value: "Médiathèque" } }, "plain ASCII");
    refused({ background_color: "vert" }, "background_color");
    refused({ expires: "fin décembre" }, "invalid expires");
    refused({ timezone: "Europe/Lyon" }, "unknown time zone");
    refused({ id: "../pass" }, "id must be");
  });
});

test("a zip made here opens with the usual tools", () => {
  const out = unzip(zip([{ name: "pass.json", data: Buffer.from("{\"logoText\":\"Médiathèque\"}") }, { name: "fr.lproj/pass.strings", data: Buffer.alloc(0) }]));
  expect(readFileSync(join(out, "pass.json"), "utf8")).toBe("{\"logoText\":\"Médiathèque\"}");
  expect(Bun.spawnSync(["unzip", "-tq", "card.pkpass"], { cwd: out }).exitCode).toBe(0);
});
