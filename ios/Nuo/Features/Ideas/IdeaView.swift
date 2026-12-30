import SwiftUI

/// One idea: what the post says, laid out for what it is, and what to do with it.
struct IdeaView: View {
    let id: String
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var scenePhase
    @Environment(BotsStore.self) private var bots: BotsStore?
    @State private var idea: Idea?
    @State private var error: String?
    @State private var ask: IdeaAsk?
    @State private var cooking = false
    @State private var reminding = false
    @State private var remindAt = Date.now.addingTimeInterval(86_400)
    @State private var deleting = false
    @State private var working: IdeaAction?
    /// The conversation about the post is being made.
    @State private var opening = false
    /// What the last action did.
    @State private var told: String?
    /// The article found in a shop that is open.
    @State private var shown: ShownArticle?
    /// Bumped by a change, to follow the idea again.
    @State private var changes = 0
    private let store = IdeasStore.shared

    private struct ShownArticle: Identifiable {
        let id = UUID()
        let article: ArticlePayload
    }

    init(id: String) { self.id = id }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Spacing.lg) {
                if let idea {
                    header(idea.summary, kind: idea.kind)
                    content(idea)
                } else if let error {
                    WorkspaceEmptyState(symbol: "lightbulb.slash", title: String(localized: "This idea didn't open"), message: error)
                    Button("Try Again") { Task { await load() } }.buttonStyle(.bordered).frame(maxWidth: .infinity)
                } else {
                    ProgressView().frame(maxWidth: .infinity).padding(.top, 80)
                }
            }
            .padding(.horizontal, Spacing.gutter)
            .padding(.top, Spacing.sm)
            .padding(.bottom, Spacing.xxl)
            .frame(maxWidth: 760)
            .frame(maxWidth: .infinity)
        }
        .background(Color.canvas)
        .navigationTitle(idea.flatMap { store.subject(of: $0.summary) }.map { "\($0.emoji) \($0.name)" } ?? "")
        #if os(iOS)
        .navigationBarTitleDisplayMode(.inline)
        #endif
        .toolbar {
            if let idea {
                if FavoritesStore.shared.available {
                    ToolbarItem(placement: .primaryAction) {
                        FavoriteButton(favorite: payload(idea.summary).favorite, look: .bar).environment(\.keepsFavorites, true)
                    }
                }
                ToolbarItem(placement: .primaryAction) { menu(idea.summary, finds: idea.finds) }
            }
        }
        // Left and come back to, it starts afresh: a request cut by the time away would keep the old state on screen.
        .task(id: store.session(active: scenePhase != .background) + [changes, store.visits]) { if scenePhase != .background { await follow() } }
        .refreshable { await load() }
        .ideaAsk($ask)
        .ideaFailure()
        .alert(told ?? "", isPresented: Binding(get: { told != nil }, set: { if !$0 { told = nil } })) {
            Button("OK", role: .cancel) {}
        }
        .confirmationDialog("Remove this idea?", isPresented: $deleting, titleVisibility: .visible) {
            Button("Remove", role: .destructive) {
                Task { if await store.change({ try await $0.deleteIdea(id: id) }) { dismiss() } }
            }
        } message: {
            Text("The Reel stays saved on Instagram.")
        }
        .sheet(isPresented: $cooking) {
            if let recipe = idea?.cooking {
                RecipeModeView(recipe: recipe, start: recipe.ingredients.isEmpty ? .steps : .ingredients, canLog: false) { _ in }
            }
        }
        .sheet(isPresented: $reminding) { remindSheet }
        .sheet(item: $shown) { ArticleSheet(article: $0.article).environment(\.articleOrigin, .idea(id)).environment(\.keepsFavorites, true) }
    }

    private func payload(_ idea: IdeaSummary) -> IdeaPayload {
        IdeaPayload(id: idea.id, title: idea.title, subject: idea.subject, image: idea.image)
    }

    // MARK: Loading

    private func load() async {
        guard let api = store.api else { return }
        do {
            let fresh = try await api.idea(id: id)
            if fresh != idea { idea = fresh }
            error = nil
        } catch is CancellationError {
        } catch {
            if idea == nil, !Task.isCancelled { self.error = error.localizedDescription }
        }
    }

    /// Opened from a notification or right after a share, it may still be read, or its clothes looked for.
    private func follow() async {
        if store.list == nil { Task { await store.load() } }
        await load()
        await searchShops()
        while let delay = idea?.refreshDelay, !Task.isCancelled {
            let reading = idea?.summary.status == .reading
            do { try await Task.sleep(for: delay) } catch { return }
            await load()
            if reading, idea?.summary.status != .reading { Task { await store.load() } }
            await searchShops()
        }
    }

    /// The clothes of an import or of an idea from before are looked for when it is opened, not before.
    private func searchShops() async {
        guard let api = store.api, let idea, idea.summary.status == .filed, idea.finds?.state == .idle else { return }
        if let started = try? await api.searchShops(ideaId: id) { self.idea = started }
    }

    private func change(_ body: @escaping @MainActor (any NuoIdeasAPI) async throws -> Void) {
        Task {
            await store.change(body)
            changes += 1
        }
    }

    private func use(_ action: IdeaAction, at: Date? = nil) {
        guard let api = store.api, working == nil else { return }
        Haptics.tap()
        working = action
        Task {
            defer { working = nil }
            do {
                let done = try await api.useIdea(id: id, action: action, at: at)
                idea = done.idea
                told = done.text
                Haptics.success()
            } catch {
                store.failure = error.localizedDescription
                Haptics.error()
            }
        }
    }

    /// The bot the gateway takes for it (`IdeaChats` in gateway/src/ideas/chats.ts).
    private var discussTitle: String {
        guard let name = bots?.bots.compactMap({ $0.published?.config.name }).first(where: { $0.lowercased() == "cobot" }) else { return String(localized: "Chat about this video") }
        return String(localized: "Chat with \(name)")
    }

    private func discuss() {
        guard let api = store.api, !opening else { return }
        Haptics.tap()
        opening = true
        Task {
            defer { opening = false }
            do {
                let conversation = try await api.discussIdea(id: id)
                AppRouter.shared.openChat(botId: conversation.botId, conversationId: conversation.id)
            } catch {
                store.failure = error.localizedDescription
                Haptics.error()
            }
        }
    }

    // MARK: Frame

    private func header(_ idea: IdeaSummary, kind: IdeaKind) -> some View {
        VStack(alignment: .leading, spacing: Spacing.md) {
            HStack(alignment: .top, spacing: Spacing.md) {
                Button { openPost(idea) } label: {
                    IdeaCover(image: idea.image, emoji: store.subject(of: idea)?.emoji)
                        .frame(width: 104, height: 138)
                        .overlay {
                            Image(systemName: "play.fill")
                                .font(.footnote.weight(.bold)).foregroundStyle(.white)
                                .frame(width: 34, height: 34).background(.black.opacity(0.4), in: Circle())
                        }
                        .clipShape(RoundedRectangle(cornerRadius: Radius.sm, style: .continuous))
                }
                .buttonStyle(PressableStyle())
                .disabled(idea.link == nil)
                .accessibilityLabel("Watch on Instagram")
                VStack(alignment: .leading, spacing: Spacing.xs) {
                    Text(idea.title).font(.title2.weight(.bold)).foregroundStyle(Color.ink)
                    if let author = idea.author { Text(verbatim: "@" + author.drop { $0 == "@" }).font(.footnote).foregroundStyle(Color.text2) }
                    if idea.doneOn != nil { Badge(text: String(localized: "Done"), tint: .good, fill: Color.good.opacity(0.14)) }
                }
                .fixedSize(horizontal: false, vertical: true)
            }
            if let summary = idea.summary {
                Text(summary).font(.body).foregroundStyle(Color.ink).fixedSize(horizontal: false, vertical: true)
            }
            if let note = idea.note { CardNote(text: note, symbol: "pencil.line") }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    @ViewBuilder
    private func content(_ idea: Idea) -> some View {
        switch idea.summary.status {
        case .reading:
            HStack(spacing: Spacing.sm) {
                ProgressView().controlSize(.small)
                Text("Nuo is reading this post. It usually takes a minute or two.").font(.subheadline).foregroundStyle(Color.text2)
                Spacer(minLength: 0)
            }
            .card(padding: Spacing.sm, radius: Radius.md)
        case .unreadable:
            VStack(alignment: .leading, spacing: Spacing.sm) {
                Text("Nuo couldn't open this post: it's private, deleted, or Instagram asked to sign in.").font(.subheadline).foregroundStyle(Color.ink)
                Text("File it yourself with the menu above, or try again later.").font(.footnote).foregroundStyle(Color.text2)
                Button { change { _ = try await $0.retryIdea(id: id) } } label: {
                    ChipButtonLabel(title: String(localized: "Try again"), symbol: "arrow.clockwise", prominent: true)
                }
                .buttonStyle(.plain)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .card()
        case .asking:
            question(idea)
            sheet(idea)
        case .filed:
            sheet(idea)
        }
    }

    @ViewBuilder
    private func question(_ idea: Idea) -> some View {
        if let question = idea.summary.question {
            VStack(alignment: .leading, spacing: Spacing.sm) {
                Text(question.text).font(.headline).foregroundStyle(Color.ink)
                ForEach(question.options, id: \.self) { option in
                    Button { change { _ = try await $0.placeIdea(id: id, subject: option.subject) } } label: {
                        ChipButtonLabel(title: option.label)
                    }
                    .buttonStyle(.plain)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .card()
        }
    }

    // MARK: Sheets

    @ViewBuilder
    private func sheet(_ idea: Idea) -> some View {
        let details = idea.details
        Button { discuss() } label: {
            if opening { ProgressView().controlSize(.small) } else { Label(discussTitle, systemImage: "bubble.left.and.text.bubble.right") }
        }
        .buttonStyle(InkButtonStyle(prominent: false))
        .disabled(opening)
        if let ad = details.ad {
            CardNote(text: String(localized: "This post sells something: \(ad)"), symbol: "megaphone.fill", tint: .accentInk)
        }
        if let caution = details.caution { CardNote(text: caution, symbol: "exclamationmark.triangle.fill", tint: .bad) }
        if details.recipe != nil { recipe(idea) }
        if let places = details.places {
            IdeaPlaces(places: places)
            primary(String(localized: "Plan the trip"), symbol: "calendar") {
                ask = IdeaAsk(text: String(localized: "Plan a trip from my idea “\(idea.summary.title)”: \(places.map(\.name).joined(separator: ", ")). Dates, order of the visits, travel time: ask me what you need."))
            }
        }
        if let workout = details.workout { workoutSheet(workout, idea: idea) }
        if details.clothes != nil { clothesSheet(idea) }
        if let steps = details.steps {
            numbered(String(localized: "What to do"), steps)
            primary(String(localized: "Remind me"), symbol: "bell") { reminding = true }
        }
        if let habit = details.habit { habitSheet(habit, idea: idea) }
        if let points = details.points {
            VStack(alignment: .leading, spacing: Spacing.sm) {
                SectionHeader(title: "To remember")
                BulletListView(items: points)
            }
        }
        if let estimated = details.estimated, details.recipe == nil { estimate(estimated) }
        if let words = idea.caption ?? idea.voice { original(words, idea: idea) }
    }

    private func estimate(_ text: String) -> some View {
        Label(String(localized: "Worked out by Nuo: \(text)"), systemImage: "wand.and.sparkles").font(.footnote).foregroundStyle(Color.text2)
    }

    @ViewBuilder
    private func recipe(_ idea: Idea) -> some View {
        if let recipe = idea.cooking {
            let facts = [recipe.time.map { $0.line(maxFraction: 0) }, RecipeText.servings(Double(recipe.servings)), recipe.difficulty].compactMap(\.self)
            HStack(spacing: Spacing.xs) { ForEach(facts, id: \.self) { Badge(text: $0) } }
            HStack(spacing: Spacing.sm) {
                Button { cooking = true } label: { Label("Cook", systemImage: "play.fill") }
                    .buttonStyle(InkButtonStyle())
                if !recipe.ingredients.isEmpty {
                    actionButton(.groceries, title: String(localized: "Groceries"), done: String(localized: "On the list"), symbol: "cart", used: idea.used)
                }
            }
            if !recipe.ingredients.isEmpty {
                VStack(alignment: .leading, spacing: Spacing.sm) {
                    SectionHeader(title: "Ingredients")
                    VStack(spacing: 0) {
                        ForEach(Array(recipe.ingredients.enumerated()), id: \.offset) { index, ingredient in
                            HStack(alignment: .firstTextBaseline) {
                                Text(ingredient.name).foregroundStyle(Color.ink)
                                Spacer(minLength: Spacing.sm)
                                Text(ingredient.amount(servings: Double(recipe.servings), base: recipe.servings) ?? "")
                                    .foregroundStyle(Color.text2).multilineTextAlignment(.trailing)
                            }
                            .font(.subheadline)
                            .padding(.vertical, Spacing.xs)
                            if index < recipe.ingredients.count - 1 { Divider().overlay(Color.line) }
                        }
                    }
                    .card(padding: Spacing.sm)
                }
            }
            if !recipe.steps.isEmpty { numbered(String(localized: "Steps"), recipe.steps.map(\.text)) }
            if let estimated = idea.details.estimated { estimate(estimated) }
        }
    }

    private func numbered(_ title: String, _ steps: [String]) -> some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            SectionHeader(title: title)
            VStack(alignment: .leading, spacing: Spacing.md) {
                ForEach(Array(steps.enumerated()), id: \.offset) { index, step in
                    HStack(alignment: .firstTextBaseline, spacing: Spacing.sm) {
                        Text(index + 1, format: .number).font(.subheadline.weight(.bold).monospacedDigit()).foregroundStyle(Color.accentInk)
                        Text(step).font(.subheadline).foregroundStyle(Color.ink).fixedSize(horizontal: false, vertical: true)
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .card()
        }
    }

    @ViewBuilder
    private func workoutSheet(_ workout: IdeaDetails.Workout, idea: Idea) -> some View {
        let known = idea.muscu?.known ?? []
        HStack(spacing: Spacing.xs) {
            if let minutes = workout.minutes { Badge(text: "\(minutes) min") }
            Badge(text: String(localized: "\(workout.sets) rounds"))
        }
        if idea.muscu?.available == true {
            actionButton(.muscu, title: String(localized: "Add to Muscu"), done: String(localized: "In Muscu"), symbol: "dumbbell", used: idea.used, prominent: true)
        }
        VStack(alignment: .leading, spacing: Spacing.sm) {
            SectionHeader(title: "Exercises")
            VStack(spacing: 0) {
                ForEach(Array(workout.exercises.enumerated()), id: \.offset) { index, exercise in
                    HStack(spacing: Spacing.sm) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(exercise.name).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                            if idea.muscu?.available == true, known.indices.contains(index) {
                                Text(known[index] ? String(localized: "Already in your sessions") : String(localized: "New for you"))
                                    .font(.footnote).foregroundStyle(known[index] ? Color.text2 : Color.accentInk)
                            }
                        }
                        Spacer(minLength: Spacing.xs)
                        Text(verbatim: "\(workout.sets) × \(exercise.text ?? "\(exercise.reps)")")
                            .font(.subheadline.monospacedDigit()).foregroundStyle(Color.text2)
                    }
                    .padding(.vertical, Spacing.xs)
                    if index < workout.exercises.count - 1 { Divider().overlay(Color.line) }
                }
            }
            .card(padding: Spacing.sm)
        }
    }

    @ViewBuilder
    private func clothesSheet(_ idea: Idea) -> some View {
        let looks = idea.details.looks
        ForEach(looks, id: \.number) { look in
            let missing = look.pieces.filter { owned($0.index, idea) == nil }.map(\.garment)
            VStack(alignment: .leading, spacing: Spacing.sm) {
                if looks.count == 1 { SectionHeader(title: "The outfit") } else { SectionHeader(title: String(localized: "Outfit \(look.number)")) }
                VStack(spacing: 0) {
                    ForEach(look.pieces, id: \.index) { piece in
                        let found = idea.found(piece.index)
                        garmentRow(piece.garment, owned: owned(piece.index, idea), idea: idea, asks: found.map { $0.searched && $0.articles.isEmpty } ?? true)
                        if let found {
                            IdeaFoundRow(garment: piece.garment, piece: found) { shown = ShownArticle(article: $0) }
                        }
                        if piece.index != look.pieces.last?.index { Divider().overlay(Color.line) }
                    }
                }
                .card(padding: Spacing.sm)
                if missing.count > 1, idea.finds == nil {
                    Button { find(missing, idea: idea) } label: {
                        Label(String(localized: "Look for the \(missing.count) missing pieces"), systemImage: "magnifyingglass")
                    }
                    .buttonStyle(InkButtonStyle(prominent: looks.count == 1))
                }
            }
        }
    }

    /// The piece of the post first; what only looks like it is said to.
    private func find(_ garments: [IdeaDetails.Garment], idea: Idea) {
        Haptics.tap()
        let names = garments.map(\.wanted).joined(separator: ", ")
        ask = IdeaAsk(text: String(localized: "Find me, from my idea “\(idea.summary.title)”: \(names). First the exact piece of the post, then two or three close ones from other brands. Tell me which is which, and say so if the exact one can't be known."))
    }

    private func owned(_ index: Int, _ idea: Idea) -> Idea.Owned? {
        guard let wardrobe = idea.wardrobe, wardrobe.indices.contains(index) else { return nil }
        return wardrobe[index].owned
    }

    private func garmentRow(_ garment: IdeaDetails.Garment, owned: Idea.Owned?, idea: Idea, asks: Bool) -> some View {
        HStack(spacing: Spacing.sm) {
            if let owned {
                WardrobePhoto(url: owned.image).frame(width: 44, height: 55).clipShape(RoundedRectangle(cornerRadius: Radius.xs, style: .continuous))
            }
            VStack(alignment: .leading, spacing: 2) {
                Text(garment.name).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                if let reference = garment.reference { Text(verbatim: reference).font(.footnote.weight(.medium)).foregroundStyle(Color.accentInk) }
                if let owned {
                    Text("Like your \(owned.name)").font(.footnote).foregroundStyle(Color.text2)
                }
            }
            .fixedSize(horizontal: false, vertical: true)
            Spacer(minLength: Spacing.xs)
            if owned != nil { Badge(text: String(localized: "You have it"), tint: .good, fill: Color.good.opacity(0.14)) }
            if asks {
                Button { find([garment], idea: idea) } label: {
                    Image(systemName: "magnifyingglass")
                        .font(.subheadline.weight(.semibold)).foregroundStyle(Color.accentInk)
                        .frame(width: 44, height: 44)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Look for \(garment.name)")
            }
        }
        .frame(minHeight: 44)
        .padding(.vertical, 2)
    }

    @ViewBuilder
    private func habitSheet(_ habit: IdeaDetails.Habit, idea: Idea) -> some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            Text(habit.title).font(.headline).foregroundStyle(Color.ink)
            Text(habit.action).font(.subheadline).foregroundStyle(Color.ink)
            if let why = habit.why {
                Text("What the post says").font(.footnote.weight(.semibold)).foregroundStyle(Color.text2)
                Text(why).font(.subheadline).foregroundStyle(Color.text2)
            }
        }
        .fixedSize(horizontal: false, vertical: true)
        .frame(maxWidth: .infinity, alignment: .leading)
        .card()
        actionButton(.habit, title: String(localized: "Try it for 7 days"), done: String(localized: "In your goals"), symbol: "calendar.badge.checkmark", used: idea.used, prominent: true)
    }

    private func original(_ words: String, idea: Idea) -> some View {
        DisclosureGroup {
            VStack(alignment: .leading, spacing: Spacing.sm) {
                Text(verbatim: words)
                if idea.caption != nil, let voice = idea.voice {
                    Text("Said in the video").font(.footnote.weight(.semibold))
                    Text(verbatim: voice)
                }
            }
            .font(.footnote)
            .foregroundStyle(Color.text2)
            .textSelection(.enabled)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.top, Spacing.xs)
        } label: {
            Text("Text of the post").font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
        }
        .card()
    }

    // MARK: Actions

    private func primary(_ title: String, symbol: String, action: @escaping () -> Void) -> some View {
        Button { Haptics.tap(); action() } label: { Label(title, systemImage: symbol) }.buttonStyle(InkButtonStyle())
    }

    private func actionButton(_ action: IdeaAction, title: String, done: String, symbol: String, used: [String], prominent: Bool = false) -> some View {
        let taken = used.contains(action.rawValue)
        return Button { use(action) } label: {
            if working == action {
                ProgressView().controlSize(.small)
            } else {
                Label(taken ? done : title, systemImage: taken ? "checkmark" : symbol)
            }
        }
        .buttonStyle(InkButtonStyle(prominent: prominent && !taken))
        // The list may be wanted again another week; a session and a trial are made once.
        .disabled(working != nil || (taken && action != .groceries))
    }

    private func menu(_ idea: IdeaSummary, finds: Idea.Finds?) -> some View {
        Menu {
            if idea.link != nil { Button("Watch on Instagram", systemImage: "play.rectangle") { openPost(idea) } }
            if idea.status == .filed || idea.status == .asking {
                Button(idea.doneOn == nil ? String(localized: "I did it") : String(localized: "Not done yet"), systemImage: idea.doneOn == nil ? "checkmark" : "arrow.uturn.backward") {
                    let done = idea.doneOn == nil
                    change { _ = try await $0.setIdeaDone(id: idea.id, done: done) }
                }
            }
            if idea.status == .filed || idea.status == .asking {
                Button(discussTitle, systemImage: "bubble.left.and.text.bubble.right") { discuss() }.disabled(opening)
            }
            Button("Remind me", systemImage: "bell") { reminding = true }
            if idea.status == .filed, idea.link != nil {
                Button("Read it again", systemImage: "arrow.clockwise") { change { _ = try await $0.retryIdea(id: idea.id) } }
            }
            if finds?.state == .done {
                Button("Search the shops again", systemImage: "bag") { change { _ = try await $0.searchShops(ideaId: idea.id) } }
            }
            Menu("File under…", systemImage: "folder") {
                ForEach(store.list?.subjects ?? []) { subject in
                    Button { change { _ = try await $0.placeIdea(id: idea.id, subject: subject.id) } } label: {
                        Text(verbatim: "\(subject.emoji) \(subject.name)")
                    }
                    .disabled(subject.name == idea.subject)
                }
            }
            Divider()
            Button("Remove", systemImage: "trash", role: .destructive) { deleting = true }
        } label: {
            Image(systemName: "ellipsis.circle")
        }
        .accessibilityLabel("More")
    }

    private func openPost(_ idea: IdeaSummary) {
        guard let link = idea.link else { return }
        PlatformApp.open(link)
    }

    private var remindSheet: some View {
        NavigationStack {
            VStack {
                DatePicker("When", selection: $remindAt, in: Date.now..., displayedComponents: [.date, .hourAndMinute])
                    .datePickerStyle(.graphical)
                Spacer(minLength: 0)
            }
            .padding(Spacing.gutter)
            .background(Color.canvas)
            .navigationTitle("Remind me")
            #if os(iOS)
            .navigationBarTitleDisplayMode(.inline)
            #endif
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { reminding = false } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Add") {
                        reminding = false
                        use(.remind, at: remindAt)
                    }
                }
            }
        }
        #if os(iOS)
        .presentationDetents([.large])
        #else
        .frame(width: 420, height: 440)
        #endif
    }
}
