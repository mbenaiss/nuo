import SwiftUI

/// One conversation in a list: what it is about, whose it is and where it works, and what it is doing.
struct ThreadRow: View {
    let item: ThreadItem
    /// Off in the list of a single bot.
    var showsBot = true
    /// Off under a section that already names it.
    var showsFolder = true
    /// Off in the list of one project, and under a section that names it.
    var showsProject = true
    /// What the search found in it.
    var snippet: String?
    @Environment(BotsStore.self) private var bots

    private var conversation: Conversation { item.conversation }
    private var isNew: Bool { conversation.unread == true }

    #if os(macOS)
    private static let avatar: CGFloat = 30
    #else
    private static let avatar: CGFloat = 38
    #endif

    var body: some View {
        HStack(alignment: .top, spacing: 10) {
            if showsBot {
                BotAvatar(config: bots.bot(id: conversation.botId)?.config, size: Self.avatar).padding(.top, 1)
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel(item.botName)
            }
            VStack(alignment: .leading, spacing: 3) {
                HStack(spacing: 6) {
                    Text(item.title)
                        .font(.body.weight(isNew ? .semibold : .medium)).foregroundStyle(Color.ink)
                        .lineLimit(1)
                        .contentTransition(.opacity)
                    Spacer(minLength: 0)
                    if conversation.useDraft { Badge(text: String(localized: "Draft"), tint: Color.accentInk, fill: Color.accentSoft).fixedSize() }
                    if conversation.archivedAt != nil { Badge(text: String(localized: "thread.archived", defaultValue: "Archived")).fixedSize() }
                    if conversation.pinnedAt != nil {
                        Image(systemName: "pin.fill").font(.caption2).foregroundStyle(Color.text3).accessibilityLabel(Text("thread.pinned"))
                    }
                }
                HStack(spacing: 6) {
                    Text(place).font(.caption).foregroundStyle(Color.text2).lineLimit(1).truncationMode(.middle)
                    Spacer(minLength: 0)
                    if conversation.context?.fraction != nil { ContextGauge(context: conversation.context, compact: true).fixedSize() }
                }
                if let snippet {
                    Text(snippet).font(.caption).foregroundStyle(Color.text2).lineLimit(2)
                }
                if item.status != .idle { ThreadStatusLabel(status: item.status).padding(.top, 1) }
            }
        }
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
        .animation(.snappy(duration: 0.2), value: item.status)
    }

    /// The avatar already says which bot: its name leaves the room to the project, or to the folder.
    private var place: String {
        let project = showsProject ? item.project?.name : nil
        let folder = showsFolder && item.folder?.isHome == false ? item.folder?.name : nil
        return [project ?? folder ?? (showsBot ? item.botName : nil), conversation.updatedAt.relativeLabel].compactMap(\.self).joined(separator: " · ")
    }
}

struct ThreadStatusLabel: View {
    let status: ThreadStatus

    var body: some View {
        HStack(spacing: 4) {
            ThreadStatusMark(status: status)
            Text(status.label).lineLimit(1)
        }
        .font(.caption.weight(.medium))
        .foregroundStyle(status.tint)
        .padding(.horizontal, status.kind == .waiting ? 7 : 0)
        .padding(.vertical, status.kind == .waiting ? 2 : 0)
        .background(status.kind == .waiting ? Color.accentSoft : .clear, in: Capsule())
        .layoutPriority(1)
        .accessibilityElement(children: .combine)
    }
}

struct ThreadStatusMark: View {
    let status: ThreadStatus
    @State private var lit = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        switch status {
        case .running, .queued:
            Circle().fill(Color.accent).frame(width: 7, height: 7)
                .opacity(lit || reduceMotion ? 1 : 0.35)
                .animation(reduceMotion ? nil : .easeInOut(duration: 0.9).repeatForever(autoreverses: true), value: lit)
                .onAppear { lit = true }
        case .unread:
            Circle().fill(Color.accent).frame(width: 7, height: 7)
        default:
            Image(systemName: status.symbol).imageScale(.small)
        }
    }
}

extension ThreadStatus {
    var symbol: String {
        switch self {
        case .permission: "hand.raised.fill"
        case .question: "questionmark.bubble.fill"
        case .running, .queued: "circle.dotted"
        case .failed: "exclamationmark.triangle.fill"
        case .interrupted: "bolt.slash.fill"
        case .unread: "circle.fill"
        case .idle: "checkmark"
        }
    }

