import SwiftUI

/// The projects, right under the conversations they group. Nothing on a gateway that has none.
struct ProjectsSidebarSection: View {
    @Environment(MacNavigator.self) private var navigator

    var body: some View {
        let store = ProjectsStore.shared
        if store.supported {
            Section {
                ForEach(store.projects) { project in
                    Row(project: project)
                        .tag(SidebarItem.project(project.id))
                        .contextMenu {
                            Button("New Conversation…") { navigator.newThread(projectId: project.id) }
                            Button("Edit…") { navigator.projectForm = .edit(project) }
                            Divider()
                            Button("Delete…", role: .destructive) { navigator.deletingProject = project }
                        }
                }
                if store.projects.isEmpty {
                    Button("New Project…") { navigator.projectForm = .new }.buttonStyle(TextLinkStyle()).selectionDisabled()
                }
            } header: {
                HStack {
                    Text("Projects")
                    Spacer()
                    Button { navigator.projectForm = .new } label: { Image(systemName: "plus") }
                        .buttonStyle(.borderless)
                        .foregroundStyle(.secondary)
                        .help("New project: conversations, instructions and files on one subject")
                        .accessibilityLabel("New Project")
                }
            }
        }
    }

    private struct Row: View {
        let project: NuoProject

        var body: some View {
            let store = ThreadsStore.shared
            let conversations = store.conversations(projectId: project.id)
            let running = conversations.count { store.status($0).kind == .running }
            Label {
                HStack(spacing: 6) {
                    Text(project.name).lineLimit(1)
                    if running > 0 {
                        Spacer(minLength: 0)
                        RunningBadge(label: running.formatted()).fixedSize().help("\(running) running")
                    }
                }
            } icon: {
                Image(systemName: ProjectSymbol.name)
            }
            .badge(conversations.count { store.needsAttention($0) })
        }
    }
}

/// What the top of a project's list says, with the way back to what its conversations get.
struct ProjectListHeader: View {
    let projectId: String
    var showsArchive = false
    @Environment(MacNavigator.self) private var navigator

    var body: some View {
        if let project = ProjectsStore.shared.project(projectId) {
            VStack(alignment: .leading, spacing: 4) {
                Text(project.name).font(.headline).foregroundStyle(Color.ink).lineLimit(2)
                Text(showsArchive ? String(localized: "Archived Conversations") : ThreadsSummary.text(ThreadsStore.shared.conversations(projectId: projectId)))
                    .font(.caption).foregroundStyle(Color.text2)
                Button { navigator.chat = nil } label: { Text(contents(project)) }
                    .buttonStyle(TextLinkStyle())
                    .font(.caption.weight(.medium))
                    .disabled(navigator.chat == nil)
                    .padding(.top, 2)
            }
            .padding(.vertical, 6)
            .selectionDisabled()
        }
    }

    private func contents(_ project: NuoProject) -> String {
        project.files.isEmpty ? String(localized: "Instructions and files") : String(localized: "Instructions and \(project.files.count) files")
    }
}

enum ProjectFormTarget: Identifiable {
    case new
    case edit(NuoProject)

    var id: String {
        switch self {
        case .new: "new"
        case let .edit(project): project.id
        }
    }
}

/// What the sidebar and the menus open about the projects.
struct ProjectsHost: ViewModifier {
    @Environment(MacNavigator.self) private var navigator

    /// Deleted here or on another device, with its screen open.
    private var gone: Bool {
        guard case let .project(id)? = navigator.sidebar else { return false }
        let store = ProjectsStore.shared
        return store.loaded && store.project(id) == nil
    }

    func body(content: Content) -> some View {
        @Bindable var navigator = navigator
        content
            .sheet(item: $navigator.projectForm) { target in
                switch target {
                case .new: ProjectFormSheet { navigator.sidebar = .project($0.id) }
                case let .edit(project): ProjectFormSheet(project: project)
                }
            }
            .projectDialogs(deleting: $navigator.deletingProject)
            .onChange(of: gone) { _, gone in if gone { navigator.sidebar = .threads } }
    }
}
