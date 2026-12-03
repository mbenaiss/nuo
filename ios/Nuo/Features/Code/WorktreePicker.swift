import SwiftUI

/// Chooses the project and the worktree a conversation works in.
struct WorktreePicker: View {
    @Environment(SessionStore.self) private var session
    @Environment(\.dismiss) private var dismiss
    let store: ConversationStore
    @State private var code = CodeStore.shared
    @State private var lists: [String: CodeWorktrees] = [:]
    @State private var creatingIn: CodeProject?
    @State private var error: String?
    @State private var saving = false

    private var current: ConversationWorktree? { store.conversation?.worktree }

    var body: some View {
        NavigationStack {
            GroupedList {
                if let error = error ?? code.error {
                    Section { Text(error).foregroundStyle(Color.bad) }.listRowBackground(Color.card)
                }
                if code.loaded, code.projects.isEmpty, code.error == nil {
                    Section {
                        Text("No repository yet. Add one in the Code screen.").foregroundStyle(Color.text2)
                    }
                    .listRowBackground(Color.card)
                }
                if current != nil {
                    Section {
                        Button("Go Back to the Bot's Own Folder") { Task { await choose(nil) } }.foregroundStyle(Color.accent).buttonStyle(.plain)
                    }
                    .listRowBackground(Color.card)
                }
                ForEach(code.projects) { project in
                    Section {
                        if project.online {
                            ForEach(lists[project.id]?.worktrees.filter { !$0.missing } ?? []) { worktree in
                                let value = ConversationWorktree(projectId: project.id, path: worktree.path)
                                Button { Task { await choose(value) } } label: {
                                    HStack {
                                        WorktreeRow(worktree: worktree)
                                        Spacer(minLength: 0)
                                        if value == current { Image(systemName: "checkmark").foregroundStyle(Color.accent) }
                                    }
                                    .contentShape(Rectangle())
                                }
                                .buttonStyle(.plain)
                            }
                            Button { creatingIn = project } label: { Label("New Worktree", systemImage: "plus.circle.fill").foregroundStyle(Color.accent) }
                                .buttonStyle(.plain)
                        } else {
                            Text("\(project.targetName) is offline").foregroundStyle(Color.text2)
                        }
                    } header: {
                        Text(project.name)
                    }
                    .listRowBackground(Color.card)
                }
            }
            .disabled(saving)
            .overlay { if !code.loaded { ProgressView() } }
            .codeBackground()
            .navigationTitle("Work in a Repository")
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close") { dismiss() } } }
        }
        #if os(macOS)
        .frame(width: 520, height: 480)
        #endif
        .task {
            await code.load(session)
            await withTaskGroup(of: Void.self) { group in
                for project in code.projects where project.online { group.addTask { await load(project.id) } }
            }
        }
        .sheet(item: $creatingIn) { project in
            NewWorktreeSheet(projectId: project.id, base: lists[project.id]?.base) { Task { await load(project.id) } }
        }
    }

    private func load(_ id: String) async {
        guard let api = session.api as? any NuoCodeAPI else { return }
        do {
            lists[id] = try await api.codeWorktrees(project: id)
        } catch is CancellationError {
        } catch {
            self.error = error.localizedDescription
        }
    }

    private func choose(_ worktree: ConversationWorktree?) async {
        saving = true
        defer { saving = false }
        do {
            try await store.work(in: worktree)
            dismiss()
        } catch {
            self.error = error.localizedDescription
        }
    }
}

#if os(iOS)
/// Where the conversation's bot works, and the way to what it changed there.
struct WorktreeChip: View {
    let worktree: ConversationWorktree

    var body: some View {
        Button {
            Haptics.tap()
            WorkspaceRouter.shared.showCode(worktree)
        } label: {
            HStack(spacing: 6) {
                Image(systemName: "plus.forwardslash.minus").font(.caption.weight(.semibold))
                Text(worktree.folder).font(.footnote.weight(.medium)).lineLimit(1).truncationMode(.middle)
            }
            .foregroundStyle(Color.ink)
            .padding(.horizontal, 12)
            .padding(.vertical, 7)
            .background(Color.card, in: Capsule())
            .overlay(Capsule().strokeBorder(Color.line))
            .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Changes in \(worktree.folder)")
    }
}
#endif
