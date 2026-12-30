import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync } from "node:fs";
import { hostname } from "node:os";
import { join } from "node:path";
import { moveClaudeProject } from "../agents/claude";
import { forcedLanguages, languageName, t } from "../i18n/language";
import { findBinary, type AgentHost } from "../agents/host";
import { lightpandaMcp, type McpServerSpec } from "../agents/types";
import { AuthService, type NetworkInfo } from "../auth/service";
import { FINANCE_COLLECTIONS, type PolicyLookups } from "../auth/policy";
import { ToolCatalog } from "../bots/catalog";
import { BotService, HttpError } from "../bots/service";
import { BrowserManager, type BrowserOptions } from "../browser/manager";
import { PROFILE_BROWSER_DIR, writeAgentGatewayEnv } from "../browser/profile";
import { runner as codeRunner } from "../code/run";
import { CodeProjects } from "../code/service";
import { Companions, type CompanionOptions } from "../companion/service";
import { Terminals } from "../companion/terminals";
import { createCalendarServices, type CalendarOptions, type CalendarServices } from "../calendar/service";
import { createDataServices, type DataOptions, type DataServices } from "../data/service";
import { DeviceBridge, type BridgeOptions } from "../device/bridge";
import { GoogleAccounts } from "../google/accounts";
import { GogDrafts } from "../google/gog";
import { GoogleTools } from "../google/api";
import { spawnRunner } from "../calendar/google";
import type { GoogleOAuth } from "../google/oauth";
import type { MachineToolSource } from "../machine/discovery";
import type { Layout } from "../paths";
import type { Pusher } from "../push/apns";
import { QuietHours, quietPusher } from "../push/quiet";
import { recordingPusher } from "../push/recording";
import { Hub } from "../runner/hub";
import { DEFAULT_RUNNER_OPTIONS, Runner, type NuoEndpoint, type RunnerOptions } from "../runner/runner";
import { AgentDirectory, type Runtimes } from "../runner/runtimes";
import type { CommandSpawner } from "../scheduler/command";
import { Scheduler, type SchedulerOptions } from "../scheduler/scheduler";
import { SecretMask } from "../secrets/mask";
import { SecretStore, type SecretsOptions } from "../secrets/store";
import type { Connectors } from "../connectors/service";
import { RemoteServices } from "../remote-mcp/service";
import { createScanServices, type ScanOptions, type ScanServices } from "../scan/service";
import { TrackerChain } from "../scan/tracking";
import { Wallet, type WalletOptions } from "../wallet/service";
import { HomeWidgets } from "../widgets/service";
import { CarLog } from "../car/log";
import { HealthInsights } from "../health/service";
import { healthWatchGate, healthWatchNudge } from "../scheduler/health-watch";
import { Panorama } from "../panorama/service";
import { crossWatchGate } from "../scheduler/cross-watch";
import { parseAt } from "../mcp/nuo-server";
import { Muscu, type MuscuOptions } from "../muscu/service";
import { Goals } from "../goals/service";
import { ArticleReviews, isShop, type Judge } from "../articles/reviews";
import { readArticle, ShopWindow } from "../style/browse";
import { IdeaChats } from "../ideas/chats";
import type { FinderDeps } from "../ideas/finder";
import { Wardrobe } from "../wardrobe/service";
import { Favorites } from "../favorites/service";
import { PostModel } from "../ideas/model";
import { PostReader, type Post } from "../ideas/reader";
import { Ideas } from "../ideas/service";
import { isGoalFollowUpTask, syncGoalFollowUps } from "../goals/followup";
import type { ProfileTranscriptions, TranscriptionService } from "../transcription/service";
import { LatencyRecorder } from "../metrics/latency";
import { WakeService, type WakeConfig } from "../hooks/service";
import { Projects } from "../projects/service";
import { Threads } from "../threads/service";
import { TitleWriter } from "../threads/titles";
import { openDb } from "../store/db";
import { MediaStore } from "../store/media";
import { head } from "../text";
import { LogoStore } from "../bots/logo";
import { Store } from "../store/store";
import { OWNER, type Profile } from "./registry";

