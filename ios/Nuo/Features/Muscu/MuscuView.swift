import SwiftUI

/// The gym session of the day, opened from the Coach's chat or `nuo://muscu`: one card per machine with its photo,
/// the sets to tick and the loads, the rest timer, and the session logged for the Coach at the end.
struct MuscuScreen: View {
    let onClose: () -> Void
    @Environment(SessionStore.self) private var session
    @Environment(BotsStore.self) private var bots
    @Environment(AppRouter.self) private var router
    @State private var store = MuscuStore.shared
    @State private var wods = MuscuWodStore.shared
    @State private var confirmsAbandon = false
    @State private var confirmsFinish = false

    /// The WOD tab is offered when the gateway has WODs and nothing is under way.
    private var offersTabs: Bool { wods.available && !wods.wods.isEmpty && store.run == nil && wods.run == nil }
    private var showsWods: Bool { wods.run != nil || (offersTabs && wods.showsWods) || (store.session == nil && wods.wod != nil && store.run == nil) }

    var body: some View {
        NavigationStack {
            Group {
                if showsWods { wodContent } else { content }
            }
            .safeAreaInset(edge: .top) {
                if offersTabs { tabs }
            }
            .background(Color.page)
            .navigationTitle(showsWods ? String(localized: "WOD") : store.session?.name ?? String(localized: "Gym"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { toolbar }
        }
        .task {
            store.attach(session.api)
            wods.attach(session.api)
            await store.load()
        }
        .confirmationDialog("Abandon this session?", isPresented: $confirmsAbandon, titleVisibility: .visible) {
            Button("Abandon without saving", role: .destructive) { store.abandon() }
        }
        .confirmationDialog("Finish now?", isPresented: $confirmsFinish, titleVisibility: .visible) {
            Button("Finish session") { store.finishNow() }
        } message: {
            Text("You check the sets you did before they are saved for the Coach.")
        }
    }

    @ViewBuilder
    private var content: some View {
        if let current = store.session {
            if let run = store.run, run.sessionId == current.id {
                if run.isFinished {
                    MuscuRecap(store: store, session: current, run: run, onClose: {
                        store.close()
                        onClose()
                    })
                } else {
                    MuscuRunView(store: store, session: current, run: run)
                }
            } else {
                MuscuStart(store: store, session: current)
            }
        } else if store.loading {
            ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity)
        } else {
            ContentUnavailableView {
                Label("No session", systemImage: "dumbbell")
            } description: {
                Text(store.loadError ?? String(localized: "Ask the Coach to prepare a gym session."))
            } actions: {
                Button("Retry") { Task { await store.load() } }
            }
        }
    }

    private var tabs: some View {
        Picker("Kind of workout", selection: Binding(get: { wods.showsWods }, set: { wods.showsWods = $0 })) {
            Text("Sessions").tag(false)
            Text("WOD and HIIT").tag(true)
        }
        .pickerStyle(.segmented)
        .padding(.horizontal, Spacing.gutter)
        .padding(.vertical, Spacing.xs)
        .background(Color.page)
    }

    @ViewBuilder
    private var wodContent: some View {
        if let wod = wods.wod {
            if let run = wods.run, run.wodId == wod.id {
                if run.isFinished {
                    MuscuWodRecap(store: wods, wod: wod, run: run, onClose: {
                        wods.close()
                        onClose()
                    })
                } else {
                    MuscuWodRunView(store: wods, wod: wod, run: run)
                }
            } else {
                MuscuWodStart(store: wods, wod: wod)
            }
        } else {
            ContentUnavailableView {
                Label("No WOD", systemImage: "timer")
            } description: {
                Text("Ask the Coach for an AMRAP, an EMOM, a Tabata or a For Time.")
            }
        }
    }

    @ToolbarContentBuilder
    private var toolbar: some ToolbarContent {
        ToolbarItem(placement: .topBarLeading) {
            Button(action: onClose) { Image(systemName: "xmark") }
                .tint(Color.ink)
                .accessibilityLabel("Close")
        }
        if MuscuCoach.bot(in: bots) != nil {
            ToolbarItem(placement: .topBarTrailing) {
                Button {
                    Haptics.tap()
                    Task { await MuscuCoach.show(bots: bots, api: session.api, router: router) }
                } label: {
                    Image(systemName: "bubble.left.and.text.bubble.right")
                }
                .accessibilityLabel("Back to the Coach's chat")
            }
        }
        if !showsWods, let run = store.run, !run.isFinished {
            ToolbarItem(placement: .topBarTrailing) {
                Menu {
                    Button { confirmsFinish = true } label: { Label("Finish session", systemImage: "flag.checkered") }
                    Button(role: .destructive) { confirmsAbandon = true } label: { Label("Abandon", systemImage: "trash") }
                } label: {
                    Image(systemName: "ellipsis")
                }
                .tint(Color.ink)
                .accessibilityLabel("Options")
            }
        }
    }
}

// MARK: - Before starting

private struct MuscuStart: View {
    let store: MuscuStore
    let session: MuscuSession
    @Environment(BotsStore.self) private var bots
    @Environment(SessionStore.self) private var sessionStore
    @Environment(AppRouter.self) private var router
    @AppStorage(AppIdentity.local(.muscuWatchWorkout)) private var watchWorkout = false
    @State private var shown3D: MuscuExercise3DTarget?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Spacing.md) {
                VStack(alignment: .leading, spacing: Spacing.xs) {
                    Kicker(text: MuscuPlan.isPlanned(session, on: .now) ? String(localized: "Today's session") : String(localized: "Session"), symbol: "dumbbell.fill")
                    Text(session.name).font(.title2.weight(.bold)).foregroundStyle(Color.ink)
                    Text(MuscuFormat.summary(session)).font(.subheadline).foregroundStyle(Color.text2)
                    if !session.note.isEmpty {
                        Text(session.note).font(.footnote).foregroundStyle(Color.text2).padding(.top, Spacing.xxs)
                    }
                }
                ForEach(Array(session.blocks.enumerated()), id: \.offset) { bi, block in
                    VStack(alignment: .leading, spacing: Spacing.sm) {
                        Text("Block \(MuscuFormat.letter(bi))").font(.headline).foregroundStyle(Color.ink)
                        ForEach(Array(block.exercises.enumerated()), id: \.offset) { _, exercise in
                            HStack(spacing: Spacing.sm) {
                                let onShow3D = show3D(exercise)
                                MuscuPhoto(path: store.photo(for: exercise.name), model: store.model3D(for: exercise.name), size: 52, onShow3D: onShow3D)
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(exercise.name).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                                    Text(startLine(exercise)).font(.caption).foregroundStyle(Color.text2)
                                }
                                if let onShow3D {
                                    Spacer(minLength: 0)
                                    MuscuExercise3DButton(action: onShow3D)
                                }
                            }
                        }
                    }
                    .padding(CardMetrics.padding)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(CardFill(), in: RoundedRectangle(cornerRadius: Radius.md))
                }
                // Off, Apple's Workout app records the session and the rests reach the wrist as notifications.
                if WatchSync.shared.hasWatchApp {
                    Toggle(isOn: $watchWorkout) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text("Nuo workout on the watch").font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                            Text("Opens Nuo on the watch with a Strength workout, so each rest shows there. It replaces a workout of Apple's Workout app.")
                                .font(.caption).foregroundStyle(Color.text2)
                        }
                    }
                    .tint(Color.accent)
                    .padding(CardMetrics.padding)
                    .background(CardFill(), in: RoundedRectangle(cornerRadius: Radius.md))
                }
                let others = store.sessions.filter { $0.id != session.id }
                if !others.isEmpty {
                    Text("Other sessions").font(.headline).foregroundStyle(Color.ink).padding(.top, Spacing.xs)
                    ForEach(others) { other in
                        Button { store.select(other.id) } label: {
                            HStack {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(other.name).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                                    Text(MuscuFormat.summary(other)).font(.caption).foregroundStyle(Color.text2)
                                }
                                Spacer()
                                Image(systemName: "chevron.right").font(.caption.weight(.bold)).foregroundStyle(Color.text3)
                            }
                            .padding(CardMetrics.padding)
                            .background(CardFill(), in: RoundedRectangle(cornerRadius: Radius.md))
                        }
                        .buttonStyle(PressableStyle())
                    }
                }
            }
            .padding(Spacing.gutter)
        }
        .floatingBar {
            VStack(spacing: Spacing.sm) {
                if store.has(.chat), MuscuCoach.bot(in: bots) != nil {
                    Button(action: takeFromChat) {
                        Label("Already started in the chat", systemImage: "bubble.left.and.text.bubble.right")
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(Color.ink)
                            .padding(.horizontal, Spacing.md)
                            .frame(minHeight: 44)
                            .chipSurface()
                    }
                    .buttonStyle(PressableStyle())
                    .accessibilityHint("The Coach puts the sets you told it about in this session")
                }
                MuscuPrimaryButton(title: String(localized: "Start"), symbol: "play.fill") { store.start() }
            }
            .padding(.horizontal, Spacing.gutter)
            .padding(.vertical, Spacing.xs)
        }
        .fullScreenCover(item: $shown3D) { MuscuExercise3DView(target: $0) }
    }

    private func takeFromChat() {
        let text = String(localized: "I already started the session « \(session.name) » (id \(session.id)) with you in this chat: put every set I told you about in the Gym screen, so I can go on there.")
        Task { await MuscuCoach.open(text, send: true, bots: bots, api: sessionStore.api, router: router) }
    }

    /// nil when the exercise has no 3D view.
    private func show3D(_ exercise: MuscuExercise) -> (() -> Void)? {
        guard let model = store.model3D(for: exercise.name) else { return nil }
        let detail = MuscuFormat.lift(sets: session.sets, reps: exercise.reps, kg: store.loads.kg(for: exercise.name))
        return { shown3D = MuscuExercise3DTarget(model: model, name: exercise.name, detail: detail) }
    }

    private func startLine(_ exercise: MuscuExercise) -> String {
        var parts = ["\(session.sets) × \(exercise.reps)"]
        if let kg = store.loads.kg(for: exercise.name) { parts.append(String(localized: "\(MuscuFormat.kg(kg)) kg last time")) }
        if let alt = exercise.alts.first { parts.append(String(localized: "or \(alt)")) }
        return parts.joined(separator: " · ")
    }
}

