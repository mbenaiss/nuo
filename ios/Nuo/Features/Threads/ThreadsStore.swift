import Foundation
import Observation
import SwiftUI

/// Every conversation with every bot, live: one list for the whole app, so a pin, a new title or a finished answer shows
/// everywhere at once, whichever device it came from.
@MainActor
@Observable
final class ThreadsStore {
    static let shared = ThreadsStore()

    private var ledger = ThreadLedger()
    private(set) var loaded = false
    private(set) var loadError: String?
    /// A change the gateway refused, for an alert.
    var failure: String?
    var arrangement = ThreadPreferences().load() {
        didSet { if arrangement != oldValue { ThreadPreferences().save(arrangement) } }
    }

    @ObservationIgnored private weak var session: SessionStore?
    @ObservationIgnored private weak var bots: BotsStore?
    @ObservationIgnored private weak var transport: (any LiveTransport)?
    @ObservationIgnored private var listeners: [Task<Void, Never>] = []
    @ObservationIgnored private var refresh: Task<Void, Never>?
    @ObservationIgnored private var saving: Task<Void, Never>?
    @ObservationIgnored private var archiveLoaded = false
    @ObservationIgnored private var attached = false
    /// The socket of this gateway has opened once: what changed before that was in no event.
    @ObservationIgnored private var connected = false
    @ObservationIgnored private var loads = 0
    @ObservationIgnored private var gateway = 0

    private static let cacheKey = "threads"

    // MARK: Reading

    func conversation(id: String?) -> Conversation? { id.flatMap { ledger.conversations[$0] } }

    /// Deleted here or on another device: what a search found before must not show it again.
    func isGone(_ id: String) -> Bool { ledger.isGone(id) }

    func conversations(botId: String? = nil, archived: Bool = false) -> [Conversation] {
        ledger.conversations.values.filter { ($0.archivedAt != nil) == archived && (botId == nil || $0.botId == botId) }
    }

    func conversations(projectId: String, archived: Bool = false) -> [Conversation] {
        conversations(archived: archived).filter { $0.projectId == projectId }
    }

    /// False on a gateway too old to keep pins, archives and what was read: those actions are not offered.
    var keepsThreads: Bool { ledger.conversations.isEmpty || ledger.conversations.values.contains(where: \.keepsThreads) }

    func status(_ conversation: Conversation) -> ThreadStatus {
        ThreadStatus(conversation, live: session?.turns.badge(for: conversation).map { ($0.phase, $0.currentTool, $0.currentToolDetail) })
    }

    func folder(_ conversation: Conversation) -> ThreadFolder? {
        folder(conversation, mac: Self.foldersOfThisMac())
    }

    func items(_ conversations: [Conversation]) -> [ThreadItem] {
        let mac = Self.foldersOfThisMac()
        return conversations.map { conversation in
            ThreadItem(conversation: conversation, status: status(conversation), folder: folder(conversation, mac: mac),
                       botName: bots?.bot(id: conversation.botId)?.config?.name ?? String(localized: "Bot"),
                       project: ProjectsStore.shared.project(conversation.projectId).map { ThreadProject(id: $0.id, name: $0.name) })
        }
    }

    private func folder(_ conversation: Conversation, mac: [String: PromptFolder]) -> ThreadFolder? {
        ThreadFolder(conversation, mac: mac[conversation.id], bot: bots?.bot(id: conversation.botId)?.config)
    }

    /// What the folder menu holds for each conversation, which its next message will work in.
    private static func foldersOfThisMac() -> [String: PromptFolder] {
        #if os(macOS)
        FolderAccess.shared.assigned
        #else
        [:]
        #endif
    }

    /// What waits for the user: a permission, or something finished they have not seen.
    var attention: Int { conversations().count { needsAttention($0) } }

    func needsAttention(_ conversation: Conversation) -> Bool { status(conversation) == .permission || conversation.unread == true }

    var running: Int { conversations().count { status($0).kind == .running } }

    // MARK: Loading

    func attach(_ session: SessionStore, bots: BotsStore) {
        self.bots = bots
        guard self.session !== session || transport !== session.transport else { return }
        // Another gateway, or the demo left for a real one: none of these conversations is there.
        if attached {
            saving?.cancel()
            refresh?.cancel()
            ledger = ThreadLedger()
            loaded = false
            archiveLoaded = false
            connected = false
            loads += 1
            gateway += 1
        }
        attached = true
        self.session = session
        transport = session.transport
        listeners.forEach { $0.cancel() }
        let events = session.transport.events()
        let reconnects = session.transport.reconnects()
        listeners = [
            Task { [weak self] in
                for await event in events { self?.handle(event) }
            },
            Task { [weak self] in
                for await _ in reconnects { await self?.reload() }
            },
        ]
    }

