import SwiftUI

/// A project: its worktrees, and how to see it run.
struct CodeProjectView: View {
    @Environment(SessionStore.self) private var session
    @Environment(\.dismiss) private var dismiss
    let id: String
    @State private var store = CodeStore.shared
    @State private var list: CodeWorktrees?
    @State private var error: String?
    @State private var creating = false
    @State private var editsPreview = false
    @State private var confirmsRemoval = false
    @State private var removing: CodeWorktree?

    private var api: (any NuoCodeAPI)? { session.api as? any NuoCodeAPI }

    var body: some View {
        GroupedList {
            if let error {
                Section { Text(error).foregroundStyle(Color.bad) }.listRowBackground(Color.card)
            }
            Section {
                ForEach(list?.worktrees ?? []) { worktree in
                    row(worktree)
                }
                Button { creating = true } label: {
                    Label("New Worktree", systemImage: "plus.circle.fill").foregroundStyle(Color.accentInk)
                }
                .buttonStyle(.plain)
                .disabled(list == nil)
            } header: {
                Text("Worktrees")
            } footer: {
                Text("Each one is a folder with its own branch: several bots can work on the repository at once without stepping on each other.")
            }
            .listRowBackground(Color.card)

            if let project = store.project(id) {
                Section {
                    Button { editsPreview = true } label: {
                        LabeledContent("Preview") {
                            Text(project.preview?.url ?? String(localized: "Not set")).lineLimit(1).truncationMode(.middle)
                        }
                        .foregroundStyle(Color.ink)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                } footer: {
                    Text("The command that starts the development server, and the address it answers at.")
                }
                .listRowBackground(Color.card)
            }
            Section {
                Button("Remove from Nuo", role: .destructive) { confirmsRemoval = true }
            }
            .listRowBackground(Color.card)
        }
        .overlay { if list == nil, error == nil { ProgressView() } }
        .codeBackground()
        .navigationTitle(store.project(id)?.name ?? "")
        .task {
            if !store.loaded { await store.load(session) }
            await load()
        }
        .refreshable { await load() }
        .sheet(isPresented: $creating) {
            NewWorktreeSheet(projectId: id, base: list?.base) { Task { await load() } }
        }
        .sheet(isPresented: $editsPreview) {
            if let project = store.project(id) { PreviewSheet(project: project) }
        }
        .confirmationDialog("Remove this repository from Nuo?", isPresented: $confirmsRemoval, titleVisibility: .visible) {
            Button("Remove", role: .destructive) { Task { await remove() } }
        } message: {
            Text("Nothing is deleted on its machine. Its conversations stay, and their bots go back to their own folder.")
        }
        .confirmationDialog("Delete this worktree?", isPresented: Binding(get: { removing != nil }, set: { if !$0 { removing = nil } }), titleVisibility: .visible, presenting: removing) { worktree in
            Button("Delete", role: .destructive) { Task { await delete(worktree) } }
        } message: { worktree in
            if worktree.changed > 0 {
                Text("Its folder is deleted with \(worktree.changed) files that are not committed. The branch stays.")
            } else {
                Text("Its folder is deleted. The branch stays.")
            }
        }
    }

    @ViewBuilder
    private func row(_ worktree: CodeWorktree) -> some View {
        Group {
            if worktree.missing {
                WorktreeRow(worktree: worktree)
            } else {
                NavigationLink(value: CodeRoute.worktree(ConversationWorktree(projectId: id, path: worktree.path))) { WorktreeRow(worktree: worktree) }
            }
        }
        .contextMenu {
            Button { PlatformPasteboard.copy(worktree.path) } label: { Label("Copy Path", systemImage: "doc.on.doc") }
            if !worktree.main {
                Button(role: .destructive) { removing = worktree } label: { Label("Delete", systemImage: "trash") }
            }
        }
        #if os(iOS)
        .swipeActions {
            if !worktree.main { Button("Delete") { removing = worktree }.tint(Color.bad) }
        }
        #endif
    }

    private func load() async {
        guard let api else { return }
        do {
            list = try await api.codeWorktrees(project: id)
            error = nil
        } catch is CancellationError {
        } catch {
            self.error = error.localizedDescription
        }
    }

    private func delete(_ worktree: CodeWorktree) async {
        do {
            try await api?.removeCodeWorktree(project: id, path: worktree.path, force: worktree.changed > 0)
            await load()
        } catch {
            // Files appeared since the list was read: the next confirmation counts them.
            await load()
            self.error = error.localizedDescription
        }
    }

    private func remove() async {
        do {
            try await api?.removeCodeProject(id: id)
            store.drop(id)
            dismiss()
        } catch {
            self.error = error.localizedDescription
        }
    }
}

struct WorktreeRow: View {
    let worktree: CodeWorktree

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 6) {
                Image(systemName: "arrow.triangle.branch").font(.footnote).foregroundStyle(Color.text2)
                Text(worktree.title).font(.system(.subheadline, design: .monospaced).weight(.medium)).foregroundStyle(Color.ink).lineLimit(1).truncationMode(.middle)
                if worktree.main { Badge(text: String(localized: "Main folder")) }
            }
            Text(WorktreeSummary.text(worktree)).font(.footnote).foregroundStyle(worktree.missing ? Color.bad : Color.text2).lineLimit(1)
        }
        .padding(.vertical, 2)
    }
}