export interface StackOptions {
  profile: Profile;
  runtimes: Runtimes;
  pusher: Pusher;
  nonces: Map<string, number>;
  authKey?: Buffer;
  authNow?: () => number;
  networkInfo?: NetworkInfo;
  /** The owner's comes from NUO_LOCAL_TOKEN; other profiles get a random one per start, only known to their agents. */
  localToken?: string;
  runner?: Partial<RunnerOptions>;
  machine?: MachineToolSource;
  scheduler?: SchedulerOptions;
  /** Owner only: where Claude Code keeps its sessions (bot folder moves). */
  claudeConfigDir?: string;
  data?: DataOptions;
  /** Owner only: Google calendars and the public booking host stay the owner's. */
  calendar?: CalendarOptions;
  /** The owner's browser always exists; another profile gets its own only with these (run as its Linux user). */
  browser?: BrowserOptions;
  /** Owner only: their other computers and the terminals of the app. */
  companions?: CompanionOptions;
  /** Who runs this profile's agent processes and command tasks. */
  host?: AgentHost;
  commandSpawner?: CommandSpawner;
  commandsAllowed?: () => boolean;
  /** The gateway's Google client; each profile keeps its own accounts and tokens. */
  google?: { oauth: GoogleOAuth; sharedElsewhere?: (email: string, profileId: string) => boolean };
  device?: BridgeOptions;
  /** Owner only: the secret files of the gateway's machine user. */
  secrets?: SecretsOptions;
  /** The outside services' keys (gateway-wide): every profile sees them, the owner's devices change them. */
  connectors?: Connectors;
  /** The services the user signs in to: their addresses (the live environment) and the agents' bridge to them. */
  remote?: { env: Record<string, string | undefined>; bridge?: { command: string; args: string[] }; fetch?: typeof fetch };
  /** Parcel tracking keys and product bases; every profile shares the gateway's tracking keys. */
  scan?: Partial<ScanOptions>;
  wallet?: WalletOptions;
  transcription?: TranscriptionService;
  /** Owner only: the fitness coach's database and chrono folder behind the Muscu screen. */
  muscu?: MuscuOptions;
  /** Tests give the posts themselves, and drive the reading by hand. */
  ideas?: { read?: (url: string) => Promise<Post>; ask?: (prompt: string) => Promise<string>; finder?: FinderDeps; now?: () => number; autoStart?: boolean };
  /** Webhook URLs, the bots' mail domain and the owner's own addresses (src/hooks/). */
  wake?: WakeConfig;
}

const QUIET_RELEASE_MS = 30_000;
/** What an opinion on an article is told of the user: characters of the stylist's notes, and garments. */
const TASTES = 4000;
const CLOTHES = 80;
/** Searching the shops for a whole outfit takes many queries. */
const SEARCH_MS = 8 * 60_000;

const NO_MACHINE_TOOLS: MachineToolSource = { list: async () => [] };

/** Folders the profile's agent user must never read: its own database, documents and secrets are reached through the gateway. */
const PRIVATE_DIRS = ["data", "docs", "dashboards", "memory", "browser", "config"] as const;

/**
 * Every service of one profile, on its own databases and folders: nothing here can reach another profile's
 * data, which is what makes the isolation hold by construction (no profile filter to forget in a query).
 */
