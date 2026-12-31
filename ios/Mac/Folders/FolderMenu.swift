import SwiftUI

/// The folder of this Mac the bot works in, beside the composer's field. Shown once one is picked: the « + » menu picks it.
struct FolderMenu: View {
    @Bindable var store: ConversationStore

    var body: some View {
        if let folder = store.folder {
            Menu {
                FolderMenuItems(store: store)
            } label: {
                HStack(spacing: 4) {
                    Image(systemName: "folder")
                    Text(folder.name).lineLimit(1).truncationMode(.middle).frame(maxWidth: 160)
                }
                .font(.callout)
                .foregroundStyle(Color.text2)
                .frame(height: 32)
            }
            .menuStyle(.borderlessButton)
            .menuIndicator(.hidden)
            .fixedSize()
            // The pop-up button ignores its label's frame and sits on the composer row's baseline: a box of the same
            // height as the + button centers it on that button instead.
            .frame(height: 32)
            .help(String(localized: "Working folder: \(folder.path)"))
        }
    }
}

struct FolderMenuItems: View {
    @Bindable var store: ConversationStore
    @State private var access = FolderAccess.shared

    var body: some View {
        Button { select(nil) } label: {
            if store.folder == nil { Label("No folder", systemImage: "checkmark") } else { Text("No folder") }
        }
        if !access.folders.isEmpty {
            Section("Recents") {
                ForEach(access.folders.prefix(8)) { folder in
                    Button { select(folder) } label: {
                        if store.folder?.path == folder.path { Label(folder.name, systemImage: "checkmark") } else { Text(folder.name) }
                    }
                    .help(folder.path)
                }
            }
        }
        Divider()
        Button("Open a Folder…") {
            if let folder = access.choose() { select(folder) }
        }
    }

    private func select(_ folder: LocalFolder?) {
        store.folder = folder?.prompt
        if let conversationId = store.conversation?.id { access.assign(folder, to: conversationId) }
    }
}

/// A new conversation keeps the folder picked before its first message; an existing one gets its own back.
struct RestoresFolder: ViewModifier {
    let store: ConversationStore

    func body(content: Content) -> some View {
        content.onChange(of: store.conversation?.id, initial: true) { _, id in
            guard let id else { return }
            let access = FolderAccess.shared
            if let saved = access.folder(for: id) {
                store.folder = saved.prompt
            } else if let picked = store.folder, let folder = access.folders.first(where: { $0.path == picked.path }) {
                access.assign(folder, to: id)
            }
        }
    }
}