enum WorktreeSummary {
    static func text(_ worktree: CodeWorktree) -> String {
        if worktree.missing { return String(localized: "Its folder is gone") }
        var parts: [String] = []
        if worktree.changed > 0 { parts.append(String(localized: "\(worktree.changed) files not committed")) }
        if worktree.commits > 0 { parts.append(String(localized: "\(worktree.commits) commits")) }
        if worktree.upstream != nil, worktree.ahead > 0 { parts.append(String(localized: "\(worktree.ahead) to push")) }
        if worktree.behind > 0 { parts.append(String(localized: "\(worktree.behind) to pull")) }
        return parts.isEmpty ? String(localized: "No change") : parts.joined(separator: " · ")
    }
}

struct NewWorktreeSheet: View {
    @Environment(SessionStore.self) private var session
    @Environment(\.dismiss) private var dismiss
    let projectId: String
    let base: String?
    let onCreated: () -> Void
    @State private var branch = ""
    @State private var error: String?
    @State private var saving = false

    var body: some View {
        NavigationStack {
            GroupedList {
                Section {
                    TextField("Branch", text: $branch, prompt: Text(verbatim: "feat/opening-hours"))
                        .font(.system(.body, design: .monospaced))
                        .autocorrectionDisabled()
                        #if os(iOS)
                        .textInputAutocapitalization(.never)
                        .keyboardType(.URL)
                        #endif
                        .onSubmit { Task { await save() } }
                } footer: {
                    if let base { Text("A new branch starts from \(base), up to date. An existing one is checked out as it is.") }
                }
                .listRowBackground(Color.card)
                if let error {
                    Section { Text(error).foregroundStyle(Color.bad) }.listRowBackground(Color.card)
                }
            }
            .disabled(saving)
            .overlay { if saving { ProgressView() } }
            .codeBackground()
            .dismissesKeyboardOnTouch(scroll: .interactively)
            .navigationTitle("New Worktree")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() }.tint(Color.ink) }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Create") { Task { await save() } }.disabled(saving || branch.trimmingCharacters(in: .whitespaces).isEmpty)
                }
            }
        }
        #if os(macOS)
        .frame(width: 440, height: 240)
        #endif
        .interactiveDismissDisabled(saving)
    }

    private func save() async {
        guard let api = session.api as? any NuoCodeAPI, !saving else { return }
        saving = true
        defer { saving = false }
        do {
            _ = try await api.createCodeWorktree(project: projectId, branch: branch.trimmingCharacters(in: .whitespaces))
            onCreated()
            dismiss()
        } catch {
            self.error = error.localizedDescription
        }
    }
}

struct PreviewSheet: View {
    @Environment(SessionStore.self) private var session
    @Environment(\.dismiss) private var dismiss
    let project: CodeProject
    @State private var command = ""
    @State private var url = ""
    @State private var error: String?

    var body: some View {
        NavigationStack {
            GroupedList {
                Section {
                    TextField("Command", text: $command, prompt: Text(verbatim: "bun run dev"))
                    TextField("Address", text: $url, prompt: Text(verbatim: "http://localhost:5173"))
                        #if os(iOS)
                        .keyboardType(.URL)
                        #endif
                } footer: {
                    Text("The command is typed in a terminal of the worktree, on \(project.targetName). The address opens in that machine's browser, so localhost is that machine.")
                        .font(.footnote)
                }
                .font(.system(.body, design: .monospaced))
                .autocorrectionDisabled()
                #if os(iOS)
                .textInputAutocapitalization(.never)
                #endif
                .listRowBackground(Color.card)
                if let error {
                    Section { Text(error).foregroundStyle(Color.bad) }.listRowBackground(Color.card)
                }
            }
            .codeBackground()
            .dismissesKeyboardOnTouch(scroll: .interactively)
            .navigationTitle("Preview")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() }.tint(Color.ink) }
                ToolbarItem(placement: .confirmationAction) { Button("Save") { Task { await save() } } }
            }
        }
        #if os(macOS)
        .frame(width: 480, height: 300)
        #endif
        .onAppear {
            command = project.preview?.command ?? ""
            url = project.preview?.url ?? ""
        }
    }

    private func save() async {
        guard let api = session.api as? any NuoCodeAPI else { return }
        let command = command.trimmingCharacters(in: .whitespaces), url = url.trimmingCharacters(in: .whitespaces)
        let preview: CodeProject.Preview? = url.isEmpty ? nil : .init(command: command.isEmpty ? nil : command, url: url)
        do {
            CodeStore.shared.put(try await api.updateCodeProject(id: project.id, CodeProjectChange(preview: .some(preview))))
            dismiss()
        } catch {
            self.error = error.localizedDescription
        }
    }
}