export class ProfileStack {
  readonly id: string;
  readonly owner: boolean;
  readonly store: Store;
  readonly catalog: ToolCatalog;
  readonly agents: AgentDirectory;
  readonly bots: BotService;
  readonly media: MediaStore;
  readonly logos: LogoStore;
  readonly hub = new Hub();
  readonly latency: LatencyRecorder;
  readonly machine: MachineToolSource;
  readonly runner: Runner;
  readonly threads: Threads;
  readonly projects: Projects;
  readonly auth: AuthService;
  readonly scheduler: Scheduler;
  readonly data: DataServices;
  readonly calendar: CalendarServices;
  readonly browser?: BrowserManager;
  readonly companions?: Companions;
  readonly terminals?: Terminals;
  readonly terminalsRemote: boolean;
  readonly code?: CodeProjects;
  readonly google?: GoogleAccounts;
  readonly gogDrafts?: GogDrafts;
  readonly device: DeviceBridge;
  readonly secrets?: SecretStore;
  readonly connectors?: Connectors;
  readonly remote: RemoteServices;
  readonly scan: ScanServices;
  readonly wallet: Wallet;
  readonly homeWidgets: HomeWidgets;
  readonly car: CarLog;
  readonly healthInsights: HealthInsights;
  readonly panorama: Panorama;
  readonly healthNudge: () => void;
  readonly muscu?: Muscu;
  readonly goals: Goals;
  readonly wardrobe: Wardrobe;
  readonly favorites: Favorites;
  readonly ideas: Ideas;
  readonly ideaChats: IdeaChats;
  private postModel: PostModel;
  readonly articles?: ArticleReviews;
  readonly transcription?: ProfileTranscriptions;
  readonly wake: WakeService;
  readonly localToken: string;
  readonly lookups: PolicyLookups;
  readonly host?: AgentHost;
  readonly pusher: Pusher;
  readonly quiet: QuietHours;
  private quietTimer?: ReturnType<typeof setInterval>;
  profile: Profile;