// MARK: - During the session

/// What a sheet of the run screen is about: replacing one exercise, or adding one.
struct MuscuSheetTarget: Identifiable {
    let mode: MuscuExerciseSheet.Mode
    let id = UUID()
}

private struct MuscuRunView: View {
    let store: MuscuStore
    let session: MuscuSession
    let run: MuscuRun
    @Environment(BotsStore.self) private var bots
    @Environment(SessionStore.self) private var sessionStore
    @Environment(AppRouter.self) private var router
    @State private var sheet: MuscuSheetTarget?
    @State private var shown3D: MuscuExercise3DTarget?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Spacing.lg) {
                if let rest = run.rest {
                    MuscuRestCard(rest: rest, onAdd: { store.addRest(15) }, onSkip: { store.endRest() })
                }

                if run.allDone(in: session) {
                    MuscuAllDoneCard(canAdd: store.has(.extras), onAdd: { sheet = MuscuSheetTarget(mode: .add) }, onFinish: { store.finishNow() })
                } else {
                    MuscuBlockCard(store: store, session: session, run: run, canAsk: MuscuCoach.bot(in: bots) != nil,
                                   onReplace: { exercise in
                                       store.target(block: run.current, exercise: exercise.index)
                                       sheet = MuscuSheetTarget(mode: .replace(block: run.current, exercise: exercise.index, name: exercise.name, alts: exercise.alts))
                                   },
                                   onShow3D: { shown3D = $0 },
                                   onAsk: askCoach)
                }

                let remaining = run.remainingBlocks(in: session)
                if !remaining.isEmpty || store.has(.extras) {
                    Text("Next, in any order").font(.headline).foregroundStyle(Color.ink).padding(.top, Spacing.xs)
                    VStack(spacing: 0) {
                        ForEach(remaining, id: \.self) { bi in
                            Button { store.switchBlock(to: bi) } label: { remainingRow(bi) }
                                .buttonStyle(PressableStyle())
                            Divider().padding(.leading, CardMetrics.rowInset)
                        }
                        if store.has(.extras) {
                            Button { sheet = MuscuSheetTarget(mode: .add) } label: {
                                Label("Add an exercise outside the session", systemImage: "plus")
                                    .font(.subheadline.weight(.semibold))
                                    .foregroundStyle(Color.accentInk)
                                    .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
                                    .padding(.horizontal, CardMetrics.rowInset)
                            }
                            .buttonStyle(PressableStyle())
                        }
                    }
                    .background(CardFill(), in: RoundedRectangle(cornerRadius: Radius.md))
                }

                let finished = run.realOrder.filter { run.isFinished(block: $0, in: session) && $0 != run.current }
                if !finished.isEmpty {
                    Text("Done: \(finished.map { run.title(of: $0, in: session) }.joined(separator: ", "))")
                        .font(.caption).foregroundStyle(Color.text2)
                }
            }
            .padding(Spacing.gutter)
        }
        .dismissesKeyboardOnTouch(scroll: .interactively)
        .floatingBar {
            if !run.allDone(in: session) {
                HStack(spacing: Spacing.sm) {
                    // The number pad has no key to put it away.
                    if Keyboard.shared.isShown {
                        Button { Keyboard.dismiss() } label: { sideLabel(Image(systemName: "keyboard.chevron.compact.down")) }
                            .accessibilityLabel("Hide keyboard")
                    } else {
                        Button { store.skipSet() } label: { sideLabel(Text("Skip")) }
                            .accessibilityHint("Skips this set without saving it")
                    }
                    MuscuPrimaryButton(title: String(localized: "Set done")) {
                        Keyboard.dismiss()
                        store.completeSet()
                    }
                }
                .buttonStyle(PressableStyle())
                .padding(.horizontal, Spacing.gutter)
                .padding(.vertical, Spacing.xs)
            }
        }
        .toolbar {
            ToolbarItem(placement: .principal) {
                VStack(spacing: 0) {
                    Text(session.name).font(.headline).foregroundStyle(Color.ink)
                    Text("\(run.setsDone) of \(run.setsTotal(in: session)) sets done · \(Text(run.startedAt, style: .timer))")
                        .font(.caption.monospacedDigit()).foregroundStyle(Color.text2)
                }
                .lineLimit(1)
                .accessibilityElement(children: .combine)
            }
        }
        .sheet(item: $sheet) { target in
            MuscuExerciseSheet(store: store, session: session, mode: target.mode)
                .presentationDetents([.large])
        }
        .fullScreenCover(item: $shown3D) { MuscuExercise3DView(target: $0) }
    }

    private func sideLabel(_ label: some View) -> some View {
        label
            .font(.headline)
            .foregroundStyle(Color.ink)
            .padding(.horizontal, Spacing.lg)
            .frame(minWidth: 84, minHeight: 54)
            .actionSurface(prominent: false)
    }

    private func remainingRow(_ bi: Int) -> some View {
        let exercises = run.exercises(of: bi, in: session)
        return HStack(spacing: Spacing.sm) {
            MuscuPhoto(path: exercises.first.flatMap { store.photo(for: $0.name) }, model: exercises.first.flatMap { store.model3D(for: $0.name) }, size: 40)
            VStack(alignment: .leading, spacing: 2) {
                Text(exercises.map(\.name).joined(separator: " + "))
                    .font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink).multilineTextAlignment(.leading)
                Text(remainingDetail(bi, exercises)).font(.caption).foregroundStyle(Color.text2)
            }
            Spacer()
            Image(systemName: "chevron.right").font(.caption.weight(.bold)).foregroundStyle(Color.text3)
        }
        .padding(.horizontal, CardMetrics.rowInset)
        .padding(.vertical, CardMetrics.compactPadding)
        .contentShape(Rectangle())
    }

    private func remainingDetail(_ bi: Int, _ exercises: [MuscuRun.LiveExercise]) -> String {
        var parts: [String] = []
        if run.done[bi] > 0 { parts.append(String(localized: "\(run.done[bi])/\(session.sets) sets")) }
        else if !run.loggedSets(of: bi).isEmpty { parts.append(String(localized: "started in the chat")) }
        if exercises.count == 1, let kg = exercises[0].kg { parts.append(String(localized: "\(MuscuFormat.kg(kg)) kg last time")) }
        if run.isAdded(bi) { parts.append(String(localized: "added")) }
        return parts.isEmpty ? String(localized: "\(session.sets) sets") : parts.joined(separator: " · ")
    }

    private func askCoach() {
        let exercise = run.exercises(of: run.current, in: session).first
        store.target(block: run.current, exercise: exercise?.index ?? 0)
        let text = exercise.map { String(localized: "Session « \(session.name) », \($0.name): ") }
            ?? String(localized: "Session « \(session.name) »: ")
        Task { await MuscuCoach.open(text, send: false, bots: bots, api: sessionStore.api, router: router) }
    }
}

