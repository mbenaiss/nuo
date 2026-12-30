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
            .background(Color.canvas)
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
        .background(Color.canvas)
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
                    .background(Color.card, in: RoundedRectangle(cornerRadius: Radius.md))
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
                            .background(Color.card, in: RoundedRectangle(cornerRadius: Radius.md))
                        }
                        .buttonStyle(PressableStyle())
                    }
                }
            }
            .padding(Spacing.gutter)
        }
        .safeAreaInset(edge: .bottom) {
            VStack(spacing: Spacing.sm) {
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
                }
                MuscuPrimaryButton(title: String(localized: "Start"), symbol: "play.fill") { store.start() }
                if store.has(.chat), MuscuCoach.bot(in: bots) != nil {
                    Button(action: takeFromChat) {
                        Label("Already started in the chat", systemImage: "bubble.left.and.text.bubble.right")
                            .font(.subheadline.weight(.semibold))
                            .frame(maxWidth: .infinity, minHeight: 44)
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .foregroundStyle(Color.accentInk)
                    .accessibilityHint("The Coach puts the sets you told it about in this session")
                }
            }
            .padding(Spacing.gutter)
            .background(Color.canvas)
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
            VStack(alignment: .leading, spacing: Spacing.md) {
                HStack {
                    Label { Text(run.startedAt, style: .timer).monospacedDigit() } icon: { Image(systemName: "stopwatch") }
                    Spacer()
                    Text("\(run.setsDone)/\(run.setsTotal(in: session)) sets")
                }
                .font(.subheadline.weight(.medium))
                .foregroundStyle(Color.text2)

                if let rest = run.rest {
                    MuscuRestCard(rest: rest, next: run.stepLabel(in: session), onAdd: { store.addRest(15) }, onSkip: { store.endRest() })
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
                    .background(Color.card, in: RoundedRectangle(cornerRadius: Radius.md))
                }

                let finished = run.realOrder.filter { run.isFinished(block: $0, in: session) && $0 != run.current }
                if !finished.isEmpty {
                    Text("Done: \(finished.map { run.title(of: $0, in: session) }.joined(separator: ", "))")
                        .font(.caption).foregroundStyle(Color.text2)
                }
            }
            .padding(Spacing.gutter)
        }
        .scrollDismissesKeyboard(.interactively)
        .safeAreaInset(edge: .bottom) {
            if !run.allDone(in: session) {
                HStack(spacing: Spacing.sm) {
                    Button("Skip") { store.skipSet() }
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(Color.text2)
                        .frame(height: 54)
                        .padding(.horizontal, Spacing.md)
                        .background(Color.chip, in: RoundedRectangle(cornerRadius: Radius.md))
                        .accessibilityHint("Skips this set without saving it")
                    MuscuPrimaryButton(title: String(localized: "Set done"), symbol: "checkmark") { store.completeSet() }
                }
                .padding(Spacing.gutter)
                .background(Color.canvas)
            }
        }
        .sheet(item: $sheet) { target in
            MuscuExerciseSheet(store: store, session: session, mode: target.mode)
                .presentationDetents([.large])
        }
        .fullScreenCover(item: $shown3D) { MuscuExercise3DView(target: $0) }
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
            Kicker(text: String(localized: "Every set is done"), symbol: "checkmark.seal.fill", tint: Color.good)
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
        .background(Color.card, in: RoundedRectangle(cornerRadius: Radius.lg))
    }
}

private struct MuscuRestCard: View {
    let rest: MuscuRun.Rest
    let next: String
    let onAdd: () -> Void
    let onSkip: () -> Void

