#if os(iOS)
import SwiftUI

/// The projects, on the iPhone.
struct ProjectsView: View {
    @Environment(AppRouter.self) private var router
    @State private var creating = false
    @State private var editing: NuoProject?
    @State private var deleting: NuoProject?

    var body: some View {
        let store = ProjectsStore.shared
        List {
            ForEach(store.projects) { project in
                Button {
                    Haptics.tap()
                    router.path.append(.project(project.id))
                } label: { ProjectsListRow(project: project) }
                    .buttonStyle(.plain)
                    .listRowBackground(Color.card)
                    .contextMenu {
                        Button("Edit", systemImage: "pencil") { editing = project }
                        Button("Delete…", systemImage: "trash", role: .destructive) { deleting = project }
                    }
            }
        }
        .scrollContentBackground(.hidden)
        .background(Color.canvas)
        .overlay {
            if !store.loaded {
                ProgressView()
            } else if store.projects.isEmpty {
                VStack(spacing: 16) {
                    WorkspaceEmptyState(symbol: ProjectSymbol.name, title: String(localized: "No projects yet"),
                                        message: store.error ?? String(localized: "A project brings conversations together, with instructions and files that every bot gets."))
                    Button("New Project") { creating = true }.buttonStyle(InkButtonStyle())
                }
            }
        }
        .navigationTitle("Projects")
        .navigationBarTitleDisplayMode(.large)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button { creating = true } label: { Label("New Project", systemImage: "plus") }
            }
        }
        .sheet(isPresented: $creating) { ProjectFormSheet { router.path.append(.project($0.id)) } }
        .sheet(item: $editing) { ProjectFormSheet(project: $0) }
        .projectDialogs(deleting: $deleting)
        .refreshable { await store.load() }
    }
}

private struct ProjectsListRow: View {
    let project: NuoProject

    var body: some View {
        let store = ThreadsStore.shared
        let conversations = store.conversations(projectId: project.id)
        let attention = conversations.count { store.needsAttention($0) }
        HStack(spacing: 12) {
            ProjectTile()
            VStack(alignment: .leading, spacing: 2) {
                Text(project.name).font(.body.weight(.medium)).foregroundStyle(Color.ink).lineLimit(1)
                Text(ThreadsSummary.text(conversations)).font(.subheadline).foregroundStyle(Color.text2).lineLimit(2).multilineTextAlignment(.leading)
            }
            Spacer(minLength: 0)
            AttentionBadge(count: attention)
            Image(systemName: "chevron.right").font(.caption.weight(.semibold)).foregroundStyle(Color.text3)
        }
        .padding(.vertical, 4)
        .contentShape(Rectangle())
    }
}

/// A project: its conversations by state, or what they all get.
struct ProjectDetailView: View {
    let id: String
    @Environment(SessionStore.self) private var session
    @Environment(AppRouter.self) private var router
    @State private var state: ThreadListState
    @State private var part = Part.opening
    @State private var starting = false
    @State private var editing = false

    private enum Part: Hashable {
        case conversations, info

        static var opening: Part {
            let arguments = ProcessInfo.processInfo.arguments
            return arguments.contains("-demo") && arguments.contains("projectinfo") ? .info : .conversations
        }
    }

    init(id: String) {
        self.id = id
        _state = State(initialValue: ThreadListState(projectId: id))
    }

    var body: some View {
        let project = ProjectsStore.shared.project(id)
        VStack(spacing: 0) {
            Picker("Show", selection: $part) {
                Text("Conversations").tag(Part.conversations)
                Text("project.info", comment: "The instructions, files and repositories of a project").tag(Part.info)
            }
            .pickerStyle(.segmented)
            .padding(.horizontal, Spacing.gutter)
            .padding(.vertical, 8)
            switch part {
            case .conversations: conversations
            case .info: ProjectInfoView(id: id)
            }
        }
        .background(Color.canvas)
        .navigationTitle(project?.name ?? "")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItemGroup(placement: .topBarTrailing) {
                if part == .conversations {
                    ThreadArrangeMenu(arrangement: $state.projectArrangement, filter: $state.filter, showsArchive: $state.showsArchive, acrossProjects: false)
                    Button {
                        Haptics.tap()
                        starting = true
                    } label: { Label("New Conversation", systemImage: "square.and.pencil") }
                } else {
                    Button("Edit") { editing = true }
                }
            }
        }
        .sheet(isPresented: $starting) { NewThreadSheet(projectId: id) { _ in } }
        .sheet(isPresented: $editing) { ProjectFormSheet(project: project) }
        // Deleted here or on another device. A chat on top stays: this screen goes once it is back in front.
        .onChange(of: project == nil, initial: true) { leaveIfGone() }
        .onAppear { leaveIfGone() }
    }

    private func leaveIfGone() {
        let store = ProjectsStore.shared
        if store.loaded, store.project(id) == nil, router.path.last == .project(id) { router.path.removeLast() }
    }

    private var conversations: some View {
        List { ThreadSections(state: state) }
            .listStyle(.plain)
            .scrollContentBackground(.hidden)
            .searchable(text: $state.query, prompt: "Topic, word, name…")
            .threadDialogs($state.dialogs)
            .refreshable { await ThreadsStore.shared.load() }
            .task(id: state.showsArchive) { if state.showsArchive { await ThreadsStore.shared.loadArchive() } }
            .task(id: state.trimmed) { await state.search(api: session.api) }
    }
}

/// The way to the projects, on the home screen. Nothing on a gateway that has none.
struct ProjectsHomeCard: View {
    @Environment(AppRouter.self) private var router

    var body: some View {
        let store = ProjectsStore.shared
        if store.supported {
            Button {
                Haptics.tap()
                router.path.append(.projects)
            } label: {
                HStack(spacing: 12) {
                    ProjectTile()
                    VStack(alignment: .leading, spacing: 2) {
                        Text("Projects").font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                        Text(store.projects.isEmpty ? String(localized: "Conversations, instructions and files on one subject") : store.projects.map(\.name).formatted(.list(type: .and, width: .narrow)))
                            .font(.subheadline).foregroundStyle(Color.text2).lineLimit(1)
                    }
                    Spacer(minLength: 0)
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
}

private struct ProjectTile: View {
    var body: some View {
        Image(systemName: ProjectSymbol.name)
            .font(.body.weight(.medium))
            .foregroundStyle(Color.accentInk)
            .frame(width: 38, height: 38)
            .background(Color.accentSoft, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
    }
}
#endif
