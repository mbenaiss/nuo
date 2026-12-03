import QuickLook
import SwiftUI

/// What every conversation of a project gets: its instructions, its files, its repositories.
struct ProjectInfoView: View {
    let id: String
    @Environment(SessionStore.self) private var session
    @State private var editing = false
    @State private var importing = false
    @State private var choosesRepositories = false
    @State private var download: (file: String, got: Int, task: Task<Void, Never>)?
    @State private var failure: String?
    @State private var preview: URL?
    @State private var removing: NuoProjectFile?
    @State private var deleting: NuoProject?
    @State private var dropping = false

    private var store: ProjectsStore { .shared }

    var body: some View {
        if let project = store.project(id) {
            GroupedList {
                instructions(project)
                files(project)
                if session.ownsComputers { repositories(project) }
                Section {
                    Button("Delete Project", role: .destructive) { deleting = project }
                }
                .listRowBackground(Color.card)
            }
            .scrollContentBackground(.hidden)
            .background(Color.canvas)
            .sheet(isPresented: $editing) { ProjectFormSheet(project: project) }
            .sheet(isPresented: $choosesRepositories) { ProjectRepositoriesSheet(project: project) }
            .quickLookPreview($preview)
            .onDisappear { download?.task.cancel() }
            .projectDialogs(deleting: $deleting)
        }
    }

    private func instructions(_ project: NuoProject) -> some View {
        Section {
            if project.instructions.isEmpty {
                Button { editing = true } label: { Label("Write Instructions", systemImage: "plus.circle.fill").foregroundStyle(Color.accent) }
                    .buttonStyle(.plain)
            } else {
                Text(project.instructions).foregroundStyle(Color.ink).textSelection(.enabled).frame(maxWidth: .infinity, alignment: .leading)
                Button("Edit") { editing = true }.foregroundStyle(Color.accent).buttonStyle(.plain)
            }
        } header: {
            Text("Instructions")
        } footer: {
            Text("Followed by every bot in the conversations of this project, on top of its own.")
        }
        .listRowBackground(Color.card)
    }

    private func files(_ project: NuoProject) -> some View {
        Section {
            ForEach(project.files) { file in row(file) }
            if let upload = store.uploads[id] {
                sending(upload)
            } else {
                Button { importing = true } label: {
                    Label("Add Files", systemImage: "plus.circle.fill").foregroundStyle(Color.accent).frame(maxWidth: .infinity, alignment: .leading).contentShape(Rectangle())
                }
                .buttonStyle(.plain)
            }
            ForEach((store.refused[id] ?? []) + (failure.map { [$0] } ?? []), id: \.self) { Text($0).font(.callout).foregroundStyle(Color.bad) }
        } header: {
            Text("Files")
        } footer: {
            Text("Each bot reads its own copy of them: what it changes there stays out of the project.")
        }
        .listRowBackground(dropping ? Color.accentSoft : Color.card)
        .fileImporter(isPresented: $importing, allowedContentTypes: [.item], allowsMultipleSelection: true) { result in
            if case let .success(urls) = result { store.add(urls, to: id) }
        }
        #if os(macOS)
        .dropDestination(for: URL.self) { urls, _ in
            let files = urls.filter { $0.isFileURL && !$0.hasDirectoryPath }
            guard !files.isEmpty, store.uploads[id] == nil else { return false }
            store.add(files, to: id)
            return true
        } isTargeted: { dropping = $0 }
        #endif
        .confirmationDialog("Remove “\(removing?.name ?? "")”?", isPresented: Binding { removing != nil } set: { if !$0 { removing = nil } }, titleVisibility: .visible, presenting: removing) { file in
            Button("Remove", role: .destructive) { Task { await store.remove(file, from: id) } }
        } message: { _ in
            Text("The bots of this project no longer have it.")
        }
    }

    private func sending(_ upload: ProjectsStore.Upload) -> some View {
        HStack(spacing: 12) {
            Image(systemName: "arrow.up.circle").foregroundStyle(Color.accentInk).frame(width: 24)
            VStack(alignment: .leading, spacing: 4) {
                Text(upload.name).foregroundStyle(Color.ink).lineLimit(1).truncationMode(.middle)
                ProgressView(value: Double(upload.sent), total: Double(max(upload.size, 1))).tint(Color.accent)
                Text(amount(upload.sent, of: upload.size)).font(.caption).foregroundStyle(Color.text2).monospacedDigit()
                #if os(iOS)
                if upload.size > 100_000_000 { Text("Keep Nuo open until it ends.").font(.caption).foregroundStyle(Color.text2) }
                #endif
            }
            stop { store.stopAdding(to: id) }
        }
    }

    private func stop(_ action: @escaping () -> Void) -> some View {
        Button("Stop", systemImage: "xmark.circle.fill", action: action).labelStyle(.iconOnly).buttonStyle(.plain).foregroundStyle(Color.text3)
    }

    private func amount(_ done: Int, of size: Int) -> String {
        String(localized: "\(Int64(done).formatted(.byteCount(style: .file))) of \(Int64(size).formatted(.byteCount(style: .file)))")
    }