    func load() async {
        guard let api = session?.api else { return }
        if !loaded, let cached = await WorkspaceCache.shared.value([Conversation].self, Self.cacheKey), !loaded {
            merge(cached, archived: false, since: ledger.mark)
            loaded = true
        }
        loads += 1
        let load = loads
        let mark = ledger.mark
        do {
            let fresh = try await api.conversations(botId: nil)
            // A later load has read the gateway after this one, or another gateway.
            guard load == loads else { return }
            withAnimation(.snappy(duration: 0.2)) { merge(fresh, archived: false, since: mark) }
            loadError = nil
            save()
        } catch {
            guard load == loads else { return }
            loadError = error.localizedDescription
        }
        loaded = true
    }

    func loadArchive() async {
        guard let api = session?.api else { return }
        let mark = ledger.mark
        let gateway = gateway
        do {
            let fresh = try await api.archivedConversations()
            guard gateway == self.gateway else { return }
            withAnimation(.snappy(duration: 0.2)) { merge(fresh, archived: true, since: mark) }
            archiveLoaded = true
            loadError = nil
        } catch {
            loadError = error.localizedDescription
        }
    }

    private func merge(_ conversations: [Conversation], archived: Bool, since mark: Int) {
        let visible = AnswerNotifier.shared.visibleChat?.conversation?.id
        let known = conversation(id: visible)
        ledger.merge(conversations, archived: archived, since: mark)
        // Its answer came while the app was away: no event told the chat on screen that it was unread.
        if let visible, conversation(id: visible)?.hasNews(since: known) == true, isOnScreen(visible) { markRead(visible) }
    }

    private func reload() async {
        await load()
        if archiveLoaded { await loadArchive() }
    }

    private func save() {
        saving?.cancel()
        saving = Task {
            try? await Task.sleep(for: .seconds(1))
            guard !Task.isCancelled else { return }
            WorkspaceCache.shared.store(conversations(), Self.cacheKey)
        }
    }

    // MARK: Events

    private func handle(_ event: ServerEvent) {
        switch event {
        case let .conversationChanged(conversation):
            // On no list, and in no cache on disk: the gateway never sends one, an older one aside.
            guard conversation.secret != true else { return }
            let known = ledger.conversations[conversation.id]
            let moves = known?.updatedAt != conversation.updatedAt || (known?.archivedAt == nil) != (conversation.archivedAt == nil)
            withAnimation(moves ? .snappy(duration: 0.25) : nil) { _ = ledger.set(conversation) }
            if conversation.hasNews(since: known), isOnScreen(conversation.id) { markRead(conversation.id) }
            save()
        case let .conversationDeleted(id):
            withAnimation(.snappy(duration: 0.2)) { _ = ledger.remove(id) }
            save()
        case .turnsSnapshot where !connected:
            connected = true
            Task { await reload() }
        case .messageStart, .messageEnd, .messageUser, .notification:
            // An older gateway does not say which conversation changed, nor when one is new.
            guard !ledger.conversations.values.contains(where: \.keepsThreads) else { return }
            refresh?.cancel()
            refresh = Task { [weak self] in
                try? await Task.sleep(for: .milliseconds(500))
                guard !Task.isCancelled else { return }
                await self?.load()
            }
        default:
            break
        }
    }

    // MARK: Read

    private func isOnScreen(_ id: String) -> Bool {
        PlatformApp.isActive && AnswerNotifier.shared.visibleChat?.conversation?.id == id
    }

    /// The chat on screen was read: it just opened, its window came to the front, or the app did.
    func readVisibleChat() {
        guard let id = AnswerNotifier.shared.visibleChat?.conversation?.id, isOnScreen(id) else { return }
        markRead(id)
    }

    private func markRead(_ id: String) {
        guard ledger.conversations[id]?.unread == true else { return }
        Task { await apply(ConversationChange(unread: false), to: id, quietly: true) }
    }

    // MARK: Changes

