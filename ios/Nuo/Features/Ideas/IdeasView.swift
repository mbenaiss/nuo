import SwiftUI

/// Everything the user sent from Instagram, by subject: one worth seeing again now, the shelves, the latest.
struct IdeasView: View {
    @Environment(\.scenePhase) private var scenePhase
    @State private var search = ""
    @State private var importing = false
    @State private var ask: IdeaAsk?
    private let store = IdeasStore.shared

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Spacing.xl) {
                if let list = store.list {
                    if let error = store.error { StaleBanner(message: error) { Task { await store.load() } } }
                    if !search.trimmingCharacters(in: .whitespaces).isEmpty {
                        results(list)
                    } else if list.ideas.isEmpty {
                        empty
                    } else {
                        library(list)
                    }
                } else if let error = store.error {
                    WorkspaceEmptyState(symbol: "icloud.slash", title: String(localized: "Your ideas didn't load"), message: error)
                    Button("Try Again") { Task { await store.load() } }.buttonStyle(.bordered).frame(maxWidth: .infinity)
                } else {
                    ProgressView().frame(maxWidth: .infinity).padding(.top, 80)
                }
            }
            .padding(.horizontal, Spacing.gutter)
            .padding(.vertical, Spacing.sm)
            .frame(maxWidth: 760)
            .frame(maxWidth: .infinity)
        }
        .background(Color.canvas)
        .navigationTitle("Ideas")
        #if os(iOS)
        .navigationBarTitleDisplayMode(.large)
        #endif
        .searchable(text: $search, prompt: "Pasta, Lisbon, jacket…")
        .toolbar {
            ToolbarItem(placement: .primaryAction) { menu }
        }
        .refreshable { await store.load() }
        .task(id: store.session(active: scenePhase != .background)) { if scenePhase != .background { await store.follow() } }
        .sheet(isPresented: $importing) { IdeasImportSheet() }
        .ideaAsk($ask)
        .ideaFailure()
    }

    private var menu: some View {
        Menu {
            Button("Import my saved Reels", systemImage: "square.and.arrow.down") { importing = true }
            if let list = store.list {
                Toggle(isOn: Binding(get: { list.nudges }, set: { on in Task { await store.change { try await $0.setIdeaNudges(on) } } })) {
                    Label("Bring an idea back at the right moment", systemImage: "bell")
                }
            }
        } label: {
            Image(systemName: "ellipsis.circle")
        }
        .accessibilityLabel("More")
    }

    private var empty: some View {
        VStack(spacing: Spacing.lg) {
            WorkspaceEmptyState(symbol: "lightbulb", title: String(localized: "Your Reels become ideas"),
                                message: String(localized: "On Instagram, tap Share on a Reel, then Nuo. It reads it and files it by itself: recipes, trips, workouts, clothes, tech…"),
                                mascot: .idle)
            Button("Import my saved Reels") { importing = true }.buttonStyle(InkButtonStyle())
        }
        .padding(.top, 40)
    }

    @ViewBuilder
    private func results(_ list: IdeaList) -> some View {
        let found = list.search(search)
        if found.isEmpty {
            WorkspaceEmptyState(symbol: "magnifyingglass", title: String(localized: "No idea with these words"),
                                message: String(localized: "Your bots also search in what is said in the videos."))
            askButton(text: search)
        } else {
            IdeaRows(ideas: found, showsSubject: true)
        }
    }

    @ViewBuilder
    private func library(_ list: IdeaList) -> some View {
        if !list.reading.isEmpty {
            HStack(spacing: Spacing.sm) {
                ProgressView().controlSize(.small)
                Text("Nuo is reading \(list.reading.count) posts…").font(.subheadline).foregroundStyle(Color.text2)
                Spacer(minLength: 0)
            }
            .card(padding: Spacing.sm, radius: Radius.md)
        }
        if let progress = list.import { IdeasImportProgress(progress: progress) }
        if !list.asking.isEmpty {
            VStack(alignment: .leading, spacing: Spacing.sm) {
                SectionHeader(title: "One question")
                ForEach(list.asking.prefix(3)) { IdeaQuestionCard(idea: $0) }
                if list.asking.count > 3 {
                    Text("And \(list.asking.count - 3) more after these").font(.footnote).foregroundStyle(Color.text2)
                }
            }
        }
        if let moment = list.moment, let idea = store.idea(moment.id) { momentCard(moment, idea: idea, subject: list.subject(of: idea)) }
        askButton(text: "")
        shelves(list)
        latest(list)
        if !list.unreadable.isEmpty {
            VStack(alignment: .leading, spacing: Spacing.sm) {
                SectionHeader(title: "Can't be opened")
                IdeaRows(ideas: list.unreadable, showsSubject: true)
                Text("Private or deleted on Instagram. You can still file them yourself.").font(.footnote).foregroundStyle(Color.text2)
            }
        }
    }

    private func momentCard(_ moment: IdeaList.Moment, idea: IdeaSummary, subject: IdeaSubject?) -> some View {
        NavigationLink(value: Route.idea(idea.id)) {
            HStack(spacing: Spacing.md) {
                IdeaCover(image: idea.image, emoji: subject?.emoji)
                    .frame(width: 96, height: 128)
                    .clipShape(RoundedRectangle(cornerRadius: Radius.sm, style: .continuous))
                VStack(alignment: .leading, spacing: Spacing.xxs) {
                    Kicker(text: moment.title, symbol: moment.when == "evening" ? "moon.stars" : moment.when == "weekend" ? "sun.max" : "clock.arrow.circlepath")
                    Text(idea.title).font(.headline).foregroundStyle(Color.ink).lineLimit(3)
                    if let summary = idea.summary { Text(summary).font(.subheadline).foregroundStyle(Color.text2).lineLimit(3) }
                }
                .multilineTextAlignment(.leading)
                Spacer(minLength: 0)
            }
            .contentShape(Rectangle())
            .card(padding: Spacing.sm)
        }
        .buttonStyle(PressableStyle())
    }

    private func askButton(text: String) -> some View {
        Button {
            Haptics.tap()
            ask = IdeaAsk(text: text.isEmpty ? String(localized: "In my ideas, find me ") : String(localized: "In my ideas, find me \(text)"))
        } label: {
            HStack(spacing: Spacing.xs) {
                Image(systemName: "sparkles").foregroundStyle(Color.accentInk)
                Text("Ask your ideas…").foregroundStyle(Color.text2)
                Spacer(minLength: 0)
            }
            .font(.body)
            .padding(.horizontal, 14)
            .frame(height: 46)
            .background(Color.card, in: Capsule())
            .overlay(Capsule().strokeBorder(Color.line))
            .contentShape(Capsule())
        }
        .buttonStyle(.plain)
    }

    private func shelves(_ list: IdeaList) -> some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            SectionHeader(title: "Subjects")
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 150), spacing: Spacing.sm, alignment: .top)], spacing: Spacing.sm) {
                ForEach(list.shelves) { subject in
                    NavigationLink(value: Route.ideaSubject(subject.id)) {
                        IdeaShelfTile(subject: subject, cover: list.ideas(of: subject).first { $0.image != nil }?.image)
                    }
                    .buttonStyle(PressableStyle())
                }
            }
            Text("Nuo makes a subject when one is missing. You can rename or merge them.").font(.footnote).foregroundStyle(Color.text2)
        }
    }

    @ViewBuilder
    private func latest(_ list: IdeaList) -> some View {
        let ideas = Array(list.filed.prefix(12))
        if !ideas.isEmpty {
            VStack(alignment: .leading, spacing: Spacing.sm) {
                SectionHeader(title: "Latest")
                ScrollView(.horizontal, showsIndicators: false) {
                    LazyHStack(alignment: .top, spacing: Spacing.sm) {
                        ForEach(ideas) { idea in
                            NavigationLink(value: Route.idea(idea.id)) {
                                VStack(alignment: .leading, spacing: Spacing.xxs) {
                                    IdeaCover(image: idea.image, emoji: list.subject(of: idea)?.emoji)
                                        .frame(width: 116, height: 154)
                                        .clipShape(RoundedRectangle(cornerRadius: Radius.sm, style: .continuous))
                                    Text(idea.title).font(.footnote).foregroundStyle(Color.ink).lineLimit(2).multilineTextAlignment(.leading)
                                }
                                .frame(width: 116, alignment: .leading)
                            }
                            .buttonStyle(PressableStyle())
                        }
                    }
                }
                .scrollClipDisabled()
            }
        }
    }
}

