import { existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { tr } from "./tui";

/** The optional features of deploy/nuo.env.example, as the setup asks for them: what each needs, and when it is on. */

export type Field = {
  key: string;
  label: string;
  help?: string;
  placeholder?: string;
  secret?: boolean;
  optional?: boolean;
  /** Filled without asking when empty (a random shared secret). */
  generate?: () => string;
  validate?: (v: string) => string | undefined;
};

export type Group = "services" | "google" | "advanced";

export type Feature = {
  id: string;
  title: string;
  /** The family it is listed under in `nuo features`; none for internet access, which has its own entry. */
  group?: Group;
  summary: string;
  docs: string;
  fields: Field[];
  /** Keys cleared when the feature is turned off; defaults to the fields' keys. */
  keys?: string[];
  /** Set as is when the feature is turned on. */
  fixed?: Record<string, string>;
  enabled: (env: Record<string, string>) => boolean;
  /** What already works with nothing set, shown instead of "off": the key only adds to it. */
  without?: string;
  /** Why it cannot be turned on yet, or undefined. */
  blocked?: (env: Record<string, string>) => string | undefined;
};

const HOST = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

export const valid = {
  host: (v: string) => (HOST.test(v) ? undefined : tr("a host name, e.g. nuo.example.com", "un nom d'hôte, par ex. nuo.example.com")),
  hosts: (v: string) => (v.split(",").every((h) => HOST.test(h.trim())) ? undefined : tr("host names separated by commas", "des noms d'hôte séparés par des virgules")),
  https: (v: string) => {
    try {
      const u = new URL(v);
      return u.protocol === "https:" && !u.pathname.replace(/\/$/, "") ? undefined : tr("an https:// address with no path", "une adresse https:// sans chemin");
    } catch {
      return tr("an https:// address", "une adresse https://");
    }
  },
  url: (v: string) => {
    try {
      new URL(v);
      return undefined;
    } catch {
      return tr("a full address, https://…", "une adresse complète, https://…");
    }
  },
  file: (v: string) => (existsSync(v.replace(/^~(?=\/)/, process.env.HOME ?? "~")) ? undefined : tr("no such file on this machine", "ce fichier n'existe pas sur cette machine")),
  emails: (v: string) => (v.split(",").every((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e.trim())) ? undefined : tr("addresses separated by commas", "des adresses séparées par des virgules")),
  languages: (v: string) => (v.split(",").every((t) => /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(t.trim())) ? undefined : tr("language tags, e.g. fr or en-GB,fr", "des codes de langue, par ex. fr ou en-GB,fr")),
  token: (v: string) => (/^[A-Za-z0-9._~+/=:-]{6,}$/.test(v) ? undefined : tr("letters, digits and . _ - + / = only", "lettres, chiffres et . _ - + / = seulement")),
  ip: (v: string) =>
    v.split(",").every((a) => /^(\d{1,3}(\.\d{1,3}){3}|[0-9a-f:]+)$/i.test(a.trim())) ? undefined : tr("IP addresses separated by commas", "des adresses IP séparées par des virgules"),
};

const set = (env: Record<string, string>, ...keys: string[]) => keys.every((k) => !!env[k]);
const any = (env: Record<string, string>, ...keys: string[]) => keys.some((k) => !!env[k]);

/** Keys of the Internet access (Cloudflare), set by its own wizard. */
export const INTERNET_KEYS = ["NUO_PUBLIC_URL", "NUO_TUNNEL_SOURCES", "NUO_CF_ACCESS_CLIENT_ID", "NUO_CF_ACCESS_CLIENT_SECRET", "NUO_CF_ACCESS_TEAM", "NUO_CF_ACCESS_AUD"];

/** The families of `nuo features`, in order. */
export function groups(): { id: Group; title: string; hint: string }[] {
  return [
    { id: "services", title: tr("Services", "Services"), hint: tr("a key to paste: dictation, live parcel and trip status, cosmetics", "une clé à coller : dictée, statut en direct des colis et voyages, cosmétiques") },
    { id: "google", title: tr("Google and appointments", "Google et rendez-vous"), hint: tr("calendar, mail, booking pages", "agenda, mails, pages de rendez-vous") },
    { id: "advanced", title: tr("Advanced", "Avancé"), hint: tr("own Apple keys, webhooks, public links, language, terminals", "clés Apple, webhooks, liens publics, langue, terminaux") },
  ];
}

export function features(): Feature[] {
  return [
    {
      id: "internet",
      title: tr("Access from the internet (Cloudflare)", "Accès depuis Internet (Cloudflare)"),
      summary: tr(
        "The apps reach the gateway away from home through a Cloudflare Tunnel, behind Cloudflare Access. No port opened on your router.",
        "Les apps joignent la passerelle hors de chez vous par un tunnel Cloudflare, derrière Cloudflare Access. Aucun port ouvert sur la box.",
      ),
      docs: "docs/install.md#network",
      fields: [],
      keys: INTERNET_KEYS,
      enabled: (env) => !!env.NUO_PUBLIC_URL,
    },
    {
      id: "transcription",
      without: tr("dictation on the device", "dictée sur l'appareil"),
      group: "services",
      title: tr("Dictation and meetings on the gateway (ElevenLabs)", "Dictée et réunions sur la passerelle (ElevenLabs)"),
      summary: tr("Speech to text on the gateway; without it the apps transcribe on the device only.", "La voix en texte sur la passerelle ; sans elle, les apps transcrivent seulement sur l'appareil."),
      docs: "docs/protocol.md",
      fields: [{ key: "NUO_ELEVENLABS_API_KEY", label: tr("ElevenLabs API key", "Clé API ElevenLabs"), help: tr("elevenlabs.io → Developers → API keys, with Speech to Text access.", "elevenlabs.io → Developers → API keys, avec l'accès Speech to Text."), secret: true, validate: valid.token }],
      enabled: (env) => !!env.NUO_ELEVENLABS_API_KEY,
    },
    {
      id: "google",
      group: "google",
      title: tr("Google accounts (calendar, mail)", "Comptes Google (agenda, mails)"),
      summary: tr("Connect Google accounts from the app. Needs a « Web application » OAuth client of a Google Cloud project.", "Connecter des comptes Google depuis l'app. Il faut un client OAuth « Application Web » d'un projet Google Cloud."),
      docs: "docs/protocol.md",
      fields: [
        { key: "GOOGLE_OAUTH_CLIENT_ID", label: "Client ID", placeholder: "1234-abc.apps.googleusercontent.com", validate: valid.token },
        { key: "GOOGLE_OAUTH_CLIENT_SECRET", label: "Client secret", secret: true, validate: valid.token },
        {
          key: "GOOGLE_OAUTH_REDIRECT_URI",
          label: tr("Redirect URI", "URI de redirection"),
          help: tr("Leave empty for <booking address>/oauth/google/callback. It must be listed on the client, character for character.", "Vide : <adresse de réservation>/oauth/google/callback. Elle doit figurer sur le client, au caractère près."),
          optional: true,
          validate: valid.url,
        },
      ],
      enabled: (env) => set(env, "GOOGLE_OAUTH_CLIENT_ID", "GOOGLE_OAUTH_CLIENT_SECRET"),
    },
    {
      id: "booking",
      group: "google",
      title: tr("Public booking pages", "Pages de prise de rendez-vous publiques"),
      summary: tr("Guests book a slot in your calendar on a public host name, outside Cloudflare Access.", "Vos invités réservent un créneau dans votre agenda sur un nom d'hôte public, hors Cloudflare Access."),
      docs: "docs/calendar.md",
      fields: [
        { key: "NUO_BOOKING_HOSTS", label: tr("Booking host name", "Nom d'hôte des réservations"), placeholder: "rdv.example.com", validate: valid.hosts },
        { key: "NUO_BOOKING_OWNER", label: tr("Name shown to guests", "Nom affiché aux invités"), placeholder: "Alex Martin" },
        { key: "NUO_TURNSTILE_SITEKEY", label: tr("Turnstile site key (anti-bot)", "Clé de site Turnstile (anti-robots)"), optional: true, validate: valid.token },
        { key: "NUO_TURNSTILE_SECRET", label: tr("Turnstile secret", "Secret Turnstile"), optional: true, secret: true, validate: valid.token },
        { key: "NUO_LEGAL_CONTACT", label: tr("Contact address on the legal pages", "Adresse de contact des pages légales"), optional: true },
      ],
      enabled: (env) => !!env.NUO_BOOKING_HOSTS,
    },
    {
      id: "parcels",
      without: tr("parcels found, La Poste live", "colis trouvés, La Poste en direct"),
      group: "services",
      title: tr("Live parcel status (beyond La Poste)", "Colis : statut en direct (hors La Poste)"),
      summary: tr("Parcels are found on their own (scans, mails) and La Poste is tracked without a key. Ship24 or 17TRACK give the live status of the other carriers.", "Les colis sont trouvés tout seuls (scans, mails) et La Poste est suivie sans clé. Ship24 ou 17TRACK donnent le statut en direct des autres transporteurs."),
      docs: "docs/protocol.md",
      fields: [
        { key: "NUO_SHIP24_API_KEY", label: tr("Ship24 key", "Clé Ship24"), help: "dashboard.ship24.com", optional: true, secret: true, validate: valid.token },
        { key: "NUO_SEVENTEENTRACK_API_KEY", label: tr("17TRACK key", "Clé 17TRACK"), help: "api.17track.net", optional: true, secret: true, validate: valid.token },
        { key: "NUO_LAPOSTE_OKAPI_KEY", label: tr("La Poste Okapi key", "Clé Okapi La Poste"), help: "developer.laposte.fr", optional: true, secret: true, validate: valid.token },
      ],
      enabled: (env) => any(env, "NUO_SHIP24_API_KEY", "NUO_SEVENTEENTRACK_API_KEY", "NUO_LAPOSTE_OKAPI_KEY"),
    },
    {
      id: "travel",
      without: tr("trips found, scheduled times", "voyages trouvés, horaires prévus"),
      group: "services",
      title: tr("Flights and trains: live status", "Vols et trains : statut en direct"),
      summary: tr("Trips are found in your mails on their own and keep their scheduled times. A key adds the live status: delays, gate, platform.", "Les voyages sont trouvés tout seuls dans vos mails et gardent leurs horaires prévus. Une clé ajoute le statut en direct : retards, porte, voie."),
      docs: "docs/travel.md",
      fields: [
        { key: "NUO_AERODATABOX_KEY", label: tr("AeroDataBox key (flights)", "Clé AeroDataBox (vols)"), help: "rapidapi.com → AeroDataBox", optional: true, secret: true, validate: valid.token },
        { key: "NUO_SNCF_API_KEY", label: tr("SNCF key (trains)", "Clé SNCF (trains)"), help: "numerique.sncf.com/startup/api", optional: true, secret: true, validate: valid.token },
      ],
      enabled: (env) => any(env, "NUO_AERODATABOX_KEY", "NUO_SNCF_API_KEY"),
    },
    {
      id: "push",
      without: tr("through the App Store app", "via l'app de l'App Store"),
      group: "advanced",
      title: tr("Push with your own Apple key", "Notifications avec votre propre clé Apple"),
      summary: tr(
        "Only for apps you sign yourself. The App Store apps already get their notifications through the relay, with nothing to set.",
        "Seulement pour des apps que vous signez vous-même. Les apps de l'App Store reçoivent déjà leurs notifications par le relais, sans réglage.",
      ),
      docs: "docs/push-relay.md",
      fields: [
        { key: "APNS_KEY_PATH", label: tr("Path of the .p8 key", "Chemin de la clé .p8"), placeholder: "~/nuo/config/apns.p8", validate: valid.file },
        { key: "APNS_KEY_ID", label: "Key ID", validate: valid.token },
        { key: "APNS_TEAM_ID", label: "Team ID", validate: valid.token },
        { key: "APNS_TOPIC", label: tr("Bundle id of the app", "Bundle id de l'app"), placeholder: "com.example.nuo", validate: valid.token },
      ],
      enabled: (env) => set(env, "APNS_KEY_PATH", "APNS_KEY_ID", "APNS_TEAM_ID", "APNS_TOPIC"),
    },
    {
      id: "mail",
      group: "advanced",
      title: tr("Webhooks and the bots' mail addresses", "Webhooks et adresses mail des bots"),
      summary: tr("Wake bots from outside: a webhook URL each, and <bot>@your-domain through Cloudflare Email Routing.", "Réveiller les bots depuis l'extérieur : une URL de webhook chacun, et <bot>@votre-domaine par Cloudflare Email Routing."),
      docs: "deploy/mail-worker/README.md",
      fields: [
        { key: "NUO_HOOKS_HOSTS", label: tr("Hooks host name", "Nom d'hôte des webhooks"), placeholder: "hooks.example.com", validate: valid.hosts },
        { key: "NUO_MAIL_DOMAIN", label: tr("Domain of the bots' addresses (not your own)", "Domaine des adresses des bots (pas le vôtre)"), placeholder: "bots.example.com", optional: true, validate: valid.host },
        { key: "NUO_OWNER_EMAILS", label: tr("Your own addresses", "Vos propres adresses"), placeholder: "alex@example.com", optional: true, validate: valid.emails },
        { key: "NUO_MAIL_SECRET", label: tr("Secret shared with the mail Worker", "Secret partagé avec le Worker mail"), secret: true, generate: () => randomBytes(32).toString("base64url") },
      ],
      enabled: (env) => !!env.NUO_HOOKS_HOSTS,
    },
    {
      id: "wallet",
      group: "advanced",
      title: tr("Apple Wallet cards", "Cartes Apple Wallet"),
      summary: tr("Bots make cards for Apple Wallet. Needs a Pass Type ID certificate.", "Les bots créent des cartes pour Apple Wallet. Il faut un certificat Pass Type ID."),
      docs: "docs/nfc-wallet.md",
      fields: [{ key: "NUO_WALLET_CERT_PATH", label: tr("Path of the PEM file", "Chemin du fichier PEM"), validate: valid.file }],
      enabled: (env) => !!env.NUO_WALLET_CERT_PATH,
    },
    {
      id: "drop",
      group: "advanced",
      title: tr("Public links to documents", "Liens publics vers des documents"),
      summary: tr("Share a document with a link, through a drop instance.", "Partager un document par un lien, via une instance drop."),
      docs: "docs/data.md",
      fields: [
        { key: "NUO_DROP_URL", label: tr("drop address", "Adresse de drop"), placeholder: "https://drop.example.com", validate: valid.https },
        { key: "NUO_DROP_API_KEY", label: tr("drop API key", "Clé API drop"), secret: true, validate: valid.token },
      ],
      enabled: (env) => set(env, "NUO_DROP_URL", "NUO_DROP_API_KEY"),
    },
    {
      id: "cosmetics",
      without: tr("Open Beauty Facts", "Open Beauty Facts"),
      group: "services",
      title: tr("Cosmetics: more products (INCI API)", "Cosmétiques : plus de produits (INCI API)"),
      summary: tr("More products found when scanning cosmetics.", "Plus de produits reconnus au scan des cosmétiques."),
      docs: "deploy/nuo.env.example",
      fields: [{ key: "NUO_INCIAPI_KEY", label: tr("INCI API key", "Clé INCI API"), help: "inciapi.com/dashboard/api-keys", secret: true, validate: valid.token }],
      enabled: (env) => !!env.NUO_INCIAPI_KEY,
    },
    {
      id: "terminal",
      group: "advanced",
      title: tr("Terminals from the internet", "Terminaux depuis Internet"),
      summary: tr("The apps open your computers' terminals away from home too, each time with Face ID.", "Les apps ouvrent les terminaux de vos ordinateurs hors de chez vous aussi, à chaque fois avec Face ID."),
      docs: "docs/companion.md",
      fields: [],
      fixed: { NUO_TERMINAL_REMOTE: "1" },
      keys: ["NUO_TERMINAL_REMOTE"],
      enabled: (env) => env.NUO_TERMINAL_REMOTE === "1",
      blocked: (env) =>
        set(env, "NUO_CF_ACCESS_TEAM", "NUO_CF_ACCESS_AUD") ? undefined : tr("needs the Cloudflare Access check (internet access first)", "demande la vérification Cloudflare Access (accès Internet d'abord)"),
    },
    {
      id: "language",
      without: tr("follows the apps", "suit les apps"),
      group: "advanced",
      title: tr("Language", "Langue"),
      summary: tr("The gateway's texts and the bots' language when you wrote nothing. Empty: follow the apps.", "Les textes de la passerelle et la langue des bots quand vous n'avez rien écrit. Vide : suivre les apps."),
      docs: "docs/protocol.md",
      fields: [{ key: "NUO_LANGUAGE", label: tr("Languages", "Langues"), placeholder: "fr", validate: valid.languages }],
      enabled: (env) => !!env.NUO_LANGUAGE,
    },
  ];
}

export const featureKeys = (f: Feature) => f.keys ?? [...f.fields.map((x) => x.key), ...Object.keys(f.fixed ?? {})];

/** The values that turn a feature off. */
export const cleared = (f: Feature): Record<string, string> => Object.fromEntries(featureKeys(f).map((k) => [k, ""]));
