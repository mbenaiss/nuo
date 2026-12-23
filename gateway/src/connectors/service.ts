import { chmodSync, closeSync, existsSync, fsyncSync, lstatSync, openSync, readFileSync, realpathSync, renameSync, rmSync, writeSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { basename, dirname, join } from "node:path";
import { HttpError } from "../bots/service";
import { t } from "../i18n/language";
import { deleteEntry, parseEnv, renderEnv, setEntry } from "../secrets/envfile";
import type { SignInView } from "../remote-mcp/service";
import { CONNECTORS, connectorById, isConnected, type ConnectorDef, type FieldFormat } from "./catalog";

export interface ConnectorsOptions {
  /** The gateway's env file (`~/nuo/config/env`, usually a link into ~/.secrets); without one the keys are read-only. */
  envFile?: string;
  /** The live environment: updated with every change, so a new key works without a restart. */
  env?: Record<string, string | undefined>;
  /** Rebuilds what reads these keys (trackers, trip sources, transcription, the Google client). */
  onChange?: (keys: string[]) => void;
  /** The Google OAuth client as the gateway runs it: its redirect URI may come from the booking address. */
  google?: () => { configured: boolean; redirectUri?: string };
}

export interface ConnectorView {
  id: string;
  symbol: string;
  title: string;
  summary: string;
  keyUrl: string;
  connected: boolean;
  fields: { key: string; label: string; help?: string; placeholder?: string; secret: boolean; optional: boolean; set: boolean }[];
  /** The address to list on Google's OAuth client, or to allow on a service the user signs in to. */
  redirectUri?: string;
  /** A service the user signs in to once it has its address; `connected` then says whether they are. */
  signIn?: SignInView;
}

export interface ConnectorsList {
  /** False when the gateway has no env file to write: the keys are then set on the machine. */
  editable: boolean;
  connectors: ConnectorView[];
}

const TOKEN = /^[A-Za-z0-9._+/=:-]{6,512}$/;

function checkValue(format: FieldFormat, value: string): string | undefined {
  if (format === "token") return TOKEN.test(value) ? undefined : t("connectors.invalidToken");
  try {
    const u = new URL(value);
    return u.protocol === "https:" && value.length <= 512 && !/[\s'"\\$`#]/.test(value) ? undefined : t("connectors.invalidUrl");
  } catch {
    return t("connectors.invalidUrl");
  }
}

/** The keys of the outside services, read from the live environment and written to the gateway's env file. */
export class Connectors {
  private env: Record<string, string | undefined>;

  constructor(private o: ConnectorsOptions = {}) {
    this.env = o.env ?? process.env;
  }

  get editable(): boolean {
    const p = this.o.envFile;
    if (!p) return false;
    try {
      return existsSync(p) && lstatSync(realpathSync(p)).isFile();
    } catch {
      return false;
    }
  }

  private view(c: ConnectorDef): ConnectorView {
    const google = c.id === "google" ? this.o.google?.() : undefined;
    return {
      id: c.id,
      symbol: c.symbol,
      title: t(c.title),
      summary: t(c.summary),
      keyUrl: c.keyUrl,
      connected: google ? google.configured : isConnected(c, this.env),
      fields: c.fields.map((f) => ({
        key: f.key,
        label: t(f.label),
        ...(f.help ? { help: t(f.help) } : {}),
        ...(f.placeholder ? { placeholder: f.placeholder } : {}),
        secret: f.secret,
        optional: !!f.optional,
        set: !!this.env[f.key]?.trim(),
      })),
      ...(google?.redirectUri ? { redirectUri: google.redirectUri } : {}),
    };
  }

  list(): ConnectorsList {
    return { editable: this.editable, connectors: CONNECTORS.map((c) => this.view(c)) };
  }

  get(id: string): ConnectorView {
    const c = connectorById(id);
    if (!c) throw new HttpError(404, t("connectors.unknown"));
    return this.view(c);
  }

  /**
   * Sets the fields given (`""` clears an optional one; a field left out keeps its value). Refused as a whole when one
   * value is wrong or a required field would stay empty.
   */
  save(id: string, values: unknown): ConnectorView {
    const c = connectorById(id);
    if (!c) throw new HttpError(404, t("connectors.unknown"));
    if (!values || typeof values !== "object" || Array.isArray(values)) throw new HttpError(400, t("connectors.valuesRequired"));
    const changes: Record<string, string> = {};
    for (const [key, raw] of Object.entries(values as Record<string, unknown>)) {
      const f = c.fields.find((x) => x.key === key);
      if (!f) throw new HttpError(400, t("connectors.unknownField", { key: key.slice(0, 64) }));
      if (typeof raw !== "string") throw new HttpError(400, t("connectors.valuesRequired"));
      const value = raw.trim();
      if (!value) {
        if (!f.optional) throw new HttpError(400, t("connectors.fieldRequired", { field: t(f.label) }));
      } else {
        const bad = checkValue(f.format, value);
        if (bad) throw new HttpError(400, `${t(f.label)}: ${bad}`);
      }
      changes[key] = value;
    }
    if (!Object.keys(changes).length) throw new HttpError(400, t("connectors.valuesRequired"));
    const after = { ...this.env, ...changes };
    const missing = c.fields.find((f) => !f.optional && !after[f.key]?.trim());
    if (missing) throw new HttpError(400, t("connectors.fieldRequired", { field: t(missing.label) }));
    this.write(changes);
    return this.view(c);
  }

  /** Removes every key of the connector. */
  clear(id: string): ConnectorView {
    const c = connectorById(id);
    if (!c) throw new HttpError(404, t("connectors.unknown"));
    this.write(Object.fromEntries(c.fields.map((f) => [f.key, ""])));
    return this.view(c);
  }

  /**
   * Replaces the env file through a temporary file in its own folder (its permissions kept, 600 at most), then the
   * live environment: a service reading the file never sees half of it, and the gateway uses the key at once.
   */
  private write(changes: Record<string, string>) {
    if (!this.editable) throw new HttpError(409, t("connectors.notEditable"));
    const path = realpathSync(this.o.envFile!);
    let doc = parseEnv(readFileSync(path, "utf8"));
    for (const [key, value] of Object.entries(changes)) doc = value ? setEntry(doc, key, value) : deleteEntry(doc, key);
    const mode = lstatSync(path).mode & 0o600;
    const tmp = join(dirname(path), `.${basename(path)}.${randomBytes(6).toString("hex")}.tmp`);
    const fd = openSync(tmp, "wx", mode || 0o600);
    try {
      writeSync(fd, renderEnv(doc));
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    try {
      chmodSync(tmp, mode || 0o600);
      renameSync(tmp, path);
    } catch (e) {
      rmSync(tmp, { force: true });
      throw e;
    }
    for (const [key, value] of Object.entries(changes)) {
      if (value) this.env[key] = value;
      else delete this.env[key];
    }
    try {
      this.o.onChange?.(Object.keys(changes));
    } catch (e) {
      console.error(`[connectors] applying ${Object.keys(changes).join(", ")} failed: ${(e as Error)?.message ?? e}`);
    }
  }
}

export { CONNECTORS };
