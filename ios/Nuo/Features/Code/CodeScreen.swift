import SwiftUI

enum CodeRoute: Hashable, Sendable {
    case project(String)
    case worktree(ConversationWorktree)
}

/// The owner's git projects: worktrees, changes, pull requests, and a preview of what runs.
struct CodeScreen: View {
    @Environment(WorkspaceRouter.self) private var workspace
    let onClose: () -> Void
    @State private var path: [CodeRoute] = []

    var body: some View {
        NavigationStack(path: $path) {
            CodeProjectsView()
                #if os(iOS)
                .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Done", action: onClose).tint(Color.ink) } }
                #endif
                .navigationDestination(for: CodeRoute.self) { route in
                    switch route {
                    case let .project(id): CodeProjectView(id: id)
                    case let .worktree(worktree): CodeWorktreeView(worktree: worktree, onLeave: onClose).id(worktree)
                    }
                }
        }
        .onAppear(perform: openAsked)
        .onChange(of: workspace.codeWorktree) { _, _ in openAsked() }
        .onChange(of: workspace.codeRepository) { _, _ in openAsked() }
    }

    private func openAsked() {
        if let repository = workspace.codeRepository {
            workspace.codeRepository = nil
            path = [.project(repository)]
        }
        guard let worktree = workspace.codeWorktree else { return }
        workspace.codeWorktree = nil
        path = [.project(worktree.projectId), .worktree(worktree)]
    }
}

private struct CodeProjectsView: View {
    @Environment(SessionStore.self) private var session
    @State private var store = CodeStore.shared
    @State private var adding = false

    var body: some View {
        GroupedList {
            if let error = store.error {
                Section { Text(error).foregroundStyle(Color.bad) }.listRowBackground(Color.card)
            }
            Section {
                ForEach(store.projects) { project in
                    NavigationLink(value: CodeRoute.project(project.id)) { ProjectRow(project: project) }
                }
                Button { adding = true } label: {
                    Label("Add a Repository", systemImage: "plus.circle.fill").foregroundStyle(Color.accentInk)
                }
                .buttonStyle(.plain)
            } footer: {
                Text("A git repository on the gateway's machine or on one of your computers. See what your bots change in it, give each task its own worktree, and follow its pull request.")
            }
            .listRowBackground(Color.card)
        }
        .overlay { if !store.loaded { ProgressView() } }
        .codeBackground()
        .navigationTitle("Code")
        .task { await store.load(session) }
        .refreshable { await store.load(session) }
        .sheet(isPresented: $adding) { AddProjectSheet() }
    }
}

struct ProjectRow: View {
    let project: CodeProject

    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: "chevron.left.forwardslash.chevron.right").font(.body.weight(.medium)).foregroundStyle(Color.ink).frame(width: 28)
            VStack(alignment: .leading, spacing: 3) {
                Text(project.name).foregroundStyle(Color.ink).lineLimit(1)
                HStack(spacing: 5) {
                    Circle().fill(project.online ? Color.good : Color.text3).frame(width: 7, height: 7)
                    Text("\(project.targetName) · \(project.path)").font(.footnote).foregroundStyle(Color.text2).lineLimit(1).truncationMode(.middle)
                }
            }
        }
    }
}

private struct AddProjectSheet: View {
    @Environment(SessionStore.self) private var session
    @Environment(\.dismiss) private var dismiss
    @State private var computers = ComputersStore.shared
    @State private var target = TerminalInfo.gateway
    @State private var path = ""
    @State private var error: String?
    @State private var saving = false

    var body: some View {
        NavigationStack {
            GroupedList {
                Section {
                    Picker("Machine", selection: $target) {
                        Text("The gateway's machine").tag(TerminalInfo.gateway)
                        ForEach(computers.list.filter(\.access.commands)) { Text($0.name).tag($0.id) }
                    }
                    TextField("Folder", text: $path, prompt: Text(verbatim: "~/Projects/recipes"))
                        .font(.system(.body, design: .monospaced))
                        .autocorrectionDisabled()
                        #if os(iOS)
                        .textInputAutocapitalization(.never)
                        .keyboardType(.URL)
                        #endif
                        .onSubmit { Task { await save() } }
                } footer: {
                    Text("The path of the repository on that machine. A computer appears here once its commands are on in Settings, under Computers.")
                }
                .listRowBackground(Color.card)
                if let error {
                    Section { Text(error).foregroundStyle(Color.bad) }.listRowBackground(Color.card)
                }
            }
            .codeBackground()
            .dismissesKeyboardOnTouch(scroll: .interactively)
            .navigationTitle("Add a Repository")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() }.tint(Color.ink) }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Add") { Task { await save() } }.disabled(saving || path.trimmingCharacters(in: .whitespaces).isEmpty)
                }
            }
        }
        #if os(macOS)
        .frame(width: 480, height: 300)
        #endif
        .task { await computers.load(session) }
    }

    private func save() async {
        guard let api = session.api as? any NuoCodeAPI, !saving else { return }
        saving = true
        defer { saving = false }
        do {
            CodeStore.shared.put(try await api.addCodeProject(path: path.trimmingCharacters(in: .whitespaces), target: target))
            dismiss()
        } catch {
            self.error = error.localizedDescription
        }
    }
}

extension View {
    func codeBackground() -> some View {
        #if os(iOS)
        scrollContentBackground(.hidden).background(Color.canvas).navigationBarTitleDisplayMode(.inline)
        #else
        self
        #endif
    }
}