private struct MuscuAllDoneCard: View {
    let canAdd: Bool
    let onAdd: () -> Void
    let onFinish: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            Text("Every set is done").font(.title3.bold()).foregroundStyle(Color.ink)
            Text("Finish to check the session before it is saved.").font(.subheadline).foregroundStyle(Color.text2)
            MuscuPrimaryButton(title: String(localized: "Finish session"), symbol: "flag.checkered", action: onFinish)
            if canAdd {
                Button(action: onAdd) {
                    Label("Add an exercise", systemImage: "plus").font(.subheadline.weight(.semibold)).frame(maxWidth: .infinity, minHeight: 44)
                }
                .tint(Color.accentInk)
            }
        }
        .padding(CardMetrics.padding)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(CardFill(), in: RoundedRectangle(cornerRadius: Radius.lg))
    }
}

/// The rest, the largest thing on the screen while it lasts.
private struct MuscuRestCard: View {
    let rest: MuscuRun.Rest
    let onAdd: () -> Void
    let onSkip: () -> Void
    @ScaledMetric(relativeTo: .largeTitle) private var digits: CGFloat = 84

    var body: some View {
        // A rest that ends while this renders would make an empty range.
        let now = Date.now
        let end = max(rest.until, now)
        let start = min(now, end.addingTimeInterval(-TimeInterval(rest.total)))
        VStack(alignment: .leading, spacing: Spacing.xs) {
            HStack(alignment: .bottom, spacing: Spacing.sm) {
                VStack(alignment: .leading, spacing: 0) {
                    Text(rest.kind == .block ? String(localized: "Block change") : String(localized: "Rest"))
                        .font(.body).foregroundStyle(Color.text2)
                    Text(timerInterval: now...end, countsDown: true)
                        .font(.system(size: digits, weight: .semibold))
                        .monospacedDigit()
                        .tracking(-2)
                        .foregroundStyle(Color.ink)
                        .lineLimit(1)
                        .minimumScaleFactor(0.5)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                VStack(spacing: Spacing.xs) {
                    Button(action: onAdd) { label(Text(verbatim: "+15 s")) }
                        .accessibilityLabel("Rest 15 seconds more")
                    Button(action: onSkip) { label(Text("Resume")) }
                }
                .fixedSize()
                .buttonStyle(PressableStyle())
                .padding(.bottom, Spacing.sm)
            }
            ProgressView(timerInterval: start...end, countsDown: true) { EmptyView() } currentValueLabel: { EmptyView() }
                .tint(Color.ink)
                .accessibilityHidden(true)
        }
    }

    private func label(_ text: Text) -> some View {
        text.font(.subheadline.weight(.semibold))
            .foregroundStyle(Color.accentInk)
            .padding(.horizontal, 14)
            .frame(maxWidth: .infinity, minHeight: 40)
            .background(Color.chip, in: Capsule())
            .contentShape(Capsule())
    }
}

private struct MuscuBlockCard: View {
    let store: MuscuStore
    let session: MuscuSession
    let run: MuscuRun
    let canAsk: Bool
    let onReplace: (MuscuRun.LiveExercise) -> Void
    let onShow3D: (MuscuExercise3DTarget) -> Void
    let onAsk: () -> Void

