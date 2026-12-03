import SwiftUI

struct ThreadsSidebarRow: View {
    @Environment(MacNavigator.self) private var navigator

    var body: some View {
        let store = ThreadsStore.shared
        let running = store.running
        Label {
            HStack(spacing: 6) {
                Text("Conversations").lineLimit(1).layoutPriority(1)
                if running > 0 {
                    Spacer(minLength: 0)
                    RunningBadge(label: running.formatted()).fixedSize().help("\(running) running")
                }
            }
        } icon: {
            Image(systemName: "bubble.left.and.bubble.right")
        }
        .badge(store.attention)
        .contextMenu { Button("New Conversation…") { navigator.newThread() } }
    }
}

/// Which conversation the chat shows: its title can change while it is open.
struct ChatTitles: ViewModifier {
    let conversationId: String?
    let subtitle: String

    func body(content: Content) -> some View {
        let title = ThreadsStore.shared.conversation(id: conversationId)?.title ?? ""
        content.navigationSubtitle(title.isEmpty ? subtitle : "\(title) · \(subtitle)")
    }
}

struct ChatDetailsButton: View {
    let conversation: Conversation
    @State private var shown: Conversation?

    var body: some View {
        Button { shown = conversation } label: { Label("Details", systemImage: "info.circle") }
            .help("Details of this conversation")
            .sheet(item: $shown) { ThreadDetailsView(conversationId: $0.id, opened: $0) }
    }
}

/// A chat in the window the user works in is the one they read.
struct ReadsWhenActive: ViewModifier {
    let store: ConversationStore
    @Environment(\.appearsActive) private var appearsActive

    func body(content: Content) -> some View {
        content.onChange(of: appearsActive) { _, active in
            guard active, !store.detached else { return }
            AnswerNotifier.shared.visibleChat = store
            ThreadsStore.shared.readVisibleChat()
        }
    }
}

struct NewThreadFolderMenu: View {
    @Binding var folder: PromptFolder?
    @State private var access = FolderAccess.shared

    var body: some View {
        Menu {
            Button("No folder") { folder = nil }
            if !access.folders.isEmpty {
                Section("Recents") {
                    ForEach(access.folders.prefix(8)) { recent in
                        Button(recent.name) { folder = recent.prompt }.help(recent.path)
                    }
                }
            }
            Divider()
            Button("Open a Folder…") { if let picked = access.choose() { folder = picked.prompt } }
        } label: {
            Label(folder?.name ?? String(localized: "Folder on this Mac"), systemImage: folder == nil ? "folder" : "folder.fill")
        }
        .menuStyle(.borderlessButton)
        .fixedSize()
        .help(folder?.path ?? String(localized: "Pick a folder on this Mac for the bot"))
    }
}
