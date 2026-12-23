import type { MessageKey } from "../i18n/messages";

/**
 * The outside services the apps connect from their « Connecteurs » screen: each needs a key (or an OAuth client)
 * that lives in the gateway's env file. Only services a person signs up to with a few clicks are here; the gateway's
 * own plumbing (network, Cloudflare, push, booking pages) stays in `nuo setup`.
 */

export type FieldFormat = "token" | "url";

export interface ConnectorField {
  key: string;
  label: MessageKey;
  help?: MessageKey;
  placeholder?: string;
  /** Typed in a secure field and never sent back: the app only learns whether it is set. */
  secret: boolean;
  optional?: boolean;
  format: FieldFormat;
}

export interface ConnectorDef {
  id: string;
  /** SF Symbol the apps draw. */
  symbol: string;
  title: MessageKey;
  summary: MessageKey;
  /** Where to get the key, opened from the app; empty when there is none to get. */
  keyUrl: string;
  fields: ConnectorField[];
  /** All the required fields set; a connector of optional fields only needs one of them. */
  connected?: (env: Record<string, string | undefined>) => boolean;
}

const token = (key: string, label: MessageKey, help?: MessageKey, extra: Partial<ConnectorField> = {}): ConnectorField => ({ key, label, help, secret: true, format: "token", ...extra });

export const CONNECTORS: ConnectorDef[] = [
  {
    id: "google",
    symbol: "envelope.badge",
    title: "connectors.google.title",
    summary: "connectors.google.summary",
    keyUrl: "https://console.cloud.google.com/apis/credentials",
    fields: [
      { key: "GOOGLE_OAUTH_CLIENT_ID", label: "connectors.google.clientId", placeholder: "1234-abc.apps.googleusercontent.com", secret: false, format: "token" },
      token("GOOGLE_OAUTH_CLIENT_SECRET", "connectors.google.clientSecret"),
      { key: "GOOGLE_OAUTH_REDIRECT_URI", label: "connectors.google.redirectUri", help: "connectors.google.redirectUriHelp", placeholder: "https://…/oauth/google/callback", secret: false, optional: true, format: "url" },
    ],
  },
  {
    id: "transcription",
    symbol: "waveform",
    title: "connectors.transcription.title",
    summary: "connectors.transcription.summary",
    keyUrl: "https://elevenlabs.io/app/settings/api-keys",
    fields: [token("NUO_ELEVENLABS_API_KEY", "connectors.transcription.key", "connectors.transcription.keyHelp")],
  },
  {
    id: "flights",
    symbol: "airplane",
    title: "connectors.flights.title",
    summary: "connectors.flights.summary",
    keyUrl: "https://rapidapi.com/aedbx-aedbx/api/aerodatabox",
    fields: [token("NUO_AERODATABOX_KEY", "connectors.flights.key", "connectors.flights.keyHelp")],
  },
  {
    id: "trains",
    symbol: "tram.fill",
    title: "connectors.trains.title",
    summary: "connectors.trains.summary",
    keyUrl: "https://numerique.sncf.com/startup/api/token-developpeur/",
    fields: [token("NUO_SNCF_API_KEY", "connectors.trains.key", "connectors.trains.keyHelp")],
  },
  {
    id: "parcels",
    symbol: "shippingbox",
    title: "connectors.parcels.title",
    summary: "connectors.parcels.summary",
    keyUrl: "https://dashboard.ship24.com/integrations/api-keys",
    fields: [
      token("NUO_SHIP24_API_KEY", "connectors.parcels.ship24", "connectors.parcels.ship24Help", { optional: true }),
      token("NUO_SEVENTEENTRACK_API_KEY", "connectors.parcels.seventeenTrack", "connectors.parcels.seventeenTrackHelp", { optional: true }),
    ],
  },
  {
    id: "cosmetics",
    symbol: "drop",
    title: "connectors.cosmetics.title",
    summary: "connectors.cosmetics.summary",
    keyUrl: "https://inciapi.com/dashboard/api-keys",
    fields: [token("NUO_INCIAPI_KEY", "connectors.cosmetics.key")],
  },
  {
    id: "vigie",
    symbol: "chart.bar.xaxis",
    title: "connectors.vigie.title",
    summary: "connectors.vigie.summary",
    keyUrl: "",
    fields: [{ key: "NUO_VIGIE_URL", label: "connectors.vigie.url", help: "connectors.vigie.urlHelp", placeholder: "https://vigie.example.com", secret: false, format: "url" }],
  },
];

export const connectorById = (id: string) => CONNECTORS.find((c) => c.id === id);

export function isConnected(c: ConnectorDef, env: Record<string, string | undefined>): boolean {
  if (c.connected) return c.connected(env);
  const set = (f: ConnectorField) => !!env[f.key]?.trim();
  const required = c.fields.filter((f) => !f.optional);
  return required.length ? required.every(set) : c.fields.some(set);
}

/** Every key the apps may write: nothing else of the env file is reachable through them. */
export const CONNECTOR_KEYS: ReadonlySet<string> = new Set(CONNECTORS.flatMap((c) => c.fields.map((f) => f.key)));