  constructor(readonly layout: Layout, private o: StackOptions) {
    this.profile = o.profile;
    this.id = o.profile.id;
    this.owner = this.id === OWNER;
    this.host = o.host;
    prepareTree(layout, this.owner);
    this.store = new Store(openDb(layout.data), forcedLanguages(this.id));
    this.quiet = new QuietHours(this.store, o.pusher, o.scheduler?.now);
    this.pusher = recordingPusher(quietPusher(o.pusher, this.quiet), this.store, this.hub);
    this.latency = new LatencyRecorder(this.store);
    this.latency.attach(this.hub);
    this.remote = new RemoteServices({
      env: o.remote?.env ?? {},
      bridge: o.remote?.bridge,
      fetch: o.remote?.fetch,
      meta: { get: (k) => this.store.getMeta(k), set: (k, v) => this.store.setMeta(k, v) },
      authKey: o.authKey,
      now: o.authNow,
      audit: (type, ok, info) => this.auth.event(type, ok, info),
      ended: (service) => {
        const lang = this.store.uiLanguage();
        this.alert(t("connectors.signIn.endedTitle", { service: service.name }, lang), t("connectors.signIn.endedBody", { service: service.name }, lang));
      },
    });
    this.catalog = new ToolCatalog(join(layout.config, "tools.json"), this.remote);
    this.agents = new AgentDirectory(o.runtimes);
    if (this.owner || o.browser) {
      this.browser = new BrowserManager(o.browser, (r) => {
        const lang = this.store.uiLanguage();
        const title = t("browser.loginNeeded", { site: r.site }, lang);
        const body = t("browser.loginNeededBody", {}, lang);
        this.hub.broadcast({ type: "notification", title, body, ...(r.botId ? { botId: r.botId } : {}) });
        for (const dev of this.store.devices()) void this.pusher.send(dev, { title, body, category: "nuo.browser", url: "nuo://browser", destination: { kind: "browser" } }).catch(() => {});
      });
    }
    // The owner's comes from the host; another profile's from /srv/nuo/runtime (src/profiles/runtime.ts), through o.runner.
    const browserMcp = o.runner && "browserMcp" in o.runner ? o.runner.browserMcp : this.owner ? ownerBrowserMcp() : undefined;
    const lightpanda = browserMcp ? { lightpanda: true } : {};
    const browserAccess = !this.browser
      ? undefined
      : this.owner
        ? { cli: `bun run ${layout.nuo}/app/src/cli.ts`, endpoint: this.browser.endpoint, profileDir: join(layout.browser, "profile"), ...lightpanda }
        : { cli: "nuo-browser", endpoint: this.browser.endpoint, profileDir: join(layout.agentHome, PROFILE_BROWSER_DIR, "profile"), ...lightpanda };
    if (this.owner) {
      this.companions = new Companions(
        {
          db: this.store.db,
          audit: (type, ok, info) => this.auth.event(type, ok, info),
          paired: (name) => {
            const lang = this.store.uiLanguage();
            this.alert(t("companion.pairedTitle", {}, lang), t("companion.paired", { name }, lang));
          },
          loginNeeded: (mac) => (r) => {
            const lang = this.store.uiLanguage();
            const title = t("browser.loginNeeded", { site: r.site }, lang);
            const body = t("companion.loginNeededBody", { name: mac.name }, lang);
            this.hub.broadcast({ type: "notification", title, body, ...(r.botId ? { botId: r.botId } : {}) });
            const destination = { kind: "browser", id: mac.id } as const;
            for (const dev of this.store.devices()) void this.pusher.send(dev, { title, body, category: "nuo.browser", url: "nuo://browser", destination }).catch(() => {});
          },
          changed: () => void this.bots.refreshInstructions(),
        },
        o.companions,
      );
      const gatewayName = () => hostname().split(".")[0]!;
      this.code = new CodeProjects(this.store.db, this.companions, gatewayName, codeRunner(this.companions), `bun run ${layout.nuo}/app/src/cli.ts`);
      this.terminals = new Terminals(this.companions, gatewayName, {
        command: o.companions?.shell,
        deviceExists: (id) => this.store.devices().some((d) => d.id === id),
      });
    }
    this.terminalsRemote = o.companions?.terminalsRemote ?? false;
    const companions = this.companions;
    const macs = companions ? { cli: `bun run ${layout.nuo}/app/src/cli.ts`, list: () => companions.list() } : undefined;
    this.media = new MediaStore(join(layout.data, "media"));
    this.logos = new LogoStore(this.media);
    this.bots = new BotService(this.store, this.catalog, this.agents, layout, !this.owner, browserAccess, macs, this.owner ? `bun run ${layout.nuo}/app/src/parts/cli.ts` : "nuo-part", this.owner ? `bun run ${layout.nuo}/app/src/style/cli.ts` : "nuo-style", this.logos);
    if (this.owner) {
      this.bots.seed(join(layout.config, "bots.seed.json"));
      this.bots.migrateFolders((from, to) => moveClaudeProject(from, to, o.claudeConfigDir));
    }
    void this.bots.refreshInstructions();
    this.device = new DeviceBridge(this.store, this.hub, this.pusher, o.device);
    this.machine = this.owner ? (o.machine ?? NO_MACHINE_TOOLS) : NO_MACHINE_TOOLS;
    const secretFiles = this.owner && o.secrets ? new SecretStore(o.secrets) : undefined;
    const mask = secretFiles ? new SecretMask(() => secretFiles.allValues(), undefined, () => this.store.uiLanguage()) : undefined;
    this.runner = new Runner(this.store, this.bots, this.catalog, o.runtimes, this.media, this.hub, this.pusher, { ...DEFAULT_RUNNER_OPTIONS, mask, ...o.runner, browserMcp, remote: this.remote, worktreeNote: (at) => this.code?.note(at) ?? "", projectNote: (id, root) => this.projects.note(id, root), idea: { brief: (id, session) => this.ideaChats.brief(id, session), told: (id, session) => this.ideaChats.told(id, session) } }, this.machine);
    const masked = mask && ((text: string) => mask.mask(text));
    const autoTitle = o.runner?.autoTitle ?? process.env.NUO_AUTO_TITLE !== "0";
    this.projects = new Projects({
      db: this.store.db,
      hub: this.hub,
      dir: join(layout.data, "projects"),
      repositories: this.code && (() => this.code!.list()),
      botRoots: () => this.store.bots().map((b) => this.bots.attachmentsRoot(b.id)),
      conversationChanged: (id) => this.threads.changed(id),
    });
    this.threads = new Threads({
      store: this.store,
      hub: this.hub,
      live: this.runner,
      mask: masked,
      projects: this.projects,
      titles: autoTitle ? new TitleWriter({ runtimes: o.runtimes, dir: () => this.bots.titlesDir(), mask: masked }) : undefined,
    });
    this.runner.threads = this.threads;
    this.localToken = o.localToken ?? randomBytes(32).toString("base64url");
    this.auth = new AuthService(this.store, {
      localToken: this.localToken,
      authKey: o.authKey,
      now: o.authNow,
      network: o.networkInfo,
      alert: (title, body, except) => this.alert(title, body, except),
      profileId: this.id,
      nonces: o.nonces,
      relayRevoked: (deviceId) => void this.runner.cancelRelay(deviceId),
      deviceRevoked: (deviceId) => this.terminals?.killDevice(deviceId),
    });
    this.runner.onRelayRefused = (origin, tool, conversationId) =>
      this.auth.event("relay_refused", false, {
        deviceId: origin.deviceId,
        deviceName: this.store.devices().find((d) => d.id === origin.deviceId)?.name,
        detail: `${tool} · ${conversationId}`,
      });
    this.scheduler = new Scheduler(this.store, this.runner, this.pusher, {
      ...o.scheduler,
      ...(this.owner ? {} : { commandsAllowed: o.commandsAllowed ?? (() => false), commandSpawner: o.commandSpawner, commandHome: o.host?.home }),
    });
    const syncMemoryReview = (botId: string) => this.scheduler.syncMemoryReview(botId, this.bots.memoryInUse(botId));
    this.bots.onPublished = (botId) => {
      this.scheduler.syncProactive(botId);
      this.scheduler.syncHealthWatch(botId);
      this.scheduler.syncCrossWatch(botId);
      this.scheduler.syncBriefing(botId);
      syncMemoryReview(botId);
    };
    this.bots.onMemoryChanged = syncMemoryReview;
    this.data = createDataServices(layout, this.pusher, () => this.store.devices(), this.owner ? o.data : { ...o.data, starterDashboards: false, ownerCollections: false });
    this.calendar = createCalendarServices(
      this.data.db,
      (title, body, bookingId) => {
        this.hub.broadcast({ type: "notification", title, body });
        for (const dev of this.store.devices()) void this.pusher.send(dev, { title, body, category: "nuo.booking", bookingId, destination: { kind: "booking", id: bookingId } }).catch(() => {});
      },
      { ...(this.owner ? o.calendar : { gogRunner: null, clock: o.calendar?.clock }), ownerLanguage: () => this.store.uiLanguage() },
    );
    if (o.google) {
      const g = o.google;
      this.google = new GoogleAccounts({
        db: this.store.db,
        oauth: g.oauth,
        authKey: o.authKey,
        profileId: this.id,
        audit: (type, ok, info) => this.auth.event(type, ok, info),
        revoked: (email) => {
          const lang = this.store.uiLanguage();
          this.alert(t("google.revokedTitle", {}, lang), t("google.revokedBody", { email }, lang));
        },
        sharedElsewhere: (email) => g.sharedElsewhere?.(email, this.id) ?? false,
      });
    }
    if (this.owner && o.calendar?.gogRunner !== null) this.gogDrafts = new GogDrafts(o.calendar?.gogRunner ?? spawnRunner(o.calendar?.gogBin ?? "gog"));
    this.wake = new WakeService(
      { profileId: this.id, owner: this.owner, store: this.store, runner: this.runner, pusher: this.pusher, google: this.google, audit: (type, ok, info) => this.auth.event(type, ok, info) },
      o.wake ?? {},
    );
    if (this.owner && o.secrets) this.secrets = new SecretStore(o.secrets);
    this.connectors = o.connectors;
    this.transcription = o.transcription?.at(join(layout.data, "transcriptions"));
    const photographed = (code: string) => `cosmetic.photo.${code}`;
    const google = this.google;
    const gmail = google && o.scan?.trips?.mailScan !== false ? new GoogleTools(google) : undefined;
    this.scan = createScanServices(this.data.db, this.pusher, () => this.store.devices(), {
      tracker: new TrackerChain([]),
      ...o.scan,
      trips: {
        ...o.scan?.trips,
        options: { ...o.scan?.trips?.options, meta: { get: (k) => this.store.getMeta(k), set: (k, v) => this.store.setMeta(k, v) } },
        ...(gmail
          ? {
              mail: {
                accounts: () => google!.list().filter((x) => x.services.includes("gmail") && x.status !== "error").map((x) => x.email),
                search: (account, query, max) => gmail.messageIds(account, query, max),
                read: (account, id) => gmail.message(account, id),
              },
            }
          : {}),
      },
      language: () => this.store.uiLanguage(),
      products: {
        ...o.scan?.products,
        memory: {
          get: (code) => {
            const raw = this.store.getMeta(photographed(code));
            return raw ? JSON.parse(raw) : undefined;
          },
          set: (code, entry) => this.store.setMeta(photographed(code), JSON.stringify(entry)),
        },
      },
    });
    this.wallet = new Wallet(this.media, o.wallet);
    this.car = new CarLog(join(layout.data, "car-log.json"));
    this.healthInsights = new HealthInsights({ device: this.device, calendar: () => this.calendar.store, now: o.scheduler?.now });
    this.panorama = new Panorama(
      {
        calendar: () => this.calendar.store,
        db: () => this.data.db,
        trips: () => this.scan.trips.list(),
        parcels: () => this.scan.parcels.list(),
        deadlines: (days) => this.scan.paperwork.papers.upcoming(days),
        car: () => this.car.readings(),
        goals: async () =>
          (await this.goals.refresh()).map((r) => ({
            id: r.goal.id,
            title: r.goal.title,
            measure: r.goal.measure,
            target: r.progress.target,
            done: r.progress.done,
            status: r.progress.status,
            periodEnd: r.range.end,
          })),
        health: this.healthInsights,
      },
      { now: o.scheduler?.now },
    );
    const healthGate = healthWatchGate(this.store, this.healthInsights, o.scheduler?.now);
    const crossGate = crossWatchGate(this.store, this.panorama, o.scheduler?.now);
    this.scheduler.gate = (task) => crossGate(task) ?? healthGate(task);
    this.healthNudge = healthWatchNudge(this.store, (id) => this.scheduler.checkNow(id), o.scheduler?.now);
    this.homeWidgets = new HomeWidgets(join(layout.data, "home-widgets.json"), {
      query: (sql) => this.data.dashboards.query(sql),
      scheduler: this.scheduler,
      parseAt,
      now: o.scheduler?.now,
    });
    if (this.owner && o.muscu) this.muscu = new Muscu(o.muscu);
    this.wardrobe = new Wardrobe({ db: this.data.db, store: this.data.store, filesDir: this.data.filesDir, messages: (id) => this.store.messages(id), now: o.scheduler?.now });
    this.favorites = new Favorites({ db: this.data.db, conversation: (id) => this.store.conversation(id), now: o.scheduler?.now });
    const browser = this.browser;
    if (browser) {
      this.articles = new ArticleReviews({
        read: async (url) => {
          await browser.ensure();
          return readArticle(browser.endpoint, url);
        },
        runtimes: o.runtimes,
        judge: (from) => ("ideaId" in from ? this.ideaJudge(from.ideaId) : this.judge(from.conversationId)),
        dir: () => this.bots.titlesDir(),
        mask: masked,
        now: o.scheduler?.now,
      });
    }
    this.goals = new Goals({
      db: this.data.db,
      health: (tool, args) => this.device.call(tool, args),
      muscu: () => this.muscu,
      busy: (from, to) => this.calendar.store.busy(from, to),
      createEvent: (args) => this.device.call("apple_event_create", args),
      notify: (title, body) => {
        this.hub.broadcast({ type: "notification", title, body });
        for (const dev of this.store.devices()) void this.pusher.send(dev, { title, body, destination: { kind: "home" } }).catch(() => {});
      },
      followUps: (bots) => {
        if (syncGoalFollowUps(this.store, bots, o.scheduler?.now?.() ?? Date.now())) this.scheduler.tasksChanged();
      },
      language: () => this.store.uiLanguage(),
      clock: o.scheduler?.now,
    });
    const reader = new PostReader({
      browser: async () => {
        if (!this.browser) throw new Error("this profile has no browser");
        return this.browser.ensure();
      },
      transcribe: async (sound, seconds) =>
        o.transcription?.available
          ? (await o.transcription.run({ audio: new Blob([sound.bytes as Uint8Array<ArrayBuffer>], { type: sound.mime }), filename: sound.mime === "video/mp4" ? "reel.mp4" : "reel.m4a", otherLanguages: [], keyterms: [], segments: false, speakers: false, seconds, background: true })).text
          : undefined,
    });
    this.postModel = new PostModel({ runtimes: o.runtimes, dir: () => this.bots.titlesDir(), language: () => this.store.uiLanguage() });
    this.ideas = new Ideas({
      db: this.data.db,
      store: this.data.store,
      filesDir: this.data.filesDir,
      meta: { get: (k) => this.store.getMeta(k), set: (k, v) => this.store.setMeta(k, v) },
      read: o.ideas?.read ?? ((url, how) => reader.read(url, how)),
      ask: o.ideas?.ask ?? ((prompt, pictures) => this.postModel.ask(prompt, pictures)),
      finder:
        o.ideas?.finder ??
        (browser && this.postModel.searches
          ? {
              shops: async () => ShopWindow.open(await browser.ensure(), isShop),
              ask: (prompt, pictures, { search, heard }) => this.postModel.ask(prompt, pictures, { search, heard, ...(search ? { effort: "low" } : {}), timeoutMs: SEARCH_MS }),
              keep: (page) => this.articles?.remember(page),
            }
          : undefined),
      reminders: this.data.reminders,
      goals: () => this.goals,
      muscu: () => this.muscu,
      wardrobe: this.wardrobe,
      notify: (title, body, url, quiet) => {
        this.hub.broadcast({ type: "notification", title, body });
        for (const dev of this.store.devices()) void this.pusher.send(dev, { title, body, url, destination: { kind: "link", url }, ...(quiet ? { defer: "other" as const } : {}) }).catch(() => {});
      },
      language: () => this.store.uiLanguage(),
      now: o.ideas?.now ?? o.scheduler?.now,
      autoStart: o.ideas?.autoStart,
    });
    this.ideaChats = new IdeaChats({ db: this.store.db, store: this.store, ideas: this.ideas, changed: (id) => this.threads.changed(id) });
    // The evening follow-up runs the bot only when a goal needs a slot; the health watch and the cross-checks keep their own check.
    const otherGates = this.scheduler.gate;
    this.scheduler.gate = (task) => (isGoalFollowUpTask(this.store, task) ? this.goals.followUpNeeded(task.botId) : otherGates?.(task));
    this.lookups = {
      isFinanceCollection: (id) => FINANCE_COLLECTIONS.has(id) || !!this.data.db.query("SELECT 1 FROM _columns WHERE collection_id = ? AND type = 'money' LIMIT 1").get(id),
      isCommandTask: (id) => this.store.task(id)?.action.type === "command",
      publishGrantsAuto: (id) => {
        const bot = this.store.bot(id);
        return bot?.draft?.permissionPolicy === "auto" && bot.published?.config.permissionPolicy !== "auto";
      },
    };
  }

