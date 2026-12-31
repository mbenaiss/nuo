import SwiftUI

struct HomeView: View {
    @Environment(SessionStore.self) private var session
    @Environment(BotsStore.self) private var bots
    @Environment(AppRouter.self) private var router
    @State private var pendingDelete: Bot?
    @State private var deleteError: String?
    @State private var showsSchedules = SchedulesDemo.opensScreen
    @State private var showsMemory = MemoryDemo.opensScreen
    @State private var showsAlerts = false
    @State private var showsSearch = false
    @State private var showsRecordings = RecordingsDemo.opensScreen
    @State private var recordings = RecordingsStore.shared
    @State private var alerts = AlertsStore.shared

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 28) {
                connection
                if bots.isLoading && bots.bots.isEmpty {
                    ProgressView().frame(maxWidth: .infinity).padding(.top, 60)
                } else if let error = bots.loadError, bots.bots.isEmpty {
                    errorState(error)
                } else {
                    if bots.bots.isEmpty {
                        WorkspaceEmptyState(symbol: "sparkles", title: String(localized: "No bots yet"),
                                            message: String(localized: "Create your first bot to get started."), mascot: .idle)
                    }
                    HomeDecisions()
                    lists
                    if !bots.bots.isEmpty { shelves }
                }
            }
            .padding(.horizontal, Spacing.gutter)
            .padding(.bottom, 110)
        }
        .scrollIndicators(.hidden)
        .dismissesKeyboardOnTouch()
        // A field left focused on a screen that is gone (a chat, the search sheet) keeps the keyboard up over the dock.
        .onAppear { Keyboard.dismiss() }
        .refreshable {
            async let health: Void = session.refreshHealth()
            await bots.load()
            await health
        }
        .background(Color.canvas)
        .navigationTitle(greeting)
        .toolbarTitleDisplayMode(.large)
        .toolbar { toolbar }
        .safeAreaInset(edge: .bottom) { HomeDock() }
        .navigationDestination(isPresented: $showsSchedules) { SchedulesView() }
        .navigationDestination(isPresented: $showsRecordings) { RecordingsView() }
        .sheet(isPresented: $showsAlerts) {
            NavigationStack { AlertsView() }
        }
        .sheet(isPresented: $showsSearch) {
            NavigationStack { ConversationSearchView() }
        }
        .navigationDestination(isPresented: $showsMemory) { BotMemoriesView() }
        .confirmationDialog(
            "Delete \(pendingDelete?.config?.name ?? String(localized: "this bot"))?",
            isPresented: Binding(get: { pendingDelete != nil }, set: { if !$0 { pendingDelete = nil } }),
            titleVisibility: .visible
        ) {
            Button("Delete Bot", role: .destructive) {
                guard let bot = pendingDelete else { return }
                Task {
                    do {
                        try await bots.delete(bot)
                        Haptics.success()
                    } catch {
                        Haptics.error()
                        deleteError = error.localizedDescription
                    }
                }
            }
        } message: {
            Text("Its conversations and versions will be deleted.")
        }
        .alert("The bot wasn't deleted", isPresented: Binding(get: { deleteError != nil }, set: { if !$0 { deleteError = nil } })) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(deleteError ?? "")
        }
    }

    private var greeting: String {
        let hour = Calendar.current.component(.hour, from: Date())
        let base = hour >= 18 || hour < 5 ? String(localized: "Good evening") : String(localized: "Hello")
        let name = session.userName.trimmingCharacters(in: .whitespaces)
        return name.isEmpty ? base : "\(base) \(name)"
    }

    /// Said only when something is wrong: a gateway that answers needs no line on the home screen.
    @ViewBuilder
    private var connection: some View {
        let label: String? = switch session.connectionState {
        case .connected: nil
        case .connecting: String(localized: "connecting…")
        case .waiting, .idle: String(localized: "gateway offline")
        }
        if let label {
            Text(label.prefix(1).capitalized + label.dropFirst())
                .font(.subheadline)
                .foregroundStyle(Color.text2)
                .contentTransition(.opacity)
        }
    }

    @ToolbarContentBuilder
    private var toolbar: some ToolbarContent {
        ToolbarItemGroup(placement: .topBarTrailing) {
            if !bots.bots.isEmpty {
                Button("Search conversations", systemImage: "magnifyingglass") {
                    Haptics.tap()
                    showsSearch = true
                }
            }
            Button {
                Haptics.tap()
                showsAlerts = true
            } label: {
                Image(systemName: alerts.unreadCount > 0 ? "bell.badge" : "bell")
                    .symbolRenderingMode(.palette)
                    .foregroundStyle(alerts.unreadCount > 0 ? Color.accentInk : Color.ink, Color.ink)
            }
            .accessibilityLabel(alerts.unreadCount > 0 ? String(localized: "Alerts, \(alerts.unreadCount) unread") : String(localized: "Alerts"))
        }
        ToolbarSpacer(.fixed, placement: .topBarTrailing)
        ToolbarItem(placement: .topBarTrailing) {
            Menu {
                Button("Scheduled Tasks", systemImage: "clock.arrow.circlepath") { showsSchedules = true }
                Button {
                    showsRecordings = true
                } label: {
                    Label(recordings.inProgress > 0 ? String(localized: "Recordings, \(recordings.inProgress) in progress") : String(localized: "Recordings"),
                          systemImage: "waveform")
                }
                Button("New bot", systemImage: "plus") { router.showsNewBot = true }
                Divider()
                Button("Settings", systemImage: "gearshape") { router.path.append(.settings) }
            } label: {
                Image(systemName: "ellipsis")
            }
            .accessibilityLabel("More")
        }
    }

    @ViewBuilder
    private var lists: some View {
        let listed = bots.listed
        if !listed.pinned.isEmpty {
            VStack(alignment: .leading, spacing: 6) {
                HomeTitle("Pinned")
                rows(listed.pinned)
            }
        }
        VStack(alignment: .leading, spacing: 6) {
            if !listed.others.isEmpty { HomeTitle(listed.pinned.isEmpty ? "Bots" : "Other bots") }
            rows(listed.others)
            Button {
                Haptics.tap()
                router.showsNewBot = true
            } label: {
                HStack(spacing: BotRow.gap) {
                    Image(systemName: "plus")
                        .font(.title3)
                        .frame(width: BotRow.avatar)
                    Text("New bot").font(.body)
                    Spacer()
                }
                .foregroundStyle(Color.text2)
                .frame(minHeight: 52)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
        }
    }

    private var shelves: some View {
        LazyVGrid(columns: [GridItem(.flexible(), spacing: 32), GridItem(.flexible())], spacing: 0) {
            ThreadsHomeCard()
            ProjectsHomeCard()
            IdeasHomeCard()
            FavoritesHomeCard()
        }
    }

    private func rows(_ list: [Bot]) -> some View {
        VStack(spacing: 0) {
            ForEach(list) { bot in
                Button {
                    Haptics.tap()
                    Task { await openLatest(bot) }
                } label: {
                    BotRow(bot: bot)
                }
                .buttonStyle(.plain)
                .contextMenu { menu(bot) }
                Divider().overlay(Color.line).padding(.leading, BotRow.avatar + BotRow.gap)
            }
        }
    }

    @ViewBuilder
    private func menu(_ bot: Bot) -> some View {
        let pinned = bots.isPinned(bot)
        Button {
            withAnimation(.snappy) { bots.setPinned(bot, !pinned) }
        } label: {
            Label(pinned ? String(localized: "Unpin") : String(localized: "Pin"), systemImage: pinned ? "pin.slash" : "pin")
        }
        Button { router.openChat(botId: bot.id) } label: { Label("New Conversation", systemImage: "square.and.pencil") }
        Button { router.path.append(.conversations(botId: bot.id)) } label: { Label("Conversations", systemImage: "bubble.left.and.bubble.right") }
        Button { router.editor = EditorTarget(botId: bot.id) } label: { Label("Edit", systemImage: "slider.horizontal.3") }
        Divider()
        Button(role: .destructive) { pendingDelete = bot } label: { Label("Delete", systemImage: "trash") }
    }

    private func errorState(_ message: String) -> some View {
        VStack(spacing: 12) {
            MascotView(state: .sleep, size: MascotMetrics.hero)
            Text("Gateway unreachable").font(.headline).foregroundStyle(Color.ink)
            Text(message).font(.subheadline).foregroundStyle(Color.text2).multilineTextAlignment(.center)
            Button("Try Again") { Task { await bots.load() } }.buttonStyle(.bordered)
        }
        .frame(maxWidth: .infinity)
        .padding(.top, 60)
    }

    private func openLatest(_ bot: Bot) async {
        if let running = session.turns.runningConversation(for: bot) {
            router.openChat(botId: bot.id, conversationId: running)
            return
        }
        let latest: Conversation?
        do {
            latest = try await session.api.conversations(botId: bot.id).first
        } catch {
            // Offline: the last conversation this device knows, rather than a new one.
            latest = ThreadsStore.shared.conversations(botId: bot.id).max { $0.updatedAt < $1.updatedAt }
        }
        router.openChat(botId: bot.id, conversationId: latest?.id)
    }
}

