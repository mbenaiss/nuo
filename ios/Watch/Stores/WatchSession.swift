import Foundation
import Observation

/// Pairing state, gateway access and the data shared by every screen of the watch app.
@MainActor
@Observable
final class WatchSession {
    let isDemo: Bool
    private(set) var credentials: WatchCredentials?
    private(set) var bots: [Bot] = []
    private(set) var recents: [Conversation] = []
    private(set) var loadError: String?
    private(set) var isLoading = false

    var speaksAnswers: Bool {
        didSet { UserDefaults.standard.set(speaksAnswers, forKey: Self.speakKey) }
    }

    /// The bot chosen for the watch's button; nil leaves it to the default one (the general bot).
    var buttonBotId: String? {
        didSet { UserDefaults.standard.set(buttonBotId, forKey: Self.buttonBotKey) }
    }

    @ObservationIgnored private(set) var api: any WatchAPI
    @ObservationIgnored private(set) var runner: any WatchTurnRunner
    @ObservationIgnored private var phoneLink: PhoneLink?
    @ObservationIgnored private var lastLoad: Date?

    private static let speakKey = AppIdentity.local(.watchSpeaksAnswers)
    nonisolated private static let buttonBotKey = AppIdentity.local(.watchButtonBot)

    /// Read where no session is at hand: the requests the button sends.
    nonisolated static var storedButtonBotId: String? { UserDefaults.standard.string(forKey: buttonBotKey) }

    init(demo: Bool) {
        isDemo = demo
        speaksAnswers = UserDefaults.standard.object(forKey: Self.speakKey) as? Bool ?? true
        buttonBotId = Self.storedButtonBotId
        if demo {
            let backend = WatchDemoBackend()
            api = backend
            runner = WatchDemoRunner(backend: backend)
            credentials = WatchCredentials(gatewayURL: URL(string: "https://nuo.example.com")!, token: "demo")
            return
        }
        WatchKeychain.migrate()
        let stored = WatchKeychain.credentials
        credentials = stored
        api = WatchDemoBackend.empty
        runner = WatchDemoRunner(backend: .empty)
        let link = PhoneLink(onCredentials: { [weak self] credentials in self?.receive(credentials) },
                             onBots: { [weak self] bots in self?.receivePhoneBots(bots) })
        phoneLink = link
        if let stored {
            configure(stored)
            restoreCache(gateway: stored.gatewayURL.absoluteString)
        }
        link.activate()
    }

    var isPaired: Bool { credentials != nil }

    var gatewayHost: String { credentials?.gatewayURL.host() ?? "—" }

    func bot(id: String) -> Bot? { bots.first { $0.id == id } }

    /// The bot the watch's button speaks to.
    var buttonBot: Bot? { AskTarget.buttonBot(in: bots, preferredBotId: buttonBotId) }

    /// Every bot, the button's first.
    var orderedBots: [Bot] { AskTarget.watchOrder(bots, preferredBotId: buttonBotId) }

    func askPhoneForCredentials() {
        phoneLink?.requestCredentials()
    }

    /// `force: false` is the return to the front, skipped within a minute of the last load.
    func load(force: Bool = true) async {
        guard isPaired, WatchRefresh.isDue(lastLoad: lastLoad, force: force) else { return }
        isLoading = bots.isEmpty
        defer { isLoading = false }
        do {
            async let fetchedBots = api.bots()
            async let fetchedConversations = api.conversations(botId: nil)
            bots = try await fetchedBots
            recents = Array(try await fetchedConversations.prefix(WatchCache.maxRecents))
            loadError = nil
            lastLoad = Date()
            ComplicationStore.saveBots(bots)
            if !isDemo { Task { await ComplicationStore.refreshHomeWidgets() } }
            WatchShortcuts.updateAppShortcutParameters()
            saveCache()
        } catch {
            // The cached lists stay on screen: an error only shows when there is nothing else to show.
            loadError = error.localizedDescription
        }
    }

    func conversations(botId: String) async -> [Conversation] {
        (try? await api.conversations(botId: botId)) ?? recents.filter { $0.botId == botId }
    }

    private func receive(_ new: WatchCredentials?) {
        guard let new, new != credentials else { return }
        if credentials?.gatewayURL != new.gatewayURL {
            bots = []
            recents = []
            lastLoad = nil
            try? FileManager.default.removeItem(at: Self.cacheURL)
        }
        WatchKeychain.save(new)
        credentials = new
        configure(new)
        Task { await load() }
    }

    /// The iPhone's copy, fetched with its own access: the list is there before the watch asks the gateway.
    private func receivePhoneBots(_ fresh: [Bot]) {
        guard !isDemo, isPaired, !fresh.isEmpty, fresh != bots else { return }
        bots = fresh
        loadError = nil
        ComplicationStore.saveBots(fresh)
        WatchShortcuts.updateAppShortcutParameters()
        saveCache()
    }

    // MARK: - Cache

    private static var cacheURL: URL {
        URL.cachesDirectory.appending(path: "watch-lists.json")
    }

    private func restoreCache(gateway: String) {
        guard let data = try? Data(contentsOf: Self.cacheURL), let cache = WatchCache.decode(data, gateway: gateway) else { return }
        bots = cache.bots
        recents = cache.recents
    }

    private func saveCache() {
        guard !isDemo, let gateway = credentials?.gatewayURL.absoluteString,
              let data = WatchCache(gateway: gateway, bots: bots, recents: recents).encoded() else { return }
        try? data.write(to: Self.cacheURL, options: .atomic)
    }

    private func configure(_ credentials: WatchCredentials) {
        let client = WatchClient(baseURL: credentials.gatewayURL, token: credentials.token)
        api = client
        let link = phoneLink
        runner = LiveTurnRunner(api: client, baseURL: credentials.gatewayURL, token: credentials.token, relay: { conversationId, text in
            guard let link else { throw WatchError.offline }
            try await link.relayPrompt(conversationId: conversationId, text: text)
        }, answer: { requestId, optionId in
            guard let link else { throw WatchError.offline }
            try await link.answerPermission(requestId: requestId, optionId: optionId)
        })
    }
}
