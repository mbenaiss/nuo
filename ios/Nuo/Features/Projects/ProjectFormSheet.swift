import SwiftUI

/// A new project, or the name and the instructions of one.
struct ProjectFormSheet: View {
    var project: NuoProject?
    var onSaved: (NuoProject) -> Void = { _ in }
    @Environment(\.dismiss) private var dismiss
    @State private var name = ""
    @State private var instructions = ""
    @State private var saving = false
    @State private var error: String?
    @FocusState private var focused: Bool

    /// The gateway's own limits.
    private static let nameLimit = 80
    private static let instructionsLimit = 16_000

    private var trimmedName: String { name.trimmingCharacters(in: .whitespacesAndNewlines) }
    private var canSave: Bool { !trimmedName.isEmpty && trimmedName.count <= Self.nameLimit && instructions.utf16.count <= Self.instructionsLimit && !saving }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("Name", text: $name, prompt: Text("Online shop, kitchen works, trip to Japan…"))
                        #if os(iOS)
                        .font(.title3.weight(.semibold))
                        #endif
                        .focused($focused)
                }
                .listRowBackground(Color.card)
                Section {
                    TextEditor(text: $instructions)
                        .font(.body)
                        .scrollContentBackground(.hidden)
                        .frame(minHeight: 180)
                        .accessibilityLabel("Instructions")
                } header: {
                    Text("Instructions")
                } footer: {
                    if instructions.utf16.count > Self.instructionsLimit {
                        Text("These instructions are too long: 16,000 characters at most.").foregroundStyle(Color.bad)
                    } else {
                        Text("Every bot follows them in the conversations of this project, on top of its own. Say what it is about, the rules to keep, who is involved.")
                    }
                }
                .listRowBackground(Color.card)
                if let error {
                    Section { Text(error).foregroundStyle(Color.bad) }.listRowBackground(Color.card)
                }
            }
            .formStyle(.grouped)
            .scrollContentBackground(.hidden)
            .background(Color.canvas)
            .dismissesKeyboardOnTouch(scroll: .interactively)
            .navigationTitle(project == nil ? String(localized: "New Project") : String(localized: "Edit Project"))
            #if os(iOS)
            .navigationBarTitleDisplayMode(.inline)
            #endif
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() }.tint(Color.ink) }
                ToolbarItem(placement: .confirmationAction) {
                    Button(project == nil ? String(localized: "Create") : String(localized: "Save")) { Task { await save() } }.disabled(!canSave)
                }
            }
        }
        #if os(macOS)
        .frame(width: 520, height: 460)
        #endif
        .interactiveDismissDisabled(name != (project?.name ?? "") || instructions != (project?.instructions ?? ""))
        .onAppear {
            name = project?.name ?? ""
            instructions = project?.instructions ?? ""
            focused = project == nil
        }
    }

    private func save() async {
        saving = true
        error = nil
        defer { saving = false }
        do {
            if let project {
                // Only what was touched: the rest may have changed on another device since.
                let change = NuoProjectChange(name: trimmedName == project.name ? nil : trimmedName, instructions: instructions == project.instructions ? nil : instructions)
                if change != NuoProjectChange() { try await ProjectsStore.shared.update(project.id, change) }
                onSaved(project)
            } else {
                onSaved(try await ProjectsStore.shared.create(name: trimmedName, instructions: instructions))
            }
            Haptics.success()
            dismiss()
        } catch {
            Haptics.error()
            self.error = error.localizedDescription
        }
    }
}