    var tint: Color {
        switch self {
        case .permission, .question, .running, .queued, .unread: .accentInk
        case .failed, .interrupted: .bad
        case .idle: .text2
        }
    }
}

/// Sort, grouping, filters and archive, in one menu.
struct ThreadArrangeMenu: View {
    @Binding var arrangement: ThreadArrangement
    @Binding var filter: ThreadFilter
    @Binding var showsArchive: Bool
    /// Off in the list of a single bot, where grouping or filtering by bot means nothing.
    var acrossBots = true
    /// Off in the list of a single project.
    var acrossProjects = true
    @Environment(BotsStore.self) private var bots

    private var showsProjects: Bool { acrossProjects && !ProjectsStore.shared.projects.isEmpty }

    var body: some View {
        Menu {
            Picker("Sort By", selection: $arrangement.sort) {
                ForEach(ThreadSort.allCases) { Text($0.title).tag($0) }
            }
            .pickerStyle(.menu)
            Picker("Group By", selection: $arrangement.grouping) {
                ForEach(ThreadGrouping.allCases.filter { (acrossBots || $0 != .bot) && (showsProjects || $0 != .project) }) { Text($0.title).tag($0) }
            }
            .pickerStyle(.menu)
            Section("Show Only") {
                if acrossBots {
                    Menu("Bots") {
                        ForEach(bots.pinnedFirst) { bot in
                            Toggle(isOn: binding(\.bots, bot.id)) { Text(verbatim: "\(bot.config?.emoji ?? "✨") \(bot.config?.name ?? "Bot")") }
                        }
                    }
                }
                if showsProjects {
                    Menu("Projects") {
                        ForEach(ProjectsStore.shared.projects) { project in
                            Toggle(project.name, isOn: binding(\.projects, project.id))
                        }
                        Toggle("No project", isOn: binding(\.projects, ThreadFilter.noProject))
                    }
                }
                Menu("Status") {
                    ForEach(ThreadStatus.Kind.allCases) { kind in
                        Toggle(kind.title, isOn: binding(\.kinds, kind))
                    }
                }
                if !filter.isEmpty { Button("Show All", systemImage: "xmark.circle") { filter = ThreadFilter() } }
            }
            if ThreadsStore.shared.keepsThreads {
                Section {
                    Toggle(isOn: $showsArchive) { Label("Archived Conversations", systemImage: "archivebox") }
                }
            }
        } label: {
            Label("Sort and Filter", systemImage: filter.isEmpty && !showsArchive ? "line.3.horizontal.decrease" : "line.3.horizontal.decrease.circle.fill")
        }
        .menuIndicator(.hidden)
        .help("Sort, group and filter")
    }

    private func binding<Value: Hashable>(_ path: WritableKeyPath<ThreadFilter, Set<Value>>, _ value: Value) -> Binding<Bool> {
        Binding { filter[keyPath: path].contains(value) } set: { on in
            if on { filter[keyPath: path].insert(value) } else { filter[keyPath: path].remove(value) }
        }
    }
}

/// What a person can do with one conversation, the same in every list. `onOpenWindow`: the Mac's own windows.
struct ThreadActions: View {
    let conversation: Conversation
    @Binding var dialogs: ThreadDialogs
    var onOpenWindow: (() -> Void)?

    var body: some View {
        let store = ThreadsStore.shared
        if let onOpenWindow { Button("Open in a New Window", systemImage: "macwindow.on.rectangle", action: onOpenWindow) }
        if conversation.keepsThreads {
            Button(conversation.pinnedAt == nil ? String(localized: "Pin") : String(localized: "Unpin"),
                   systemImage: conversation.pinnedAt == nil ? "pin" : "pin.slash") {
                Task { await store.setPinned(conversation, conversation.pinnedAt == nil) }
            }
            Button("Rename…", systemImage: "pencil") { dialogs.rename(conversation) }
            Button(conversation.unread == true ? String(localized: "Mark as Read") : String(localized: "Mark as Unread"),
                   systemImage: conversation.unread == true ? "envelope.open" : "envelope.badge") {
                Task { await store.setUnread(conversation, conversation.unread != true) }
            }
        }
        MoveToProjectMenu(conversation: conversation) { dialogs.filing = conversation }
        Button("Details", systemImage: "info.circle") { dialogs.details = conversation }
        Divider()
        if conversation.keepsThreads {
            Button(conversation.archivedAt == nil ? String(localized: "Archive") : String(localized: "Unarchive"),
                   systemImage: conversation.archivedAt == nil ? "archivebox" : "tray.and.arrow.up") {
                Task { await store.setArchived(conversation, conversation.archivedAt == nil) }
            }
        }
        Button("Delete…", systemImage: "trash", role: .destructive) { dialogs.deleting = conversation }
    }
}