    var body: some View {
        VStack(spacing: Spacing.sm) {
            Text(rest.kind == .block ? String(localized: "Block change") : String(localized: "Rest")).font(.subheadline.weight(.semibold)).foregroundStyle(Color.accentInk)
            // A rest that ends while this renders would make an empty range.
            let now = Date.now
            let end = max(rest.until, now)
            let start = min(now, end.addingTimeInterval(-TimeInterval(rest.total)))
            Text(timerInterval: now...end, countsDown: true)
                .font(.system(size: 64, weight: .bold, design: .rounded))
                .monospacedDigit()
                .foregroundStyle(Color.ink)
            ProgressView(timerInterval: start...end, countsDown: true) { EmptyView() } currentValueLabel: { EmptyView() }
                .tint(Color.accent)
            Text("Up next: \(next)").font(.footnote).foregroundStyle(Color.text2)
            HStack(spacing: Spacing.sm) {
                Button(action: onAdd) { Text(verbatim: "+15 s") }
                Button("Resume now", action: onSkip)
            }
            .buttonStyle(.bordered)
            .font(.subheadline.weight(.semibold))
        }
        .padding(CardMetrics.padding)
        .frame(maxWidth: .infinity)
        .background(Color.accentSoft, in: RoundedRectangle(cornerRadius: Radius.lg))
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
        VStack(alignment: .leading, spacing: Spacing.md) {
            HStack(alignment: .firstTextBaseline) {
                VStack(alignment: .leading, spacing: 2) {
                    if exercises.count > 1 {
                        Text("Block \(MuscuFormat.letter(run.current))").font(.title3.weight(.bold)).foregroundStyle(Color.ink)
                    }
                    Text(setLine).font(.subheadline).foregroundStyle(Color.text2)
                }
                Spacer()
                HStack(spacing: 4) {
                    ForEach(0..<session.sets, id: \.self) { i in
                        Capsule()
                            .fill(i < run.done[run.current] ? Color.good : i < run.done[run.current] + run.skipped[run.current] ? Color.text3 : i == run.done[run.current] + run.skipped[run.current] ? Color.accent : Color.line)
                            .frame(width: 18, height: 6)
                    }
                }
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("\(run.done[run.current]) of \(session.sets) sets done")
            }
            if let note = block.note {
                HStack(alignment: .top, spacing: Spacing.xs) {
                    Image(systemName: "text.bubble").foregroundStyle(Color.accentInk)
                    (Text("Coach's cue. ").bold() + Text(note))
                        .font(.footnote).foregroundStyle(Color.ink)
                }
                .padding(CardMetrics.compactPadding)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(Color.canvas, in: RoundedRectangle(cornerRadius: Radius.sm))
            }
            let logged = run.loggedSets(of: run.current).filter { $0.open != true }
            if !logged.isEmpty {
                Label {
                    Text(logged.enumerated().map { i, set in
                        String(localized: "Set \(i + 1): \(Self.summary(set))")
                    }.joined(separator: " · "))
                } icon: {
                    Image(systemName: "checkmark").foregroundStyle(Color.good)
                }
                .font(.caption).foregroundStyle(Color.text2)
            }
            ForEach(exercises) { exercise in
                MuscuExerciseRow(store: store, exercise: exercise, noted: run.noted(exercise, of: run.current), onReplace: { onReplace(exercise) }, onShow3D: show3D(exercise))
                if exercise.index < exercises.count - 1 {
                    Divider()
                }
            }
            if canAsk {
                Button(action: onAsk) {
                    Label("Ask the Coach", systemImage: "bubble.left.and.text.bubble.right")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(Color.accentInk)
                        .frame(maxWidth: .infinity, minHeight: 44)
                        .background(Color.accentSoft, in: RoundedRectangle(cornerRadius: Radius.sm))
                }
                .buttonStyle(PressableStyle())
            }
        }
        .padding(CardMetrics.padding)
        .background(Color.card, in: RoundedRectangle(cornerRadius: Radius.lg))
    }

    /// nil when the exercise has no 3D view.
    private func show3D(_ exercise: MuscuRun.LiveExercise) -> (() -> Void)? {
        guard let model = store.model3D(for: exercise.name) else { return nil }
        let detail = MuscuFormat.lift(sets: session.sets, reps: exercise.reps, kg: exercise.kg)
        return { onShow3D(MuscuExercise3DTarget(model: model, name: exercise.name, detail: detail)) }
    }

    /// "Set 3 of 3 · 10 reps · 2 reps in reserve".
    private var setLine: String {
        var parts = [String(localized: "Set \(min(run.setNumber(run.current), session.sets)) of \(session.sets)")]
        if let reps = run.exercises(of: run.current, in: session).first?.reps { parts.append(String(localized: "\(reps) reps")) }
        if let rir = session.rir { parts.append(String(localized: "\(rir) reps in reserve")) }
        return parts.joined(separator: " · ")
    }

    /// "36 kg × 10", or "36 kg × 10 + 14 kg × 15" for a superset.
    static func summary(_ set: MuscuRun.LoggedSet) -> String {
        set.exercises.map(summary).joined(separator: " + ")
    }

