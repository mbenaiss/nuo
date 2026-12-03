import SwiftUI

/// Every conversation with every bot, on the iPhone.
struct ThreadsView: View {
    @Environment(SessionStore.self) private var session
    @Environment(AppRouter.self) private var router
    @State private var state = ThreadListState()
    @State private var showsNew = ThreadsView.opensNew

    private static var opensNew: Bool { demo("threadsnew") }

    private static func demo(_ screen: String) -> Bool {
        let arguments = ProcessInfo.processInfo.arguments
        return arguments.contains("-demo") && arguments.contains(screen)
    }

    var body: some View {
        @Bindable var store = ThreadsStore.shared
        List {
            ThreadsSummary(showsArchive: state.showsArchive)
                .listRowBackground(Color.clear)
                .listRowSeparator(.hidden)
                .listRowInsets(EdgeInsets(top: 0, leading: Spacing.gutter, bottom: 4, trailing: Spacing.gutter))
            ThreadSections(state: state)
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .background(Color.canvas)
        .overlay { if !store.loaded { ProgressView() } }
        .navigationTitle("Conversations")
        .navigationBarTitleDisplayMode(.large)
        .searchable(text: $state.query, prompt: "Topic, word, name…")
        .toolbar {
            ToolbarItemGroup(placement: .topBarTrailing) {
                ThreadArrangeMenu(arrangement: $store.arrangement, filter: $state.filter, showsArchive: $state.showsArchive)
                Button {
                    Haptics.tap()
                    showsNew = true
                } label: { Label("New Conversation", systemImage: "square.and.pencil") }
            }
        }
        .sheet(isPresented: $showsNew) { NewThreadSheet { _ in } }
        .threadDialogs($state.dialogs)
        .refreshable { await store.load() }
        .task {
            await store.load()
            if Self.demo("threadsdetails") { state.dialogs.details = store.conversation(id: "c-code-refund") }
        }
        .task(id: state.showsArchive) { if state.showsArchive { await store.loadArchive() } }
        .task(id: state.trimmed) { await state.search(api: session.api) }
    }
}

/// The rows of a list of conversations, for all the bots or one.
struct ThreadSections: View {
    @Bindable var state: ThreadListState
    var botId: String?
    @Environment(AppRouter.self) private var router

    private var store: ThreadsStore { .shared }

    var body: some View {
        let sections = state.sections(botId: botId)
        if sections.isEmpty, store.loaded, !state.searches || state.answered == state.trimmed {
            empty.listRowBackground(Color.clear).listRowSeparator(.hidden)
        }
        ForEach(sections) { section in
            Section {
                ForEach(section.items) { item in row(item) }
            } header: {
                if let title = section.title { SectionHeader(title: title) }
            }
        }
    }

    private func row(_ item: ThreadItem) -> some View {
        let conversation = item.conversation
        return Button {
            Haptics.tap()
            router.openChat(botId: conversation.botId, conversationId: conversation.id, useDraft: conversation.useDraft)
        } label: {
            ThreadRow(item: item, showsBot: botId == nil, showsFolder: !(item.folder?.kind == .bot && botId != nil), showsProject: state.showsProject(item), snippet: state.snippet(item.id))
        }
        .buttonStyle(.plain)
        .listRowBackground(botId == nil ? Color.canvas : Color.card)
        .contextMenu { ThreadActions(conversation: conversation, dialogs: $state.dialogs) }
        .swipeActions(edge: .leading, allowsFullSwipe: true) {
            if conversation.keepsThreads {
                Button(conversation.pinnedAt == nil ? String(localized: "Pin") : String(localized: "Unpin"), systemImage: conversation.pinnedAt == nil ? "pin" : "pin.slash") {
                    Task { await store.setPinned(conversation, conversation.pinnedAt == nil) }
                }
                .tint(Color.accent)
            }
        }
        .swipeActions(edge: .trailing, allowsFullSwipe: conversation.keepsThreads) {
            if conversation.keepsThreads {
                Button(conversation.archivedAt == nil ? String(localized: "Archive") : String(localized: "Unarchive"), systemImage: conversation.archivedAt == nil ? "archivebox" : "tray.and.arrow.up") {
                    Haptics.success()
                    Task { await store.setArchived(conversation, conversation.archivedAt == nil) }
                }
                .tint(Color.text2)
            }
            // No destructive role: the row would leave before the confirmation.
            Button("Delete", systemImage: "trash") { state.dialogs.deleting = conversation }.tint(Color.bad)
        }
    }

    private var empty: some View {
        let reason = state.emptyReason()
        return VStack(spacing: 12) {
            WorkspaceEmptyState(symbol: "bubble.left.and.bubble.right", title: reason.title, message: reason.message)
            if !state.filter.isEmpty, !state.searches { Button("Show All") { state.filter = ThreadFilter() }.buttonStyle(.bordered) }
        }
        .frame(maxWidth: .infinity)
        .padding(.top, 24)
    }
}

struct AttentionBadge: View {
    let count: Int

    var body: some View {
        if count > 0 {
            Text(count, format: .number)
                .font(.caption.weight(.bold)).monospacedDigit().foregroundStyle(.white)
                .padding(.horizontal, 7).frame(minWidth: 22, minHeight: 22)
                .background(Color.accent, in: Capsule())
                .accessibilityLabel("\(count) to look at")
        }
    }
}

/// The way to the list, on the home screen: how many work, how many wait.
struct ThreadsHomeCard: View {
    @Environment(AppRouter.self) private var router

    var body: some View {
        let attention = ThreadsStore.shared.attention
        Button {
            Haptics.tap()
            router.path.append(.threads)
        } label: {
            HStack(spacing: 12) {
                Image(systemName: "bubble.left.and.bubble.right")
                    .font(.body.weight(.medium))
                    .foregroundStyle(Color.accentInk)
                    .frame(width: 38, height: 38)
                    .background(Color.accentSoft, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                VStack(alignment: .leading, spacing: 2) {
                    Text("Conversations").font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                    Text(ThreadsSummary.text()).font(.subheadline).foregroundStyle(Color.text2).lineLimit(2).multilineTextAlignment(.leading)
                }
                Spacer(minLength: 0)
                AttentionBadge(count: attention)
                Image(systemName: "chevron.right").font(.caption.weight(.semibold)).foregroundStyle(Color.text3)
            }
            .padding(12)
            .background(Color.card, in: RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: Radius.md, style: .continuous).strokeBorder(Color.line))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}
