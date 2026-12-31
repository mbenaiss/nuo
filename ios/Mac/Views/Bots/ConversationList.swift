import SwiftUI

/// The conversations of one bot, or of all of them when `botId` is nil: those of one project with `projectId`.
struct ConversationList: View {
    let botId: String?
    var projectId: String?
    @Environment(SessionStore.self) private var session
    @Environment(BotsStore.self) private var bots
    @Environment(MacNavigator.self) private var navigator
    @FocusState private var searchFocused: Bool
    @Environment(\.openWindow) private var openWindow
    @State private var state: ThreadListState
    @State private var showsSchedules = false

    init(botId: String?, projectId: String? = nil) {
        self.botId = botId
        self.projectId = projectId
        _state = State(initialValue: ThreadListState(projectId: projectId))
    }

    private var store: ThreadsStore { .shared }
    private var bot: Bot? { botId.flatMap(bots.bot) }

    var body: some View {
        @Bindable var navigator = navigator
        @Bindable var store = ThreadsStore.shared
        let sections = state.sections(botId: botId)
        ScrollViewReader { proxy in
            List(selection: selectionBinding) {
                Section {
                    Group {
                        if let projectId { ProjectListHeader(projectId: projectId, showsArchive: state.showsArchive) } else if botId == nil { summary } else { header }
                    }
                    .listRowSeparator(.hidden).id(Self.top)
                }
                if !store.loaded {
                    SkeletonRows(count: 6)
                } else if sections.isEmpty, !state.searches || state.answered == state.trimmed {
                    empty
                }
                ForEach(sections) { section in
                    Section {
                        ForEach(section.items) { item in row(item) }
                    } header: {
                        if let title = section.title { Text(title) }
                    }
                }
            }
            .searchable(text: $state.query, prompt: "Conversations")
            .searchFocused($searchFocused)
            .toolbar {
                ToolbarItemGroup {
                    ThreadArrangeMenu(arrangement: projectId == nil ? $store.arrangement : $state.projectArrangement, filter: $state.filter, showsArchive: $state.showsArchive, acrossBots: botId == nil, acrossProjects: projectId == nil)
                    if botId == nil {
                        Button { navigator.newThread() } label: { Label("New Conversation", systemImage: "square.and.pencil") }
                            .help("New conversation (⌘N)")
                    }
                }
            }
            .threadDialogs($state.dialogs) { conversation in
                if navigator.chat?.conversationId == conversation.id { navigator.chat = botId.map { ChatSelection(botId: $0) } }
            }
            .onChange(of: navigator.searchFocus) { _, _ in searchFocused = true }
            .sheet(isPresented: $showsSchedules) {
                NavigationStack { SchedulesView(botId: botId) }.frame(minWidth: 560, minHeight: 520)
            }
            // The list stays from one bot to the next: recreating it with its search field made AppKit lay the whole
            // window toolbar out again, chat items included, on every bot opened.
            .onChange(of: [botId, projectId]) {
                state = ThreadListState(projectId: projectId)
                showsSchedules = false
                proxy.scrollTo(Self.top, anchor: .top)
            }
            .onChange(of: navigator.refreshTick) {
                Task { await store.load() }
                Task { await ProjectsStore.shared.load() }
            }
            .task(id: state.showsArchive) { if state.showsArchive { await store.loadArchive() } }
            .task(id: store.loaded) {
                if botId == nil, DemoDirector.screen == "threadsdetails" { state.dialogs.details = store.conversation(id: navigator.chat?.conversationId) }
            }
            .task(id: state.trimmed) { await state.search(api: session.api, botId: botId) }
        }
    }

    private static let top = "conversation-list-top"

    private func row(_ item: ThreadItem) -> some View {
        let conversation = item.conversation
        return ThreadRow(item: item, showsBot: botId == nil, showsFolder: showsFolder(item), showsProject: state.showsProject(item), snippet: state.snippet(item.id))
            .padding(.vertical, 3)
            .tag(item.id)
            .contextMenu {
                ThreadActions(conversation: conversation, dialogs: $state.dialogs) {
                    openWindow(id: MacWindow.chat, value: selection(conversation))
                }
            }
            .swipeActions(edge: .trailing) {
                if conversation.keepsThreads {
                    Button(conversation.archivedAt == nil ? String(localized: "Archive") : String(localized: "Unarchive"), systemImage: "archivebox") {
                        Task { await store.setArchived(conversation, conversation.archivedAt == nil) }
                    }
                }
            }
    }

    /// The folder its bot always works in says nothing new in the list of that bot.
    private func showsFolder(_ item: ThreadItem) -> Bool {
        if item.folder?.kind == .bot, botId != nil { return false }
        return state.arrangement.grouping != .folder || state.searches || item.conversation.pinnedAt != nil
    }

    private func selection(_ conversation: Conversation) -> ChatSelection {
        ChatSelection(botId: conversation.botId, conversationId: conversation.id, useDraft: conversation.useDraft)
    }

    private var selectionBinding: Binding<String?> {
        Binding {
            botId == nil || navigator.chat?.botId == botId ? navigator.chat?.conversationId : nil
        } set: { id in
            guard let id, id != navigator.chat?.conversationId else { return }
            let found = state.hits.first { $0.id == id }?.conversation
            guard let conversation = store.conversation(id: id) ?? found else { return }
            navigator.chat = selection(conversation)
        }
    }

    private var empty: some View {
        let reason = state.emptyReason()
        return VStack(alignment: .leading, spacing: 4) {
            Text(reason.title).font(.callout.weight(.medium)).foregroundStyle(Color.text2)
            if let message = reason.message { Text(message).font(.caption).foregroundStyle(Color.text3) }
            if !state.filter.isEmpty, !state.searches { Button("Show All") { state.filter = ThreadFilter() }.buttonStyle(TextLinkStyle()).font(.caption) }
        }
        .padding(.vertical, 6)
        .selectionDisabled()
    }

    private var summary: some View {
        ThreadsSummary(showsArchive: state.showsArchive)
            .padding(.vertical, 4)
            .selectionDisabled()
    }

    private var header: some View {
        HStack(alignment: .top, spacing: 12) {
            BotAvatar(config: bot?.config, size: 44)
            VStack(alignment: .leading, spacing: 3) {
                Text(bot?.config?.name ?? String(localized: "Bot")).font(.headline).foregroundStyle(Color.ink)
                if let description = bot?.config?.description, !description.isEmpty {
                    Text(description).font(.caption).foregroundStyle(Color.text2).lineLimit(3)
                }
                HStack(spacing: 12) {
                    Button("Edit") { if let botId { navigator.editor = EditorTarget(botId: botId) } }
                    Button("Tasks") { showsSchedules = true }
                    Button("Memory") {
                        navigator.sidebar = .memory
                        navigator.memoryBot = botId
                    }
                }
                .buttonStyle(TextLinkStyle())
                .font(.caption.weight(.medium))
                .padding(.top, 3)
            }
        }
        .padding(.vertical, 6)
    }
}