private struct IdeaShelfTile: View {
    let subject: IdeaSubject
    let cover: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            IdeaCover(image: cover, emoji: subject.emoji)
                .frame(height: 104)
            HStack(spacing: Spacing.xs) {
                Text(subject.emoji)
                Text(subject.name).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink).lineLimit(1)
                Spacer(minLength: 0)
                Text(subject.count, format: .number).font(.subheadline.monospacedDigit()).foregroundStyle(Color.text2)
            }
            .padding(Spacing.sm)
        }
        .contentShape(Rectangle())
        .card(padding: 0, radius: Radius.md)
        .clipShape(RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
        .accessibilityElement(children: .combine)
    }
}

/// How far the import of the saved posts is: a few at a time, over hours or days.
struct IdeasImportProgress: View {
    let progress: IdeaList.ImportProgress

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.xs) {
            HStack {
                Text("Your saved Reels").font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                Spacer()
                Text(verbatim: "\(progress.treated) / \(progress.total)").font(.subheadline.monospacedDigit()).foregroundStyle(Color.text2)
            }
            ProgressView(value: Double(progress.treated), total: Double(max(progress.total, 1))).tint(Color.accent)
            Text("Nuo reads them a few at a time, in the background. You can leave this screen.").font(.footnote).foregroundStyle(Color.text2)
            if progress.unreadable > 0 {
                Text("\(progress.unreadable) posts no longer open on Instagram").font(.footnote).foregroundStyle(Color.text2)
            }
        }
        .card(padding: Spacing.sm, radius: Radius.md)
    }
}