    var body: some View {
        let block = run.blocks(in: session)[run.current]
        let exercises = run.exercises(of: run.current, in: session)
        VStack(alignment: .leading, spacing: Spacing.lg) {
            if exercises.count > 1 {
                Text("Block \(MuscuFormat.letter(run.current))").font(.title3.bold()).foregroundStyle(Color.ink)
            }
            ForEach(exercises) { exercise in
                MuscuExerciseSets(store: store, session: session, run: run, exercise: exercise, alone: exercises.count == 1,
                                  onReplace: { onReplace(exercise) }, onShow3D: show3D(exercise))
            }
            if block.note != nil || canAsk {
                VStack(alignment: .leading, spacing: Spacing.xxs) {
                    if let note = block.note {
                        Text("\(Text(verbatim: "Coach").bold()) \(note)").font(.body).foregroundStyle(Color.ink)
                    }
                    if canAsk {
                        Button("Ask the Coach", action: onAsk)
                            .font(.body)
                            .foregroundStyle(Color.accentInk)
                            .frame(minHeight: 44)
                    }
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    /// nil when the exercise has no 3D view.
    private func show3D(_ exercise: MuscuRun.LiveExercise) -> (() -> Void)? {
        guard let model = store.model3D(for: exercise.name) else { return nil }
        let detail = MuscuFormat.lift(sets: session.sets, reps: exercise.reps, kg: exercise.kg)
        return { onShow3D(MuscuExercise3DTarget(model: model, name: exercise.name, detail: detail)) }
    }
}

/// An exercise and its sets: done, the one on screen with its load and reps to adjust, then what is left.
private struct MuscuExerciseSets: View {
    let store: MuscuStore
    let session: MuscuSession
    let run: MuscuRun
    let exercise: MuscuRun.LiveExercise
    /// The only one of its block; a superset shows smaller ones.
    let alone: Bool
    let onReplace: () -> Void
    let onShow3D: (() -> Void)?
    @State private var kgText = ""
    @FocusState private var kgFocused: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.md) {
            header
            table
            HStack(spacing: Spacing.lg) {
                if let onShow3D { Button("See in 3D", action: onShow3D) }
                Button(action: onReplace) { Text(exercise.swapped ? LocalizedStringKey("Swap") : LocalizedStringKey("Machine taken")) }
            }
            .font(.body)
            .foregroundStyle(Color.accentInk)
            .buttonStyle(.plain)
            .frame(minHeight: 30)
        }
        .onAppear { kgText = exercise.kg.map { MuscuFormat.kg($0) } ?? "" }
        .onChange(of: exercise.kg) { _, kg in
            // A replacement brings its own last load; the user's own typing is left as typed.
            if Self.parse(kgText) != kg { kgText = kg.map { MuscuFormat.kg($0) } ?? "" }
        }
        .onChange(of: kgText) { _, text in
            let kg = Self.parse(text)
            if kg != exercise.kg { store.setKg(kg, key: exercise.key) }
        }
    }

    private var header: some View {
        HStack(spacing: Spacing.md) {
            MuscuPhoto(path: store.photo(for: exercise.name), model: store.model3D(for: exercise.name), size: alone ? 84 : 64, onShow3D: onShow3D)
            VStack(alignment: .leading, spacing: 2) {
                Text(exercise.name)
                    .font(alone ? .title.bold() : .title3.bold())
                    .foregroundStyle(Color.ink)
                    .minimumScaleFactor(0.8)
                if exercise.swapped {
                    Text("instead of \(exercise.base.name)").font(.subheadline).foregroundStyle(Color.text2)
                } else if let rir = session.rir {
                    Text("\(rir) reps in reserve").font(.body).foregroundStyle(Color.text2)
                }
            }
        }
    }

    private var table: some View {
        let block = run.current
        let done = run.loggedSets(of: block).filter { $0.open != true }.map { set in set.exercises.first { $0.base == exercise.base.name } }
        let skipped = run.skipped[block], number = run.setNumber(block)
        return VStack(spacing: 0) {
            ForEach(Array(done.enumerated()), id: \.offset) { position, set in
                row(position + 1, kg: set?.kg, reps: set?.reps, tint: .text2) {
                    Image(systemName: "checkmark").font(.footnote.weight(.semibold)).foregroundStyle(Color.good).accessibilityLabel("Done")
                }
            }
            ForEach(0..<skipped, id: \.self) { position in
                row(done.count + position + 1, text: String(localized: "muscu.skipped", defaultValue: "Skipped"))
            }
            if number <= session.sets {
                if let noted = run.noted(exercise, of: block) {
                    row(number, kg: noted.kg, reps: noted.reps, tint: .ink) {
                        Text("Noted by the Coach").font(.footnote).foregroundStyle(Color.good)
                    }
                } else {
                    current(number)
                }
                ForEach(Array((number + 1)..<(max(session.sets, number) + 1)), id: \.self) { next in
                    row(next, kg: exercise.kg, reps: exercise.reps, tint: .text3) { EmptyView() }
                }
            }
        }
        .padding(6)
        .background(CardFill(), in: RoundedRectangle(cornerRadius: Radius.lg, style: .continuous))
    }

    private func row(_ number: Int, kg: Double?, reps: Int?, tint: Color, @ViewBuilder mark: () -> some View) -> some View {
        HStack(spacing: 0) {
            Text(number, format: .number).frame(width: Self.numberWidth, alignment: .leading)
            Text(verbatim: kg.map { "\(MuscuFormat.kg($0)) kg" } ?? "").frame(maxWidth: .infinity, alignment: .leading)
            Text(reps.map { String(localized: "\($0) reps") } ?? "").frame(maxWidth: .infinity, alignment: .leading)
            HStack(spacing: 0) { mark() }.frame(minWidth: Self.markWidth, alignment: .trailing)
        }
        .font(.body.monospacedDigit())
        .foregroundStyle(tint)
        .padding(.horizontal, 10)
        .frame(minHeight: 40)
        .accessibilityElement(children: .combine)
        .accessibilityLabel("Set \(number)")
        .accessibilityValue(Text(verbatim: [kg.map { "\(MuscuFormat.kg($0)) kg" }, reps.map { String(localized: "\($0) reps") }].compactMap { $0 }.joined(separator: ", ")))
    }

    private func row(_ number: Int, text: String) -> some View {
        HStack(spacing: 0) {
            Text(number, format: .number).frame(width: Self.numberWidth, alignment: .leading)
            Text(text)
            Spacer(minLength: 0)
        }
        .font(.body.monospacedDigit())
        .foregroundStyle(Color.text3)
        .padding(.horizontal, 10)
        .frame(minHeight: 40)
        .accessibilityElement(children: .combine)
    }

    private static let numberWidth: CGFloat = 26
    /// Kept on the rows without a mark, so the columns line up.
    private static let markWidth: CGFloat = 20
    /// The smallest pair of plates of most machines and bars.
    private static let kgStep = 2.5

    private func current(_ number: Int) -> some View {
        HStack(spacing: 4) {
            Text(number, format: .number).font(.body.weight(.semibold).monospacedDigit()).foregroundStyle(Color.ink)
                .frame(width: Self.numberWidth - 4, alignment: .leading)
            HStack(spacing: 0) {
                step("minus", label: "Fewer kg") { setKg((exercise.kg ?? 0) - Self.kgStep) }
                HStack(alignment: .firstTextBaseline, spacing: 3) {
                    // A text field sized to itself cuts its last digits ("42…" for 42.5): the text sets the width.
                    Text(verbatim: kgText.isEmpty ? "0" : kgText)
                        .padding(.leading, 4)
                        .fixedSize()
                        .hidden()
                        .overlay {
                            TextField(text: $kgText, prompt: Text(verbatim: "0")) { Text("Weight") }
                                .keyboardType(.decimalPad)
                                .focused($kgFocused)
                                .multilineTextAlignment(.trailing)
                                .foregroundStyle(Color.ink)
                        }
                        .font(.title2.weight(.semibold).monospacedDigit())
                    Text(verbatim: "kg").font(.subheadline).foregroundStyle(Color.text2)
                }
                .frame(maxWidth: .infinity)
                .contentShape(Rectangle())
                .onTapGesture { kgFocused = true }
                step("plus", label: "More kg") { setKg((exercise.kg ?? 0) + Self.kgStep) }
            }
            HStack(spacing: 0) {
                step("minus", label: "Fewer reps") { store.setReps(exercise.reps - 1, key: exercise.key) }
                HStack(alignment: .firstTextBaseline, spacing: 3) {
                    Text(exercise.reps, format: .number)
                        .font(.title2.weight(.semibold).monospacedDigit())
                        .foregroundStyle(Color.ink)
                    Text("reps").font(.subheadline).foregroundStyle(Color.text2)
                }
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .frame(maxWidth: .infinity)
                step("plus", label: "More reps") { store.setReps(exercise.reps + 1, key: exercise.key) }
            }
        }
        .padding(.leading, 10)
        .frame(minHeight: 58)
        .background(Color.chip, in: RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
        // Two loads and four buttons on a line: past this size nothing would be left of the numbers.
        .dynamicTypeSize(...DynamicTypeSize.xxLarge)
    }

    private func step(_ symbol: String, label: LocalizedStringKey, action: @escaping () -> Void) -> some View {
        Button {
            Haptics.tap()
            action()
        } label: {
            Image(systemName: symbol)
                .font(.body.weight(.semibold))
                .foregroundStyle(Color.accentInk)
                .frame(width: 36, height: 44)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
    }

    private func setKg(_ kg: Double) { store.setKg(kg > 0 ? kg : nil, key: exercise.key) }

    static func parse(_ text: String) -> Double? {
        Double(text.replacingOccurrences(of: ",", with: ".").trimmingCharacters(in: .whitespaces))
    }
}

// MARK: - Pieces

/// The small picture of an exercise: from its 3D view when it has one, else the machine's photo.
struct MuscuPhoto: View {
    let path: String?
    var model: MuscuExercise3D?
    let size: CGFloat
    /// A tap on the picture opens the 3D view, like the « 3D » button beside it.
    var onShow3D: (() -> Void)?

    var body: some View {
        // Hidden from VoiceOver: it adds nothing to the name and the button beside it.
        Group {
            if let onShow3D {
                Button(action: onShow3D) { picture }.buttonStyle(PressableStyle())
            } else {
                picture
            }
        }
        .accessibilityHidden(true)
    }

    private var picture: some View {
        Group {
            if let image = model.flatMap({ UIImage(named: $0.picture) }) {
                Image(uiImage: image).resizable().scaledToFill()
            } else if let path {
                RemoteImage(url: path)
            } else {
                Image(systemName: "dumbbell.fill").font(.system(size: size * 0.35)).foregroundStyle(Color.text3)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(Color.chip)
            }
        }
        .frame(width: size, height: size)
        .clipShape(RoundedRectangle(cornerRadius: size > 60 ? 20 : Radius.xs, style: .continuous))
    }
}

struct MuscuPrimaryButton: View {
    let title: String
    var symbol: String?
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: Spacing.xs) {
                if let symbol { Image(systemName: symbol) }
                Text(title)
            }
            .font(.headline)
            .foregroundStyle(Color.onAccent)
            .frame(maxWidth: .infinity, minHeight: 54)
            .actionSurface(prominent: true)
        }
        .buttonStyle(PressableStyle())
    }
}
