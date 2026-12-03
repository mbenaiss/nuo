import SwiftUI

enum ProjectSymbol {
    static let name = "rectangle.stack"
}

/// The projects, the one in use checked, and « none ».
struct ProjectChoices: View {
    @Binding var selection: String?

    var body: some View {
        Picker("Project", selection: $selection) {
            Text("No project").tag(String?.none)
            ForEach(ProjectsStore.shared.projects) { Text($0.name).tag(String?.some($0.id)) }
        }
        .pickerStyle(.inline)
        .labelsHidden()
    }
}

/// Which project a new conversation starts in.
struct ProjectPicker: View {
    @Binding var selection: String?

    var body: some View {
        let store = ProjectsStore.shared
        if !store.projects.isEmpty {
            Menu {
                ProjectChoices(selection: $selection)
            } label: {
                Label(store.project(selection)?.name ?? String(localized: "No project"), systemImage: ProjectSymbol.name).lineLimit(1)
            }
            #if os(macOS)
            .menuStyle(.borderlessButton)
            #endif
            .fixedSize(horizontal: false, vertical: true)
            .accessibilityLabel("Project")
            .accessibilityValue(store.project(selection)?.name ?? String(localized: "No project"))
        }
    }
}

/// Puts a conversation in a project, moves it to another, or takes it out.
struct MoveToProjectMenu: View {
    let conversation: Conversation
    let onCreate: () -> Void

    var body: some View {
        if ProjectsStore.shared.supported, conversation.keepsThreads {
            Menu("Move to Project", systemImage: ProjectSymbol.name) {
                if !ProjectsStore.shared.projects.isEmpty {
                    ProjectChoices(selection: Binding { conversation.projectId } set: { id in
                        Task { await ThreadsStore.shared.move(conversation, to: id) }
                    })
                }
                Button("New Project…", systemImage: "plus", action: onCreate)
            }
        }
    }
}

extension View {
    /// Asks before deleting a project, and says what a change the gateway refused was.
    func projectDialogs(deleting: Binding<NuoProject?>) -> some View {
        modifier(ProjectDialogs(deleting: deleting))
    }
}

private struct ProjectDialogs: ViewModifier {
    @Binding var deleting: NuoProject?

    func body(content: Content) -> some View {
        @Bindable var store = ProjectsStore.shared
        content
            .confirmationDialog("Delete “\(deleting?.name ?? "")”?", isPresented: Binding { deleting != nil } set: { if !$0 { deleting = nil } }, titleVisibility: .visible, presenting: deleting) { project in
                Button("Delete Project", role: .destructive) { Task { await store.delete(project) } }
            } message: { project in
                if project.files.isEmpty {
                    Text("Its instructions are deleted. Its conversations stay, in no project.")
                } else {
                    Text("Its instructions and \(project.files.count) files are deleted. Its conversations stay, in no project.")
                }
            }
            .alert("The change wasn't saved", isPresented: Binding { store.failure != nil } set: { if !$0 { store.failure = nil } }) {
                Button("OK", role: .cancel) {}
            } message: {
                Text(store.failure ?? "")
            }
    }
}