    static func summary(_ exercise: MuscuFinishedBody.Exercise) -> String {
        exercise.kg.map { "\(MuscuFormat.kg($0)) kg × \(exercise.reps)" } ?? "× \(exercise.reps)"
    }
}

private struct MuscuExerciseRow: View {
    let store: MuscuStore
    let exercise: MuscuRun.LiveExercise
    /// Already lifted in this set, told to the Coach: « Set done » logs only the others.
    let noted: MuscuFinishedBody.Exercise?
    let onReplace: () -> Void
    let onShow3D: (() -> Void)?
    @State private var kgText = ""
    @FocusState private var kgFocused: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            HStack(alignment: .top, spacing: Spacing.sm) {
                MuscuPhoto(path: store.photo(for: exercise.name), model: store.model3D(for: exercise.name), size: 76, onShow3D: onShow3D)
                VStack(alignment: .leading, spacing: 4) {
                    Text(exercise.swapped ? "⇄ \(exercise.name)" : exercise.name)
                        .font(.headline).foregroundStyle(Color.ink)
                    if exercise.swapped {
                        Text("instead of \(exercise.base.name)").font(.caption).foregroundStyle(Color.text2)
                    }
                    Button(action: onReplace) {
                        Label(exercise.swapped ? String(localized: "Swap") : String(localized: "Machine taken"), systemImage: "arrow.triangle.swap")
                            .font(.caption.weight(.semibold))
                            .frame(minHeight: 32)
                    }
                    .tint(Color.accentInk)
                }
                Spacer(minLength: 0)
                if let onShow3D { MuscuExercise3DButton(action: onShow3D) }
            }
            if let noted {
                Label("Noted by the Coach: \(MuscuBlockCard.summary(noted))", systemImage: "checkmark")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(Color.good)
            } else {
                HStack(spacing: Spacing.md) {
                    MuscuStepper(label: String(localized: "reps"), value: "\(exercise.reps)",
                                 minus: { store.setReps(exercise.reps - 1, key: exercise.key) },
                                 plus: { store.setReps(exercise.reps + 1, key: exercise.key) })
                    HStack(spacing: 6) {
                        TextField(text: $kgText, prompt: Text(verbatim: "0")) { Text("Weight") }
                            .keyboardType(.decimalPad)
                            .focused($kgFocused)
                            .multilineTextAlignment(.center)
                            .font(.title3.weight(.semibold).monospacedDigit())
                            .frame(width: 72, height: 40)
                            .background(Color.chip, in: RoundedRectangle(cornerRadius: Radius.xs))
                        Text(verbatim: "kg").font(.subheadline).foregroundStyle(Color.text2)
                    }
                }
            }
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
        .toolbar {
            if kgFocused {
                ToolbarItemGroup(placement: .keyboard) {
                    Spacer()
                    Button("OK") { kgFocused = false }
                }
            }
        }
    }

    static func parse(_ text: String) -> Double? {
        Double(text.replacingOccurrences(of: ",", with: ".").trimmingCharacters(in: .whitespaces))
    }
}

private struct MuscuStepper: View {
    let label: String
    let value: String
    let minus: () -> Void
    let plus: () -> Void

    var body: some View {
        HStack(spacing: 0) {
            Button(action: minus) { Image(systemName: "minus").frame(width: 40, height: 40) }
                .accessibilityLabel("Fewer \(label)")
            VStack(spacing: 0) {
                Text(value).font(.title3.weight(.semibold).monospacedDigit()).foregroundStyle(Color.ink)
                Text(label).font(.caption2).foregroundStyle(Color.text2)
            }
            .frame(minWidth: 44)
            Button(action: plus) { Image(systemName: "plus").frame(width: 40, height: 40) }
                .accessibilityLabel("More \(label)")
        }
        .foregroundStyle(Color.ink)
        .background(Color.chip, in: RoundedRectangle(cornerRadius: Radius.xs))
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
        .clipShape(RoundedRectangle(cornerRadius: Radius.xs))
    }
}

struct MuscuPrimaryButton: View {
    let title: String
    let symbol: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Label(title, systemImage: symbol)
                .font(.headline)
                .foregroundStyle(Color.onInk)
                .frame(maxWidth: .infinity)
                .frame(height: 54)
                .background(Color.inkFill, in: RoundedRectangle(cornerRadius: Radius.md))
        }
        .buttonStyle(PressableStyle())
    }
}