    func setPinned(_ conversation: Conversation, _ pinned: Bool) async {
        await apply(ConversationChange(pinned: pinned), to: conversation.id)
    }

    func setArchived(_ conversation: Conversation, _ archived: Bool) async {
        await apply(ConversationChange(archived: archived), to: conversation.id)
    }

    func setUnread(_ conversation: Conversation, _ unread: Bool) async {
        await apply(ConversationChange(unread: unread), to: conversation.id)
    }

    /// `nil`: in no project.
    func move(_ conversation: Conversation, to projectId: String?) async {
        guard projectId != conversation.projectId else { return }
        await apply(ConversationChange(projectId: .some(projectId)), to: conversation.id)
    }

    func rename(_ conversation: Conversation, to title: String) async {
        let title = title.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !title.isEmpty, title != conversation.title else { return }
        await apply(ConversationChange(title: String(title.prefix(Self.titleLimit))), to: conversation.id)
    }

    /// The gateway's own limit.
    private static let titleLimit = 120

    /// Shown at once, put back when the gateway refuses.
    private func apply(_ change: ConversationChange, to id: String, quietly: Bool = false) async {
        guard let api = session?.api else { return }
        // A conversation the search found may be in neither list loaded here.
        let previous = ledger.conversations[id]
        let number = previous.map { previous in
            withAnimation(.snappy(duration: 0.25)) { ledger.set(previous.applying(change)) }
        }
        let gateway = gateway
        do {
            let updated = try await api.updateConversation(id: id, change)
            guard gateway == self.gateway else { return }
            withAnimation(.snappy(duration: 0.25)) { _ = ledger.set(updated) }
            save()
        } catch {
            guard gateway == self.gateway else { return }
            if let previous, let number { withAnimation(.snappy(duration: 0.25)) { ledger.restore(previous, ifStill: number) } }
            if !quietly { failure = error.localizedDescription }
        }
    }

    func delete(_ conversation: Conversation) async {
        guard let api = session?.api else { return }
        let number = withAnimation(.snappy(duration: 0.2)) { ledger.remove(conversation.id) }
        do {
            try await api.deleteConversation(id: conversation.id)
            save()
        } catch NuoError.notFound {
            save()
        } catch {
            withAnimation(.snappy(duration: 0.2)) { ledger.restore(conversation, ifStill: number) }
            failure = error.localizedDescription
        }
    }

    /// The bot was deleted, and its conversations with it.
    func forget(botId: String) {
        withAnimation(.snappy(duration: 0.2)) {
            for conversation in ledger.conversations.values where conversation.botId == botId { _ = ledger.remove(conversation.id) }
        }
        save()
    }

    // MARK: A new one

    /// Starts a conversation and leaves it running. Throws when its first message could not leave; nothing is kept then.
    func start(with bot: Bot, text: String, attachments: [Attachment] = [], folder: PromptFolder? = nil, projectId: String? = nil) async throws -> Conversation {
        guard let session else { throw NuoError.offline }
        var conversation = try await session.api.createConversation(botId: bot.id, useDraft: bot.published == nil)
        do {
            // Before its first message, which takes the project's instructions with it.
            if let projectId { conversation = try await session.api.updateConversation(id: conversation.id, ConversationChange(projectId: .some(projectId))) }
            AnswerNotifier.shared.remember(conversationId: conversation.id, botId: bot.id)
            AnswerNotifier.shared.requestAuthorizationIfNeeded()
            LiveActivityCenter.shared.begin(bot: bot, conversationId: conversation.id)
            try await session.transport.send(.prompt(conversationId: conversation.id, text: text, attachments: attachments, folder: folder))
        } catch {
            LiveActivityCenter.shared.abort(conversationId: conversation.id, message: error.localizedDescription)
            try? await session.api.deleteConversation(id: conversation.id)
            throw error
        }
        #if os(macOS)
        // What the folder menu of the chat reads: the next messages work there too.
        if let shared = FolderAccess.shared.folders.first(where: { $0.path == folder?.path }) { FolderAccess.shared.assign(shared, to: conversation.id) }
        #endif
        bots?.touch(botId: bot.id, preview: text)
        // Until the gateway says so itself, with the state of its first turn.
        if ledger.conversations[conversation.id] == nil {
            var started = conversation
            started.title = String(text.prefix(60))
            started.waiting = 1
            withAnimation(.snappy(duration: 0.25)) { _ = ledger.set(started) }
        }
        return conversation
    }
}
