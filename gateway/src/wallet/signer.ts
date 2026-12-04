import { createPrivateKey, X509Certificate } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { PassIdentity } from "./pass";

/** The certificate file cannot sign a card; the message says what is wrong with it, never what it holds. */
export class WalletCertificateError extends Error {}

const CERTIFICATE = /-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g;

const named = (c: X509Certificate, attribute: string) => c.subject.split("\n").find((l) => l.startsWith(`${attribute}=`))?.slice(attribute.length + 1);

/**
 * Signs cards with the owner's Pass Type ID certificate. `path` is one PEM file: the certificate, its private key and
 * Apple's intermediate certificate (docs/nfc-wallet.md). It is read at each card, so a renewed one needs no restart.
 */
export class PassSigner {
  private constructor(
    readonly identity: PassIdentity,
    private path: string,
    private certificate: string,
    private intermediates: string,
  ) {}

  static async load(path: string, now = Date.now()): Promise<PassSigner> {
    const pem = await readFile(path, "utf8").catch((e) => {
      throw new WalletCertificateError(`the file of NUO_WALLET_CERT_PATH cannot be read (${(e as NodeJS.ErrnoException).code ?? "error"})`);
    });
    let certificates: { pem: string; x509: X509Certificate }[];
    try {
      certificates = (pem.match(CERTIFICATE) ?? []).map((c) => ({ pem: c, x509: new X509Certificate(c) }));
    } catch {
      throw new WalletCertificateError("a certificate in the file of NUO_WALLET_CERT_PATH is damaged");
    }
    const own = certificates.find((c) => named(c.x509, "UID")?.startsWith("pass."));
    if (!own) throw new WalletCertificateError("the file of NUO_WALLET_CERT_PATH holds no Pass Type ID certificate");
    const teamIdentifier = named(own.x509, "OU");
    if (!teamIdentifier) throw new WalletCertificateError("the Pass Type ID certificate names no Apple team");
    if (Date.parse(own.x509.validTo) <= now) throw new WalletCertificateError(`the Pass Type ID certificate expired on ${own.x509.validTo}: renew it in the Apple developer account`);
    let matches = false;
    try {
      matches = own.x509.checkPrivateKey(createPrivateKey(pem));
    } catch {
      throw new WalletCertificateError("the file of NUO_WALLET_CERT_PATH holds no readable private key (it must not be protected by a passphrase)");
    }
    if (!matches) throw new WalletCertificateError("the private key of NUO_WALLET_CERT_PATH is not the one of its Pass Type ID certificate");
    const others = certificates.filter((c) => c !== own);
    if (!others.some((c) => own.x509.checkIssued(c.x509))) {
      throw new WalletCertificateError("the file of NUO_WALLET_CERT_PATH lacks Apple's intermediate certificate (Worldwide Developer Relations) that issued the Pass Type ID certificate");
    }
    return new PassSigner({ passTypeIdentifier: named(own.x509, "UID")!, teamIdentifier }, path, own.pem, others.map((c) => c.pem).join("\n"));
  }

  /** The detached PKCS #7 signature Wallet checks; Node and Bun have no API for it, openssl is on every host. */
  async sign(manifest: Uint8Array): Promise<Uint8Array> {
    const dir = await mkdtemp(join(tmpdir(), "nuo-wallet-"));
    try {
      const signer = join(dir, "pass.pem");
      const chain = join(dir, "chain.pem");
      await Promise.all([writeFile(signer, this.certificate), writeFile(chain, this.intermediates)]);
      const p = Bun.spawn(["openssl", "smime", "-sign", "-binary", "-outform", "DER", "-signer", signer, "-inkey", this.path, "-certfile", chain], {
        stdin: manifest,
        stdout: "pipe",
        stderr: "pipe",
      });
      const [out, err, status] = await Promise.all([new Response(p.stdout).bytes(), new Response(p.stderr).text(), p.exited]);
      if (status !== 0 || !out.length) {
        console.warn(`[wallet] openssl ${status}: ${err.trim().split("\n")[0] ?? ""}`);
        throw new WalletCertificateError("openssl could not sign the card (see the gateway's log)");
      }
      return out;
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }
}