  /** Pushes to this profile's devices only. */
  alert(title: string, body: string, exceptDeviceId?: string) {
    for (const dev of this.store.devices()) if (dev.id !== exceptDeviceId) void this.pusher.send(dev, { title, body, category: "nuo.security", destination: { kind: "settings" } }).catch(() => {});
  }

  start(endpoint: NuoEndpoint) {
    this.runner.setNuoEndpoint({ url: endpoint.url, token: this.localToken });
    this.remote.endpoint = { url: endpoint.url, token: this.localToken };
    void this.runner.eraseSecrets().then((n) => n && console.log(`[secret] ${this.id}: erased ${n} secret conversation(s) left by the last run`));
    const resumed = this.runner.resumeInterrupted();
    if (resumed.length) console.log(`[runner] ${this.id}: resuming ${resumed.length} interrupted turn(s)`);
    if (this.browser && !this.owner) writeAgentGatewayEnv(this.layout.home, { url: endpoint.url, token: this.localToken });
    for (const { id } of this.store.botSlugs()) this.scheduler.syncMemoryReview(id, this.bots.memoryInUse(id));
    void this.quiet.release();
    this.quietTimer = setInterval(() => void this.quiet.release(), QUIET_RELEASE_MS);
    this.quietTimer.unref?.();
    this.scheduler.start();
    this.data.start();
    this.scan.start();
    this.goals.start();
    this.ideas.start();
    this.browser?.start();
    this.terminals?.start();
  }