/// One subject: its ideas, and the hand to rename it or fold it into another.
struct IdeaSubjectView: View {
    let id: String
    @State private var renaming = false
    @State private var name = ""
    @State private var emoji = ""
    @State private var merging: IdeaSubject?
    @Environment(\.dismiss) private var dismiss
    private let store = IdeasStore.shared

    init(id: String) { self.id = id }

    var body: some View {
        let subject = store.list?.subject(id: id)
        let ideas = subject.flatMap { subject in store.list?.ideas(of: subject) } ?? []
        ScrollView {
            VStack(alignment: .leading, spacing: Spacing.lg) {
                let waiting = ideas.filter { $0.doneOn == nil }, done = ideas.filter { $0.doneOn != nil }
                if !waiting.isEmpty { IdeaRows(ideas: waiting) }
                if !done.isEmpty {
                    SectionHeader(title: "Already done")
                    IdeaRows(ideas: done)
                }
                if ideas.isEmpty, store.list != nil {
                    WorkspaceEmptyState(symbol: "lightbulb", title: String(localized: "Nothing here"))
                }
            }
            .padding(.horizontal, Spacing.gutter)
            .padding(.vertical, Spacing.sm)
            .frame(maxWidth: 760)
            .frame(maxWidth: .infinity)
        }
        .background(Color.canvas)
        .navigationTitle(subject.map { "\($0.emoji) \($0.name)" } ?? "")
        .toolbar {
            if let subject {
                ToolbarItem(placement: .primaryAction) { menu(subject) }
            }
        }
        .refreshable { await store.load() }
        .task(id: store.session()) { if store.list == nil { await store.load() } }
        .alert("Rename the subject", isPresented: $renaming) {
            TextField("Name", text: $name)
            TextField("Emoji", text: $emoji)
            Button("Save") {
                let name = name.trimmingCharacters(in: .whitespacesAndNewlines), emoji = emoji.trimmingCharacters(in: .whitespacesAndNewlines)
                Task { await store.change { try await $0.renameIdeaSubject(id: id, name: name, emoji: emoji) } }
            }
            Button("Cancel", role: .cancel) {}
        }
        .confirmationDialog(
            "Move everything to \(merging?.name ?? "")?", isPresented: Binding(get: { merging != nil }, set: { if !$0 { merging = nil } }),
            titleVisibility: .visible
        ) {
            Button("Merge") {
                guard let into = merging else { return }
                Task { if await store.change({ try await $0.mergeIdeaSubject(id: id, into: into.id) }) { dismiss() } }
            }
        } message: {
            Text("The subject \(subject?.name ?? "") goes away, its ideas stay.")
        }
        .ideaFailure()
    }

    private func menu(_ subject: IdeaSubject) -> some View {
        Menu {
            Button("Rename", systemImage: "pencil") {
                name = subject.name
                emoji = subject.emoji
                renaming = true
            }
            Menu("Merge with…") {
                ForEach(store.list?.subjects.filter { $0.id != id } ?? []) { other in
                    Button { merging = other } label: { Text(verbatim: "\(other.emoji) \(other.name)") }
                }
            }
        } label: {
            Image(systemName: "ellipsis.circle")
        }
        .accessibilityLabel("More")
    }
}