struct ThreadDialogs {
    var details: Conversation?
    var deleting: Conversation?
    /// Waits for the project being created for it.
    var filing: Conversation?
    fileprivate(set) var renaming: Conversation?
    fileprivate var title = ""

    mutating func rename(_ conversation: Conversation) {
        title = conversation.title
        renaming = conversation
    }
}

extension View {
    func threadDialogs(_ dialogs: Binding<ThreadDialogs>, onDelete: @escaping (Conversation) -> Void = { _ in }) -> some View {
        modifier(ThreadDialogsModifier(dialogs: dialogs, onDelete: onDelete))
    }
}

private struct ThreadDialogsModifier: ViewModifier {
    @Binding var dialogs: ThreadDialogs
    let onDelete: (Conversation) -> Void

    func body(content: Content) -> some View {
        @Bindable var store = ThreadsStore.shared
        content
            .alert("Rename Conversation", isPresented: present(\.renaming)) {
                TextField("Title", text: $dialogs.title, prompt: Text("Title"))
                Button("Rename") {
                    guard let conversation = dialogs.renaming else { return }
                    let title = dialogs.title
                    Task { await store.rename(conversation, to: title) }
                }
                Button("Cancel", role: .cancel) {}
            } message: {
                Text("This title stays: the bot won't replace it.")
            }
            .confirmationDialog("Delete this conversation?", isPresented: present(\.deleting), titleVisibility: .visible) {
                Button("Delete", role: .destructive) {
                    guard let conversation = dialogs.deleting else { return }
                    onDelete(conversation)
                    Task { await store.delete(conversation) }
                }
                Button("Cancel", role: .cancel) {}
            } message: {
                Text("Its messages are deleted on every device. Archive it to keep them out of the way.")
            }
            .sheet(item: $dialogs.filing) { conversation in
                ProjectFormSheet { project in Task { await store.move(conversation, to: project.id) } }
            }
            .sheet(item: $dialogs.details) { ThreadDetailsView(conversationId: $0.id, opened: $0) }
            .alert("The change wasn't saved", isPresented: Binding(get: { store.failure != nil }, set: { if !$0 { store.failure = nil } })) {
                Button("OK", role: .cancel) {}
            } message: {
                Text(store.failure ?? "")
            }
    }

    private func present(_ path: WritableKeyPath<ThreadDialogs, Conversation?>) -> Binding<Bool> {
        Binding { dialogs[keyPath: path] != nil } set: { if !$0 { dialogs[keyPath: path] = nil } }
    }
}

/// How the conversations stand, in one line.
struct ThreadsSummary: View {
    var showsArchive = false

    var body: some View {
        Text(showsArchive ? String(localized: "Archived Conversations") : Self.text())
            .font(.subheadline).foregroundStyle(Color.text2)
            .contentTransition(.opacity)
    }

    @MainActor static func text(_ conversations: [Conversation]? = nil) -> String {
        let store = ThreadsStore.shared
        let kinds = (conversations ?? store.conversations()).map { store.status($0).kind }
        let waiting = kinds.count { $0 == .waiting }, running = kinds.count { $0 == .running }
        let unread = kinds.count { $0 == .unread }, failed = kinds.count { $0 == .failed }
        let parts = [
            waiting > 0 ? String(localized: "\(waiting) waiting for you") : nil,
            running > 0 ? String(localized: "\(running) running") : nil,
            failed > 0 ? String(localized: "\(failed) failed") : nil,
            unread > 0 ? String(localized: "\(unread) to read") : nil,
        ].compactMap(\.self)
        return parts.isEmpty ? String(localized: "\(kinds.count) conversations") : parts.joined(separator: " · ")
    }
}