/// A heading of the home screen.
private struct HomeTitle: View {
    let title: LocalizedStringKey

    init(_ title: LocalizedStringKey) { self.title = title }

    var body: some View {
        Text(title).font(.title3.bold()).foregroundStyle(Color.ink).accessibilityAddTraits(.isHeader)
    }
}

/// What goes no further without the user, first on the screen: open it, answer, done.
private struct HomeDecisions: View {
    @Environment(AppRouter.self) private var router
    @Environment(BotsStore.self) private var bots
    private static let shown = 3

    var body: some View {
        let waiting = ThreadsStore.shared.waiting()
        if !waiting.isEmpty {
            VStack(spacing: 0) {
                ForEach(waiting.prefix(Self.shown)) { conversation in
                    if conversation.id != waiting.first?.id { separator }
                    row(conversation)
                }
                if waiting.count > Self.shown {
                    separator
                    Button {
                        router.path.append(.threads)
                    } label: {
                        Text("Show All").font(.body).foregroundStyle(Color.accentInk)
                            .frame(maxWidth: .infinity, minHeight: 48, alignment: .leading)
                            .padding(.leading, 34 + BotRow.gap)
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.horizontal, 16)
            .background(Color.card, in: RoundedRectangle(cornerRadius: Radius.lg, style: .continuous))
        }
    }

    private var separator: some View { Divider().overlay(Color.line).padding(.leading, 34 + BotRow.gap) }

    private func row(_ conversation: Conversation) -> some View {
        let asks = ThreadsStore.shared.status(conversation) == .question
        let bot = bots.bot(id: conversation.botId)
        return Button {
            Haptics.tap()
            router.openChat(botId: conversation.botId, conversationId: conversation.id)
        } label: {
            HStack(spacing: BotRow.gap) {
                BotAvatar(config: bot?.config, eyes: .asking, size: 34)
                VStack(alignment: .leading, spacing: 1) {
                    Text(conversation.title).font(.callout.weight(.semibold)).foregroundStyle(Color.ink).lineLimit(2)
                    Text(ThreadsStore.shared.status(conversation).label).font(.footnote).foregroundStyle(Color.text2).lineLimit(1)
                }
                .multilineTextAlignment(.leading)
                Spacer(minLength: 8)
                Text(asks ? String(localized: "home.answer", defaultValue: "Answer") : String(localized: "home.look", defaultValue: "Look"))
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(Color.accentInk)
                    .padding(.horizontal, 14)
                    .frame(minHeight: 34)
                    .background(Color.chip, in: Capsule())
            }
            .padding(.vertical, 13)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
    }
}

/// One of the lists the home screen leads to: an icon, a name, how many it holds.
struct HomeShelfLabel: View {
    let title: LocalizedStringKey
    let symbol: String
    var count: Int?
    /// Something in it waits for the user.
    var urgent = false

    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: symbol).font(.body).foregroundStyle(Color.text2).frame(width: 24)
            Text(title).font(.callout).foregroundStyle(Color.ink).lineLimit(1).minimumScaleFactor(0.8)
            Spacer(minLength: 4)
            if let count, count > 0 {
                Text(count, format: .number)
                    .font(.subheadline.monospacedDigit())
                    .foregroundStyle(urgent ? Color.accentInk : Color.text2)
            }
        }
        .frame(minHeight: 44)
        .contentShape(Rectangle())
    }
}

