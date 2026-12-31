import { existsSync, mkdirSync, readFileSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import type { Layout } from "../paths";
import type { Bot, BotConfig, BotMemory, MemoryTopic, MemoryTopicFile, PermissionPolicy, ToolRule } from "../protocol";
import type { AgentDirectory } from "../runner/runtimes";
import type { Store } from "../store/store";
import { FORMA, type ToolCatalog } from "./catalog";
import { validateCommands } from "./commands";
import { prepareWorkspace, type BrowserAccess, type InjectedMemory, type MacAccess, type Workspace } from "./instructions";
import { MemoryStore } from "./memory";
import type { LogoStore } from "./logo";
import { languageName, t } from "../i18n/language";
import { isToolRuleKey, toolRuleError, validateToolRules } from "./tool-rules";

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const POLICIES: PermissionPolicy[] = ["ask", "auto", "readonly"];
const ICON_RE = /^[a-z]{1,20}-[a-z]{1,20}$/;

export class BotService {
  readonly memory: MemoryStore;
  /** Told after every change of a bot's published config, so the scheduler keeps its proposals task in step. */
  onPublished?: (botId: string) => void;
  /** After any memory write: the memory review task appears once the bot starts keeping something. */
  onMemoryChanged?: (botId: string) => void;

  constructor(
    private store: Store,
    private catalog: ToolCatalog,
    private agents: AgentDirectory,
    private layout: Pick<Layout, "bots" | "instructions" | "memory"> & Partial<Pick<Layout, "home" | "nuo" | "dataDb" | "docs" | "dashboards">>,
    /** Profiles other than the owner: agents run as another Linux user, without the owner's data paths or folders. */
    private restricted = false,
    private browser?: BrowserAccess,
    private macs?: MacAccess,
    /** The command of the 3D workshop, as this profile's agents run it. */
    private partCli?: string,
    /** The command of the stylist, as this profile's agents run it. */
    private styleCli?: string,
    /** Where the bots' image logos live; without it a config cannot carry one. */
    private logos?: LogoStore,
  ) {
    this.memory = new MemoryStore(layout.memory);
  }

  private slug(botId: string): string {
    const slug = this.store.botSlug(botId);
    if (!slug) throw new HttpError(404, "bot not found");
    return slug;
  }

  workspace(botId: string): Workspace {
    const slug = this.slug(botId);
    const { home, nuo, dataDb, docs, dashboards } = this.layout;
    const app = nuo ?? home;
    const data = !this.restricted && app && dataDb && docs && dashboards ? { home: app, db: dataDb, docs, dashboards } : undefined;
    return {
      slug,
      botDir: join(this.layout.bots, slug),
      instructionsPath: join(this.layout.instructions, `${slug}.md`),
      ...(data ? { data } : {}),
      ...(this.browser ? { browser: this.browser } : {}),
      ...(this.macs ? { macs: this.macs } : {}),
      ...(this.partCli ? { parts3d: { cli: this.partCli, forma: !this.restricted && this.catalog.has(FORMA) } } : {}),
      ...(this.styleCli ? { style: this.styleCli } : {}),
      ...(this.restricted ? { shared: true } : {}),
    };
  }

  /**
   * Where the gateway writes files for the bot's agent. A restricted profile's agent can write in its bot folder,
   * so the gateway writes outside it (it would otherwise follow links the agent planted).
   */
  attachmentsRoot(botId: string): string {
    const slug = this.slug(botId);
    return this.restricted && this.layout.home ? join(this.layout.home, "inbox", slug) : join(this.layout.bots, slug);
  }

  botDir(botId: string) {
    return this.workspace(botId).botDir;
  }

  /**
   * A relay session's working folder, empty: never under the bot's folder, whose CLAUDE.md holds the memory (Claude
   * Code reads every parent's), and in the gateway's instructions tree, where no agent of a profile can plant settings.
   */
  relayDir(botId: string): string {
    const dir = join(this.layout.instructions, "relay", this.slug(botId));
    mkdirSync(dir, { recursive: true });
    return dir;
  }

  /**
   * A secret conversation's working folder, its own so that the agent's session files can be found and erased with it
   * (src/runner/secret.ts). In the instructions tree like a relay session's: no parent holds a CLAUDE.md with the memory.
   */
  secretDir(conversationId: string): string {
    return join(this.secretRoot(), conversationId);
  }

  secretRoot(): string {
    return join(this.layout.instructions, "secret");
  }

  /** Where the sessions that title the conversations run: empty, like a relay session's folder. */
  titlesDir(): string {
    const dir = join(this.layout.instructions, "titles");
    mkdirSync(dir, { recursive: true });
    return dir;
  }

  readMemory(botId: string): BotMemory {
    return this.memory.read(this.slug(botId));
  }

  writeMemory(botId: string, content: unknown): BotMemory {
    const m = this.memory.write(this.slug(botId), content);
    this.onMemoryChanged?.(botId);
    return m;
  }

  addMemory(botId: string, fact: unknown): BotMemory {
    const m = this.memory.add(this.slug(botId), fact);
    this.onMemoryChanged?.(botId);
    return m;
  }

  memoryInUse(botId: string): boolean {
    return this.memory.inUse(this.slug(botId));
  }

  /** The memory a session starts with. */
  injectedMemory(botId: string): InjectedMemory {
    const slug = this.slug(botId);
    return { index: this.memory.read(slug).content, topics: this.memory.topics(slug) };
  }

  memoryTopics(botId: string): MemoryTopic[] {
    return this.memory.topics(this.slug(botId));
  }

  readMemoryTopic(botId: string, name: unknown): MemoryTopicFile {
    return this.memory.readTopic(this.slug(botId), name);
  }

  writeMemoryTopic(botId: string, name: unknown, content: unknown): MemoryTopicFile {
    const f = this.memory.writeTopic(this.slug(botId), name, content);
    this.onMemoryChanged?.(botId);
    return f;
  }

  deleteMemoryTopic(botId: string, name: unknown): void {
    this.memory.deleteTopic(this.slug(botId), name);
  }

  /** Folders named after the bot id (layout before slugs) become slug folders; nothing is overwritten. */
  migrateFolders(onMoved?: (from: string, to: string) => void) {
    for (const { id, slug } of this.store.botSlugs()) {
      const from = join(this.layout.bots, id);
      const to = join(this.layout.bots, slug);
      if (id === slug || !existsSync(from)) continue;
      if (existsSync(to)) {
        console.warn(`[bots] both ${from} and ${to} exist; leaving ${from} in place`);
        continue;
      }
      renameSync(from, to);
      console.log(`[bots] moved bots/${id} to bots/${slug}`);
      try {
        onMoved?.(from, to);
      } catch (e) {
        console.warn(`[bots] ${slug}: ${(e as Error)?.message ?? e}`);
      }
    }
  }

  /** Every bot gets the gateway's current rules as soon as it starts, not only at the bot's next session. */
  async refreshInstructions(): Promise<void> {
    for (const bot of this.store.bots()) {
      const config = bot.published?.config;
      if (!config) continue;
      try {
        await prepareWorkspace(this.workspace(bot.id), config, this.injectedMemory(bot.id), languageName(this.store.userLanguages()[0]));
      } catch (e) {
        console.warn(`[bots] instructions of ${bot.id}: ${(e as Error)?.message ?? e}`);
      }
    }
  }

  get(id: string): Bot {
    const bot = this.store.bot(id);
    if (!bot) throw new HttpError(404, "bot not found");
    return bot;
  }

  validate(config: unknown): BotConfig {
    if (!config || typeof config !== "object") throw new HttpError(400, "invalid bot configuration");
    const c = config as Partial<BotConfig>;
    const errors: string[] = [];
    const name = typeof c.name === "string" ? c.name.trim() : "";
    if (name.length < 1 || name.length > 40) errors.push("name must be 1 to 40 characters");
    if (!c.agent || !this.agents.runtimes.get(c.agent)) errors.push(`unknown agent "${c.agent ?? ""}"`);
    if (typeof c.model !== "string" || !c.model.trim()) errors.push("model is required");
    if (typeof c.instructions !== "string") errors.push("instructions must be a string");
    const tools = Array.isArray(c.toolServers) ? c.toolServers : [];
    if (c.toolServers !== undefined && !Array.isArray(c.toolServers)) errors.push("toolServers must be an array");
    const missing = tools.filter((t) => !this.catalog.has(t));
    if (missing.length) errors.push(`unknown tool servers: ${missing.join(", ")}`);
    if (c.permissionPolicy && !POLICIES.includes(c.permissionPolicy)) errors.push(`permissionPolicy must be one of ${POLICIES.join(", ")}`);
    if (c.workdir && !c.workdir.startsWith("/")) errors.push("workdir must be an absolute path");
    if (c.workdir && this.restricted) errors.push("workdir is not available for this profile");
    if (c.proactive !== undefined && typeof c.proactive !== "boolean") errors.push("proactive must be a boolean");
    if (c.memoryReview !== undefined && typeof c.memoryReview !== "boolean") errors.push("memoryReview must be a boolean");
    if (c.healthWatch !== undefined && typeof c.healthWatch !== "boolean") errors.push("healthWatch must be a boolean");
    if (c.briefing !== undefined && typeof c.briefing !== "boolean") errors.push("briefing must be a boolean");
    if (c.overview !== undefined && typeof c.overview !== "boolean") errors.push("overview must be a boolean");
    if (c.crossWatch !== undefined && typeof c.crossWatch !== "boolean") errors.push("crossWatch must be a boolean");
    if (c.noTools !== undefined && typeof c.noTools !== "boolean") errors.push("noTools must be a boolean");
    const language = typeof c.language === "string" ? c.language.trim() : "";
    if (c.language !== undefined && (typeof c.language !== "string" || language.length > 40)) errors.push("language must be a language name of at most 40 characters");
    const logo = typeof c.logo === "string" ? c.logo : "";
    if (c.logo != null && typeof c.logo !== "string") errors.push("logo must be a string");
    else if (logo && !this.logos?.has(logo)) errors.push("logo must be an image uploaded for this profile (POST /api/bot-logos)");
    const icon = typeof c.icon === "string" ? c.icon : "";
    if (c.icon != null && typeof c.icon !== "string") errors.push("icon must be a string");
    else if (icon && !ICON_RE.test(icon)) errors.push("icon must be <set>-<character>, in lowercase letters");
    const commands = validateCommands(c.commands, tools, this.catalog, errors);
    const toolRules = validateToolRules(c.toolRules, errors);
    if (c.noTools === true) {
      if (tools.length) errors.push("a bot without tools cannot have toolServers");
      if (c.overview) errors.push("a bot without tools cannot see every bot (overview)");
      if (c.healthWatch) errors.push("a bot without tools cannot read the health trends (healthWatch)");
      if (commands?.some((cmd) => cmd.action.type === "tool")) errors.push("a bot without tools cannot have tool commands");
      const runtime = c.agent ? this.agents.runtimes.get(c.agent) : undefined;
      if (runtime && !runtime.toolless) errors.push(`${runtime.name} cannot run without tools`);
    }
    if (errors.length) throw new HttpError(400, errors.join("; "));
    return {
      name,
      emoji: c.emoji || "🤖",
      ...(logo ? { logo } : {}),
      ...(icon ? { icon } : {}),
      color: c.color || "#E0EEFF",
      description: c.description ?? "",
      agent: c.agent!,
      model: c.model!.trim(),
      ...(c.effort ? { effort: c.effort } : {}),
      instructions: c.instructions!,
      toolServers: tools,
      ...(c.workdir ? { workdir: c.workdir } : {}),
      permissionPolicy: c.permissionPolicy ?? "ask",
      ...(c.voice ? { voice: c.voice } : {}),
      ...(commands?.length ? { commands } : {}),
      ...(c.proactive ? { proactive: true } : {}),
      ...(c.memoryReview ? { memoryReview: true } : {}),
      ...(c.healthWatch ? { healthWatch: true } : {}),
      ...(c.briefing ? { briefing: true } : {}),
      ...(c.overview ? { overview: true } : {}),
      ...(c.crossWatch === false ? { crossWatch: false } : {}),
      ...(c.noTools ? { noTools: true } : {}),
      ...(language ? { language } : {}),
      ...(toolRules ? { toolRules } : {}),
    };
  }

  async create(name: unknown, fromBotId?: string): Promise<Bot> {
    const trimmed = typeof name === "string" ? name.trim() : "";
    if (trimmed.length < 1 || trimmed.length > 40) throw new HttpError(400, "name must be 1 to 40 characters");
    let draft: BotConfig;
    if (fromBotId) {
      const src = this.get(fromBotId);
      const base = src.draft ?? src.published?.config;
      if (!base) throw new HttpError(400, "source bot has no configuration");
      draft = { ...structuredClone(base), name: trimmed };
      delete draft.logo;
      const copy = base.logo ? this.logos?.copy(base.logo) : undefined;
      if (copy) draft.logo = copy;
    } else {
      const agent = this.agents.runtimes.all()[0]?.id ?? "claude";
      draft = {
        name: trimmed,
        emoji: "🤖",
        color: "#E0EEFF",
        description: "",
        agent,
        model: await this.agents.defaultModel(agent),
        instructions: "",
        toolServers: [],
        // Another profile's agents run as its own sandboxed Linux user, so they act without asking at every step.
        permissionPolicy: this.restricted ? "auto" : "ask",
      };
    }
    return this.get(this.store.createBot(draft, trimmed));
  }

  /**
   * An app that does not know `noTools` sends a draft without it: only `setNoTools` changes it. Tool rules too: an
   * editor opened before a rule was added or removed must not undo it. An app that predates `logo` or `icon`
   * leaves it out: it stays, and only "" (or null) takes it off.
   */
  saveDraft(id: string, config: unknown): Bot {
    const bot = this.get(id);
    const current = bot.draft ?? bot.published?.config;
    const known = { logo: current?.logo, icon: current?.icon };
    const kept = config && typeof config === "object" ? { ...known, ...config, noTools: hasNoTools(bot), toolRules: currentToolRules(bot) } : config;
    this.store.setDraft(id, this.validate(kept));
    this.pruneLogos(bot.draft?.logo);
    return this.get(id);
  }

  discardDraft(id: string): Bot {
    const bot = this.get(id);
    if (!bot.published) throw new HttpError(400, "cannot discard the draft of a bot that was never published");
    this.store.setDraft(id, undefined);
    this.pruneLogos(bot.draft?.logo);
    return this.get(id);
  }

  publish(id: string, note?: string): Bot {
    const bot = this.get(id);
    if (!bot.draft) throw new HttpError(400, "nothing to publish: the bot has no draft");
    this.store.publish(id, this.validate(bot.draft), note, true);
    this.onPublished?.(id);
    return this.get(id);
  }

  /** Switching permissions from a chat must not publish an unrelated pending draft, so both are updated in place. */
  setPermissions(id: string, policy: unknown): Bot {
    const bot = this.get(id);
    if (!POLICIES.includes(policy as PermissionPolicy)) throw new HttpError(400, `permissionPolicy must be one of ${POLICIES.join(", ")}`);
    const p = policy as PermissionPolicy;
    if (bot.published && bot.published.config.permissionPolicy !== p) {
      this.store.publish(id, { ...bot.published.config, permissionPolicy: p }, `Permissions : ${p}`, false);
      this.onPublished?.(id);
    }
    if (bot.draft) this.store.setDraft(id, { ...bot.draft, permissionPolicy: p });
    return this.get(id);
  }

  /** Like the permissions, both the published version and the draft change in place, without publishing the draft. */
  setNoTools(id: string, value: unknown): Bot {
    const bot = this.get(id);
    if (typeof value !== "boolean") throw new HttpError(400, "noTools must be a boolean");
    const published = bot.published && !!bot.published.config.noTools !== value ? this.validate({ ...bot.published.config, noTools: value }) : undefined;
    const draft = bot.draft ? this.validate({ ...bot.draft, noTools: value }) : undefined;
    if (published) {
      this.store.publish(id, published, `Sans outil : ${value ? "oui" : "non"}`, false);
      this.onPublished?.(id);
    }
    if (draft) this.store.setDraft(id, draft);
    return this.get(id);
  }

  toolRules(id: string): { toolRules: Record<string, ToolRule> } {
    return { toolRules: currentToolRules(this.get(id)) ?? {} };
  }

  /** Keeps (or, with no rule, forgets) what the user decided for a tool; like the permissions, in place on both configs. */
  setToolRule(id: string, key: string, rule: ToolRule | undefined): Bot {
    const bot = this.get(id);
    const error = rule === undefined ? (isToolRuleKey(key) ? undefined : `invalid tool rule key "${key.slice(0, 80)}"`) : toolRuleError(key, rule);
    if (error) throw new HttpError(400, error);
    const apply = (config: BotConfig): BotConfig | undefined => {
      if (config.toolRules?.[key] === rule) return undefined;
      const { toolRules: rules, ...rest } = config;
      const next = { ...rules };
      if (rule) next[key] = rule;
      else delete next[key];
      return Object.keys(next).length ? { ...rest, toolRules: next } : rest;
    };
    const published = bot.published ? apply(bot.published.config) : undefined;
    const draft = bot.draft ? apply(bot.draft) : undefined;
    if (published) {
      this.store.publish(id, published, t(rule === "allow" ? "bots.toolRuleAllowed" : rule === "block" ? "bots.toolRuleBlocked" : "bots.toolRuleRemoved", { tool: key }, this.store.uiLanguage()), false);
      this.onPublished?.(id);
    }
    if (draft) this.store.setDraft(id, draft);
    return this.get(id);
  }

  rollback(id: string, version: unknown): Bot {
    const bot = this.get(id);
    const v = typeof version === "number" ? this.store.version(id, version) : undefined;
    if (!v) throw new HttpError(404, `version ${version} not found`);
    const { noTools: _old, toolRules: _oldRules, ...config } = v.config;
    const toolRules = currentToolRules(bot);
    this.store.publish(id, { ...config, ...(hasNoTools(bot) ? { noTools: true } : {}), ...(toolRules ? { toolRules } : {}) }, `Rollback to v${v.version}`, false);
    this.onPublished?.(id);
    return this.get(id);
  }

  /** In place on the published version (a new version, so that it can be rolled back) and on the draft, like the tool rules. */
  setLogo(id: string, logo: unknown): Bot {
    const bot = this.get(id);
    const next = typeof logo === "string" && logo ? logo : undefined;
    if (logo != null && typeof logo !== "string") throw new HttpError(400, "logo must be a string");
    if (next && !this.logos?.has(next)) throw new HttpError(400, "logo must be an image uploaded for this profile (POST /api/bot-logos)");
    const apply = (c: BotConfig): BotConfig => {
      const { logo: _old, ...rest } = c;
      return next ? { ...rest, logo: next } : rest;
    };
    if (bot.published && bot.published.config.logo !== next) {
      this.store.publish(id, apply(bot.published.config), t(next ? "bots.logoSet" : "bots.logoRemoved", {}, this.store.uiLanguage()), false);
      this.onPublished?.(id);
    }
    if (bot.draft) this.store.setDraft(id, apply(bot.draft));
    this.pruneLogos(bot.draft?.logo);
    return this.get(id);
  }

  /**
   * The icon of several bots at once, in place on each published version (a new version, so that it can be rolled back) and
   * draft, like the logo. A bot's own image would hide the icon: `replaceImages` takes it off, else the bot keeps showing it.
   * Everything is checked first: one wrong entry changes no bot.
   */
  setIcons(input: unknown): Bot[] {
    const { icons, replaceImages } = (input && typeof input === "object" ? input : {}) as { icons?: unknown; replaceImages?: unknown };
    if (!icons || typeof icons !== "object" || Array.isArray(icons)) throw new HttpError(400, "icons must be an object: bot id to icon, or null for none");
    if (replaceImages !== undefined && typeof replaceImages !== "boolean") throw new HttpError(400, "replaceImages must be a boolean");
    const changes = Object.entries(icons).map(([id, icon]) => {
      if (icon !== null && (typeof icon !== "string" || !ICON_RE.test(icon))) throw new HttpError(400, `icons.${id.slice(0, 80)} must be <set>-<character>, in lowercase letters, or null`);
      return { bot: this.get(id), icon: icon as string | null };
    });
    const published: string[] = [];
    this.store.db.transaction(() => {
      for (const { bot, icon } of changes) {
        const apply = (config: BotConfig): BotConfig | undefined => {
          const { icon: oldIcon, logo, ...rest } = config;
          const keptLogo = replaceImages ? undefined : logo;
          if ((oldIcon ?? null) === icon && keptLogo === logo) return undefined;
          return { ...rest, ...(keptLogo ? { logo: keptLogo } : {}), ...(icon ? { icon } : {}) };
        };
        const next = bot.published && apply(bot.published.config);
        const draft = bot.draft && apply(bot.draft);
        if (next) {
          this.store.publish(bot.id, next, t(icon ? "bots.iconSet" : "bots.iconRemoved", {}, this.store.uiLanguage()), false);
          published.push(bot.id);
        }
        if (draft) this.store.setDraft(bot.id, draft);
      }
    })();
    for (const id of published) this.onPublished?.(id);
    this.pruneLogos(...changes.map(({ bot }) => bot.draft?.logo));
    return this.store.bots();
  }

  /** An image the draft dropped is deleted once no version or draft of any bot names it (a published one stays for rollbacks). */
  private pruneLogos(...ids: (string | undefined)[]) {
    const candidates = new Set(ids.filter((id): id is string => !!id));
    if (!candidates.size || !this.logos) return;
    for (const bot of this.store.bots()) for (const kept of this.logosOf(bot)) candidates.delete(kept);
    this.logos.remove(candidates);
  }

  /** Every image a bot's versions and draft point to. */
  private logosOf(bot: Bot): Set<string> {
    const ids = new Set<string>();
    for (const v of this.store.versions(bot.id)) if (v.config.logo) ids.add(v.config.logo);
    if (bot.draft?.logo) ids.add(bot.draft.logo);
    return ids;
  }

  /** Memory goes with the bot: a new bot reusing the slug must not inherit it. */
  delete(id: string) {
    const ws = this.workspace(id);
    const gone = this.logos ? this.logosOf(this.get(id)) : new Set<string>();
    if (!this.store.deleteBot(id)) throw new HttpError(404, "bot not found");
    rmSync(ws.botDir, { recursive: true, force: true });
    if (this.restricted && this.layout.home) rmSync(join(this.layout.home, "inbox", ws.slug), { recursive: true, force: true });
    rmSync(ws.instructionsPath, { force: true });
    rmSync(join(this.layout.memory, ws.slug), { recursive: true, force: true });
    if (gone.size && this.logos) {
      for (const other of this.store.bots()) for (const kept of this.logosOf(other)) gone.delete(kept);
      this.logos.remove(gone);
    }
  }

  /** Seeds bots once, on the very first start; a user deleting every bot must not resurrect them. */
  seed(path: string) {
    if (this.store.getMeta("seeded") || this.store.botCount() > 0 || !existsSync(path)) return;
    const entries = JSON.parse(readFileSync(path, "utf8")) as { config: BotConfig }[];
    for (const { config } of entries) {
      try {
        this.validate(config);
      } catch (e) {
        console.warn(`[seed] ${config.name}: ${(e as Error).message}`);
      }
      const id = this.store.createBot(undefined, config.name);
      this.store.publish(id, { ...config, toolServers: config.toolServers ?? [], permissionPolicy: config.permissionPolicy ?? "ask" }, "Seed", true);
    }
    this.store.setMeta("seeded", new Date().toISOString());
    console.log(`[seed] created ${entries.length} bots`);
  }
}

/** The bot as it runs now, or as its draft says when it was never published. */
function hasNoTools(bot: Bot): boolean {
  return !!(bot.published?.config ?? bot.draft)?.noTools;
}

function currentToolRules(bot: Bot): Record<string, ToolRule> | undefined {
  return (bot.published?.config ?? bot.draft)?.toolRules;
}