  /** See Runner.noteInterrupted: before any profile starts stopping. */
  noteInterrupted() {
    this.runner.noteInterrupted();
  }

  /** The bot of the conversation an article was found in, with what it knows of the user if it is their stylist. */
  private judge(conversationId: string): Judge {
    const conv = this.store.conversation(conversationId);
    const bot = conv && this.store.bot(conv.botId);
    const config = conv?.useDraft ? (bot?.draft ?? bot?.published?.config) : bot?.published?.config;
    if (!conv || !bot || !config) throw new HttpError(404, "conversation not found");
    // A secret conversation's words go to no other session, and its articles to no browser history.
    if (conv.secret) throw new HttpError(403, "a secret conversation has no review");
    const language = config.language ?? languageName(this.store.userLanguages()[0]);
    const judge = { agent: conv.agent ?? config.agent, ...(language ? { language } : {}) };
    if (config.permissionPolicy !== "auto") return judge;
    return { ...judge, ...this.style(bot.id) };
  }

  /** An article of a saved idea has no conversation: the user's stylist judges it, else whichever agent can. */
  private ideaJudge(ideaId: string): Judge {
    this.ideas.idea(ideaId);
    const stylists = this.store.bots().flatMap((b) => (b.published?.config.permissionPolicy === "auto" ? [{ id: b.id, config: b.published.config }] : []));
    const bot = stylists.find((b) => this.bots.memoryTopics(b.id).some((t) => t.name === "style")) ?? stylists[0];
    const language = bot?.config.language ?? languageName(this.store.userLanguages()[0]);
    return { agent: bot?.config.agent ?? "claude", ...(language ? { language } : {}), ...(bot ? this.style(bot.id) : {}) };
  }