    private func row(_ file: NuoProjectFile) -> some View {
        HStack(spacing: 12) {
            openButton(file)
            if download?.file == file.id { stop { download?.task.cancel() } }
        }
        .contextMenu { Button("Remove…", systemImage: "trash", role: .destructive) { removing = file } }
        #if os(iOS)
        // No destructive role: the row would leave before the confirmation.
        .swipeActions { Button("Remove", systemImage: "trash") { removing = file }.tint(Color.bad) }
        #endif
    }

    private func openButton(_ file: NuoProjectFile) -> some View {
        Button { open(file) } label: {
            HStack(spacing: 12) {
                Image(systemName: symbol(file)).foregroundStyle(Color.accentInk).frame(width: 24)
                VStack(alignment: .leading, spacing: 2) {
                    Text(file.name).foregroundStyle(Color.ink).lineLimit(1).truncationMode(.middle)
                    Text(download.map { $0.file == file.id } == true ? amount(download?.got ?? 0, of: file.size) : Int64(file.size).formatted(.byteCount(style: .file)))
                        .font(.caption).foregroundStyle(Color.text2).monospacedDigit()
                }
                Spacer(minLength: 8)
                if download?.file == file.id { ProgressView().controlSize(.small) }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .disabled(download != nil)
    }

    private func repositories(_ project: NuoProject) -> some View {
        Section {
            ForEach(project.repositories) { repository in
                Button { WorkspaceRouter.shared.showRepository(repository.id) } label: {
                    HStack(spacing: 12) {
                        Image(systemName: "chevron.left.forwardslash.chevron.right").foregroundStyle(Color.accentInk).frame(width: 24)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(repository.name).foregroundStyle(Color.ink).lineLimit(1)
                            Text("\(repository.targetName) · \(repository.path)").font(.caption).foregroundStyle(Color.text2).lineLimit(1).truncationMode(.middle)
                        }
                        Spacer(minLength: 8)
                        Image(systemName: "chevron.right").font(.caption.weight(.semibold)).foregroundStyle(Color.text3)
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
            }
            Button { choosesRepositories = true } label: {
                Label("Choose Repositories", systemImage: "plus.circle.fill").foregroundStyle(Color.accent)
            }
            .buttonStyle(.plain)
        } header: {
            Text("Git Repositories")
        } footer: {
            Text("A conversation that starts to work in one of them joins this project.")
        }
        .listRowBackground(Color.card)
    }

    private func symbol(_ file: NuoProjectFile) -> String {
        switch file.mime {
        case _ where file.mime.hasPrefix("image/"): "photo"
        case "application/pdf": "doc.richtext"
        case "text/csv", _ where file.mime.contains("sheet") || file.mime.contains("excel"): "tablecells"
        default: "doc.text"
        }
    }

    private func open(_ file: NuoProjectFile) {
        failure = nil
        download = (file.id, 0, Task {
            do {
                preview = try await store.download(file, of: id) { download?.got = $0 }
            } catch {
                if !Task.isCancelled { failure = String(localized: "Could not fetch “\(file.name)”.") }
            }
            download = nil
        })
    }
}

/// Which of the repositories followed in the Code screen belong to a project.
private struct ProjectRepositoriesSheet: View {
    let project: NuoProject
    @Environment(SessionStore.self) private var session
    @Environment(\.dismiss) private var dismiss
    @State private var code = CodeStore.shared
    @State private var chosen: Set<String> = []
    @State private var saving = false
    @State private var error: String?

    var body: some View {
        NavigationStack {
            GroupedList {
                Section {
                    if code.loaded, code.projects.isEmpty { Text("No repository yet. Add one in the Code screen.").foregroundStyle(Color.text2) }
                    ForEach(code.projects) { repository in
                        Toggle(isOn: Binding { chosen.contains(repository.id) } set: { on in
                            if on { chosen.insert(repository.id) } else { chosen.remove(repository.id) }
                        }) {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(repository.name).foregroundStyle(Color.ink)
                                Text(other(repository).map { String(localized: "In “\($0.name)”") } ?? "\(repository.targetName) · \(repository.path)")
                                    .font(.caption).foregroundStyle(Color.text2).lineLimit(1).truncationMode(.middle)
                            }
                        }
                    }
                } footer: {
                    Text("A repository is in one project at most: choosing it here takes it out of the other.")
                }
                .listRowBackground(Color.card)
                if let error = error ?? code.error {
                    Section { Text(error).foregroundStyle(Color.bad) }.listRowBackground(Color.card)
                }
            }
            .codeBackground()
            .navigationTitle("Git Repositories")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button("Save") { Task { await save() } }.disabled(saving || !code.loaded || code.error != nil) }
            }
        }
        #if os(macOS)
        .frame(width: 460, height: 360)
        #endif
        .onAppear { chosen = Set(project.repositories.map(\.id)) }
        .task { await code.load(session) }
    }

    private func other(_ repository: CodeProject) -> NuoProject? {
        ProjectsStore.shared.projects.first { $0.id != project.id && $0.repositories.contains { $0.id == repository.id } }
    }

    private func save() async {
        saving = true
        defer { saving = false }
        do {
            // One removed from the Code screen since is refused by the gateway.
            let known = Set(code.projects.map(\.id))
            try await ProjectsStore.shared.update(project.id, NuoProjectChange(repositories: chosen.intersection(known).sorted()))
            dismiss()
        } catch {
            self.error = error.localizedDescription
        }
    }
}