struct BotRow: View {
    static let avatar: CGFloat = 40
    static let gap: CGFloat = 14
    let bot: Bot
    @Environment(SessionStore.self) private var session

    var body: some View {
        let config = bot.config
        HStack(spacing: Self.gap) {
            BotAvatar(config: config, eyes: ThreadsStore.shared.eyes(of: bot, turns: session.turns, connected: session.connectionState == .connected), size: Self.avatar)
            VStack(alignment: .leading, spacing: 2) {
                HStack(spacing: 6) {
                    Text(config?.name ?? String(localized: "Unnamed")).font(.headline).foregroundStyle(Color.ink).lineLimit(1)
                    if bot.draft != nil && bot.published != nil {
                        Badge(text: String(localized: "Draft"))
                    }
                    Spacer()
                    if session.turns.isRunning(bot) {
                        RunningBadge().transition(.opacity)
                    } else if let date = bot.lastMessageAt {
                        Text(date.relativeLabel).font(.footnote).foregroundStyle(Color.text2)
                    }
                }
                Text(bot.lastMessagePreview ?? config?.description ?? "").font(.subheadline).foregroundStyle(Color.text2).lineLimit(1)
            }
        }
        .padding(.vertical, 10)
        .contentShape(Rectangle())
        .animation(.snappy, value: session.turns.isRunning(bot))
    }
}