  /** What a stylist knows of the user: its notes, and their clothes. */
  private style(botId: string): Pick<Judge, "tastes" | "wardrobe"> {
    const topic = this.bots.memoryTopics(botId).find((t) => t.name === "style");
    const tastes = topic && head(this.bots.readMemoryTopic(botId, "style").content, TASTES);
    const wardrobe = this.wardrobe.pieces().slice(0, CLOTHES).map((p) => [p.name, p.category, p.colors.join(" and "), p.brand, p.material].filter(Boolean).join(", "));
    return { ...(tastes ? { tastes } : {}), ...(wardrobe.length ? { wardrobe } : {}) };
  }

  async stop() {
    this.runner.noteInterrupted();
    clearInterval(this.quietTimer);
    this.browser?.close();
    this.terminals?.close();
    this.companions?.close();
    // The owner's browser is a systemd unit that outlives the gateway; a profile's is a child of the gateway.
    if (!this.owner) await this.browser?.stop();
    await this.scheduler.stop();
    await this.runner.shutdown();
    await this.threads.stop();
    await this.articles?.stop();
    this.device.close();
    this.hub.closeAll();
    this.scan.stop();
    this.goals.stop();
    this.ideas.stop();
    await this.postModel.stop();
    this.muscu?.close();
    this.data.stop();
    this.store.db.close();
  }
}

function prepareTree(layout: Layout, owner: boolean) {
  const fresh = !existsSync(layout.home);
  mkdirSync(layout.home, { recursive: true, mode: 0o700 });
  if (fresh) chmodSync(layout.home, 0o700);
  if (owner) return;
  // The tree may be shared with the profile's Linux user (group of the top folder): keep the gateway's own parts private.
  for (const d of PRIVATE_DIRS) {
    const p = d === "data" ? layout.data : d === "config" ? layout.config : join(layout.home, d);
    if (!existsSync(p)) mkdirSync(p, { recursive: true, mode: 0o700 });
    chmodSync(p, 0o700);
  }
  for (const d of ["bots", "instructions", "inbox"]) mkdirSync(join(layout.home, d), { recursive: true, mode: 0o755 });
}

/** Every bot reads pages through lightpanda's MCP server, allowed even to read-only bots as one of their own tools. */
function ownerBrowserMcp(): McpServerSpec | undefined {
  const bin = findBinary("lightpanda");
  return bin ? lightpandaMcp(bin) : undefined;
}
