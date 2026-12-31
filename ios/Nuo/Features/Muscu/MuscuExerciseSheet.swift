import SwiftUI

/// « Machine taken » (replace one exercise) and « Add an exercise » (outside the session): the Coach's planned
/// alternatives, the gym's catalog, any name typed, and the Coach when nothing fits.
struct MuscuExerciseSheet: View {
    enum Mode: Equatable {
        case replace(block: Int, exercise: Int, name: String, alts: [String])
        case add
    }

    let store: MuscuStore
    let session: MuscuSession
    let mode: Mode
    @Environment(\.dismiss) private var dismiss
    @Environment(BotsStore.self) private var bots
    @Environment(SessionStore.self) private var sessionStore
    @Environment(AppRouter.self) private var router
    @State private var query = ""
    @State private var results: [MuscuSearchResult.Exercise] = []
    @State private var searching = false

    var body: some View {
        NavigationStack {
            List {
                Group {
                    if case let .replace(_, _, _, alts) = mode, !alts.isEmpty {
                        Section("Planned by the Coach") {
                            ForEach(alts, id: \.self) { alt in
                                row(name: alt, photo: store.photo(for: alt), detail: lastLoad(alt)) { pick(alt, photo: nil) }
                            }
                        }
                    }
                    Section {
                        ForEach(results) { exercise in
                            row(name: exercise.name, photo: exercise.photo, detail: exercise.load?.kg.map { String(localized: "\(MuscuFormat.kg($0)) kg last time") }) {
                                pick(exercise.name, photo: exercise.photo)
                            }
                        }
                        let typed = MuscuRun.cleanName(query)
                        if !typed.isEmpty, !results.contains(where: { $0.name.caseInsensitiveCompare(typed) == .orderedSame }) {
                            Button { pick(typed, photo: nil) } label: {
                                Label(String(localized: "Use « \(typed) »"), systemImage: "plus.circle")
                            }
                        }
                    } header: {
                        if store.has(.search) { Text("Catalog") } else { Text("Another exercise") }
                    } footer: {
                        if searching { ProgressView().frame(maxWidth: .infinity) }
                    }
                    if MuscuCoach.bot(in: bots) != nil {
                        Section {
                            Button(action: askCoach) {
                                VStack(alignment: .leading, spacing: 2) {
                                    Label("Nothing fits? Ask the Coach", systemImage: "bubble.left.and.text.bubble.right")
                                        .font(.subheadline.weight(.semibold))
                                    Text("Tell it what you have at hand.").font(.caption).foregroundStyle(Color.text2)
                                }
                            }
                            .tint(Color.accentInk)
                        }
                    }
                }
                .listRowBackground(Color.card)
            }
            .scrollContentBackground(.hidden)
            .background(Color.canvas)
            .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always),
                        prompt: store.has(.search) ? Text("Search the catalog") : Text("Exercise name"))
            .navigationTitle(title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }.tint(Color.ink)
                }
            }
            .task(id: query) {
                guard store.has(.search) else { return }
                // Typing at the gym: wait for a pause before asking the gateway.
                try? await Task.sleep(for: .milliseconds(300))
                guard !Task.isCancelled else { return }
                searching = true
                let found = await store.search(query)
                guard !Task.isCancelled else { return }
                results = found
                searching = false
            }
        }
    }

    private var title: String {
        switch mode {
        case let .replace(_, _, name, _): String(localized: "Replace \(name)")
        case .add: String(localized: "Add an exercise")
        }
    }

    private func row(name: String, photo: String?, detail: String?, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: Spacing.sm) {
                MuscuPhoto(path: photo, model: store.model3D(for: name), size: 44)
                VStack(alignment: .leading, spacing: 2) {
                    Text(name).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                    if let detail { Text(detail).font(.caption).foregroundStyle(Color.text2) }
                }
                Spacer(minLength: 0)
            }
        }
    }

    private func lastLoad(_ name: String) -> String? {
        store.loads.kg(for: name).map { String(localized: "\(MuscuFormat.kg($0)) kg last time") }
    }

    private func pick(_ name: String, photo: String?) {
        Haptics.selection()
        switch mode {
        case let .replace(block, exercise, _, _):
            store.replace(block: block, exercise: exercise, with: name, photo: photo)
        case .add:
            store.addExercise(name, photo: photo)
        }
        dismiss()
    }

    private func askCoach() {
        let text: String = switch mode {
        case let .replace(_, _, name, _):
            String(localized: "Session « \(session.name) »: the machine for \(name) is taken. I have at hand: ")
        case .add:
            String(localized: "Session « \(session.name) »: I'd like to add an exercise. ")
        }
        dismiss()
        Task { await MuscuCoach.open(text, send: false, bots: bots, api: sessionStore.api, router: router) }
    }
}
