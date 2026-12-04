import { createHash } from "node:crypto";
import { HttpError } from "../bots/service";
import type { MediaStore } from "../store/media";
import { draftPass, PassInputError } from "./pass";
import { PassSigner, WalletCertificateError } from "./signer";
import { WALLET_TOOL_NAMES } from "./tools";
import { zip, type ZipEntry } from "./zip";

export const PASS_MIME = "application/vnd.apple.pkpass";

const ICONS = ["icon.png", "icon@2x.png", "icon@3x.png"];
const NOT_SET_UP =
  "Wallet cards are not set up on this gateway: its owner must add a Pass Type ID certificate of their Apple developer account (NUO_WALLET_CERT_PATH, docs/nfc-wallet.md). Tell the user. Meanwhile, from iOS 27 on, they can make a card with a code themselves in the Wallet app, with Create a Pass.";

export interface WalletOptions {
  /** NUO_WALLET_CERT_PATH; without it the tool answers how to set it up. */
  certificatePath?: string;
}

export function walletOptionsFromEnv(env: Record<string, string | undefined> = process.env): WalletOptions {
  return { certificatePath: env.NUO_WALLET_CERT_PATH || undefined };
}

/** A name every file system takes, the title's letters kept. */
function fileName(title: string): string {
  return `${title.replace(/[^\p{L}\p{N} _-]+/gu, " ").replace(/\s+/g, " ").trim() || "card"}.pkpass`;
}

export class Wallet {
  constructor(
    private media: MediaStore,
    private o: WalletOptions = {},
  ) {}

  /** A signed `.pkpass`: the card's JSON and icons, the hash of each, and the signature of those hashes. */
  async create(args: Record<string, unknown>): Promise<{ title: string; id: string; bytes: Buffer }> {
    if (!this.o.certificatePath) throw new HttpError(503, NOT_SET_UP);
    try {
      const signer = await PassSigner.load(this.o.certificatePath);
      const draft = draftPass(args, signer.identity);
      const files: ZipEntry[] = [
        { name: "pass.json", data: Buffer.from(JSON.stringify(draft.json)) },
        ...(await Promise.all(ICONS.map(async (name) => ({ name, data: await Bun.file(new URL(`./assets/${name}`, import.meta.url)).bytes() })))),
      ];
      // SHA-1 is the format's own: Wallet reads no other hash here.
      const manifest = Buffer.from(JSON.stringify(Object.fromEntries(files.map((f) => [f.name, createHash("sha1").update(f.data).digest("hex")]))));
      const signature = await signer.sign(manifest);
      return { title: draft.title, id: draft.serialNumber, bytes: zip([...files, { name: "manifest.json", data: manifest }, { name: "signature", data: signature }]) };
    } catch (e) {
      if (e instanceof PassInputError) throw new HttpError(400, e.message);
      if (e instanceof WalletCertificateError) throw new HttpError(503, `Wallet cards cannot be made for now: ${e.message}. Tell the user.`);
      throw e;
    }
  }

  /** The tools of src/wallet/tools.ts; the answer is text the agent relays, card included. */
  async call(name: string, args: Record<string, unknown>): Promise<string> {
    if (!WALLET_TOOL_NAMES.has(name)) throw new HttpError(404, `unknown Wallet tool ${name}`);
    const pass = await this.create(args);
    const file = fileName(pass.title);
    const media = await this.media.saveBytes(PASS_MIME, pass.bytes, file);
    const card = { title: pass.title, name: file, mime: PASS_MIME, size: pass.bytes.length, url: `/api/media/${media}` };
    return `Card made. Copy this line as it is, alone on its line; the user taps it on their iPhone to add the card to Wallet:\n::artifact ${JSON.stringify(card)}\nIts id, to replace it later with a corrected one: ${pass.id}`;
  }
}
