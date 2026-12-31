import SwiftUI

/// The end of a session, in two steps. First what was lifted (a forgotten load can still be given), the Apple Watch's
/// figures from Santé, and where it is logged: a workout the Coach already logged that day, or a new one. Once saved,
/// what this run did differently can be sent to the Coach to update the session type.
struct MuscuRecap: View {
    let store: MuscuStore
    let session: MuscuSession
    let run: MuscuRun
    let onClose: () -> Void
    @Environment(BotsStore.self) private var bots
    @Environment(SessionStore.self) private var sessionStore
    @Environment(AppRouter.self) private var router
    @State private var health: MuscuHealthFigures?
    @State private var dayWorkouts: [MuscuDayWorkouts.Workout] = []
    /// The workout of the day to complete; nil logs a new one.
    @State private var into: Int?
    @State private var kept: Set<String> = []

    var body: some View {
        Group {
            if run.uploaded { typeStep } else { saveStep }
        }
        .task {
            async let figures = MuscuHealth.figures(from: run.startedAt, to: run.endedAt ?? .now)
            async let workouts = store.dayWorkouts()
            dayWorkouts = await workouts
            // A workout the Coach logged as gym that day is most likely this one, told in the chat.
            into = MuscuChat.likely(dayWorkouts)?.id
            health = await figures
        }
    }

    // MARK: Save

    private var saveStep: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Spacing.md) {
                VStack(alignment: .leading, spacing: Spacing.xs) {
                    Kicker(text: String(localized: "Session finished"), symbol: "flag.checkered", tint: Color.good)
                    Text(session.name).font(.title2.weight(.bold)).foregroundStyle(Color.ink)
                    let sent = run.finishedBody()
                    Text("\(MuscuFormat.clock(sent.seconds)) · \(run.setsDone)/\(run.setsTotal(in: session)) sets")
                        .font(.subheadline).foregroundStyle(Color.text2)
                }
                if let health { healthCard(health) }
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(Array(run.realOrder.enumerated()), id: \.element) { position, bi in
                        if position > 0 { Divider().padding(.leading, CardMetrics.rowInset) }
                        VStack(alignment: .leading, spacing: 4) {
                            HStack {
                                Text(run.title(of: bi, in: session)).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                                if run.isAdded(bi) {
                                    Text("added").font(.caption.weight(.semibold)).foregroundStyle(Color.accentInk)
                                }
                            }
                            ForEach(lines(block: bi), id: \.self) { line in
                                Text(line).font(.footnote).foregroundStyle(Color.text2)
                            }
                        }
                        .padding(.horizontal, CardMetrics.rowInset)
                        .padding(.vertical, CardMetrics.rowVertical)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(CardFill(), in: RoundedRectangle(cornerRadius: Radius.md))

                let missing = run.exercisesWithoutLoad
                if !missing.isEmpty {
                    VStack(alignment: .leading, spacing: Spacing.sm) {
                        Text("Loads not noted").font(.headline).foregroundStyle(Color.ink)
                        Text("Leave empty for a bodyweight exercise.").font(.caption).foregroundStyle(Color.text2)
                        ForEach(missing, id: \.self) { name in
                            MuscuMissingLoad(name: name) { kg in store.fillMissingKg(kg, for: name) }
                        }
                    }
                    .padding(CardMetrics.padding)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(CardFill(), in: RoundedRectangle(cornerRadius: Radius.md))
                }

                if !dayWorkouts.isEmpty { mergeChoice }
                uploadStatus
            }
            .padding(Spacing.gutter)
        }
        .dismissesKeyboardOnTouch(scroll: .interactively)
        .floatingBar {
            MuscuPrimaryButton(title: String(localized: "Save"), symbol: "checkmark") {
                Task { await store.send(into: into) }
            }
            .disabled(store.upload == .sending)
            .padding(.horizontal, Spacing.gutter)
            .padding(.vertical, Spacing.xs)
            .hiddenWhileTyping()
        }
    }

    private func healthCard(_ figures: MuscuHealthFigures) -> some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            Label("Apple Health", systemImage: "heart.fill").font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                .symbolRenderingMode(.multicolor)
            TileGrid(minimum: 70) {
                StatTile(label: String(localized: "Duration"), value: "\(Int((Double(figures.seconds) / 60).rounded()))", unit: "min")
                if let avg = figures.averageHeartRate { StatTile(label: String(localized: "Avg HR"), value: "\(avg)", unit: "bpm") }
                if let max = figures.maxHeartRate { StatTile(label: String(localized: "Max HR"), value: "\(max)", unit: "bpm") }
                if let kcal = figures.activeKcal { StatTile(label: String(localized: "Active"), value: "\(kcal)", unit: "kcal") }
            }
            Text("Read from Health on this iPhone, not sent.").font(.caption2).foregroundStyle(Color.text2)
        }
        .padding(CardMetrics.padding)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(CardFill(), in: RoundedRectangle(cornerRadius: Radius.md))
    }

    private var mergeChoice: some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            Text("A workout is already logged that day").font(.headline).foregroundStyle(Color.ink)
            ForEach(dayWorkouts) { workout in
                choice(selected: into == workout.id, title: String(localized: "Complete « \(workout.title) »"), detail: Self.time(workout.createdAt)) {
                    into = workout.id
                }
            }
            choice(selected: into == nil, title: String(localized: "Log a new workout"), detail: nil) { into = nil }
        }
        .padding(CardMetrics.padding)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(CardFill(), in: RoundedRectangle(cornerRadius: Radius.md))
    }

    private func choice(selected: Bool, title: String, detail: String?, action: @escaping () -> Void) -> some View {
        Button {
            Haptics.selection()
            action()
        } label: {
            HStack(spacing: Spacing.sm) {
                Image(systemName: selected ? "largecircle.fill.circle" : "circle")
                    .foregroundStyle(selected ? Color.ink : Color.text3)
                VStack(alignment: .leading, spacing: 1) {
                    Text(title).font(.subheadline).foregroundStyle(Color.ink).multilineTextAlignment(.leading)
                    if let detail { Text(detail).font(.caption).foregroundStyle(Color.text2) }
                }
                Spacer(minLength: 0)
            }
            .frame(minHeight: 44)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(selected ? .isSelected : [])
    }

    /// "12:30" from the gateway's "2026-09-08 12:30:00" (the Coach's database, local time).
    static func time(_ createdAt: String?) -> String? {
        guard let createdAt, createdAt.count >= 16 else { return nil }
        let start = createdAt.index(createdAt.startIndex, offsetBy: 11)
        return String(createdAt[start..<createdAt.index(start, offsetBy: 5)])
    }

    @ViewBuilder
    private var uploadStatus: some View {
        if store.upload == .sending {
            Label("Saving for the Coach…", systemImage: "arrow.up.circle").foregroundStyle(Color.text2)
        } else if case let .failed(message) = store.upload {
            VStack(alignment: .leading, spacing: Spacing.xs) {
                Label("Not sent to the Coach yet", systemImage: "exclamationmark.triangle.fill").foregroundStyle(Color.bad)
                Text(message).font(.caption).foregroundStyle(Color.text2)
            }
        }
    }

    /// "Pec Fly · 3 × 12 · 40 → 42.5 kg" per exercise of the block, in the order of the superset.
    private func lines(block: Int) -> [String] {
        var rows: [(index: Int, name: String, base: String, reps: [Int], kgs: [Double])] = []
        // A set told to the Coach may lack an exercise of its superset: the planned place tells them apart.
        let planned = run.blocks(in: session)[block].exercises.map(\.name)
        for set in run.log where set.block == block {
            for (position, exercise) in set.exercises.enumerated() {
                let index = planned.firstIndex(of: exercise.base) ?? position
                if let i = rows.firstIndex(where: { $0.index == index && $0.name == exercise.name }) {
                    rows[i].reps.append(exercise.reps)
                    if let kg = exercise.kg { rows[i].kgs.append(kg) }
                } else {
                    rows.append((index, exercise.name, exercise.base, [exercise.reps], exercise.kg.map { [$0] } ?? []))
                }
            }
        }
        return rows.sorted { $0.index < $1.index }.map { row in
            let reps = Set(row.reps).count == 1 ? "\(row.reps.count) × \(row.reps[0])" : row.reps.map(String.init).joined(separator: ", ")
            var line = row.name != row.base ? String(localized: "\(row.name) instead of \(row.base)") + " · \(reps)" : "\(row.name) · \(reps)"
            if let first = row.kgs.first, let last = row.kgs.last {
                line += first == last ? " · \(MuscuFormat.kg(last)) kg" : " · \(MuscuFormat.kg(first)) → \(MuscuFormat.kg(last)) kg"
            }
            return line
        }
    }

    // MARK: Session type

    @ViewBuilder
    private var typeStep: some View {
        let changes = MuscuTypeChange.changes(of: run, in: session)
        if changes.isEmpty || MuscuCoach.bot(in: bots) == nil {
            VStack(spacing: Spacing.md) {
                Spacer()
                Image(systemName: "checkmark.circle.fill").font(.system(size: 56)).foregroundStyle(Color.good)
                Text("Saved for the Coach").font(.title3.weight(.bold)).foregroundStyle(Color.ink)
                Text(session.name).font(.subheadline).foregroundStyle(Color.text2)
                Spacer()
                MuscuPrimaryButton(title: String(localized: "Close"), symbol: "checkmark", action: onClose)
            }
            .padding(Spacing.gutter)
        } else {
            ScrollView {
                VStack(alignment: .leading, spacing: Spacing.md) {
                    VStack(alignment: .leading, spacing: Spacing.xs) {
                        Kicker(text: String(localized: "Session type · \(session.name)"), symbol: "list.bullet.rectangle")
                        Text("Keep this version for next time?").font(.title2.weight(.bold)).foregroundStyle(Color.ink)
                        Text("Pick what should change. The Coach updates the session type and may adjust it.")
                            .font(.subheadline).foregroundStyle(Color.text2)
                    }
                    VStack(spacing: 0) {
                        ForEach(Array(changes.enumerated()), id: \.element.id) { i, change in
                            if i > 0 { Divider().padding(.leading, CardMetrics.rowInset) }
                            Toggle(isOn: Binding(get: { kept.contains(change.id) }, set: { on in
                                if on { kept.insert(change.id) } else { kept.remove(change.id) }
                            })) {
                                Text(change.label(in: session)).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                            }
                            .tint(Color.good)
                            .padding(.horizontal, CardMetrics.rowInset)
                            .padding(.vertical, CardMetrics.rowVertical)
                        }
                    }
                    .background(CardFill(), in: RoundedRectangle(cornerRadius: Radius.md))
                    Label("The loads are remembered for next time either way.", systemImage: "checkmark")
                        .font(.footnote).foregroundStyle(Color.text2)
                }
                .padding(Spacing.gutter)
            }
            .floatingBar {
                VStack(spacing: Spacing.xs) {
                    MuscuPrimaryButton(title: String(localized: "Send to the Coach"), symbol: "bubble.left.and.text.bubble.right") {
                        sendToCoach(changes.filter { kept.contains($0.id) })
                    }
                    .disabled(kept.isEmpty)
                    .opacity(kept.isEmpty ? 0.5 : 1)
                    Button("Keep the session type as is", action: onClose)
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(Color.ink)
                        .buttonStyle(InkButtonStyle(prominent: false))
                }
                .padding(.horizontal, Spacing.gutter)
                .padding(.vertical, Spacing.xs)
            }
        }
    }

    private func sendToCoach(_ changes: [MuscuTypeChange]) {
        guard !changes.isEmpty else { return }
        let message = MuscuTypeChange.message(for: session, keeping: changes)
        store.close()
        Task { await MuscuCoach.open(message, send: true, bots: bots, api: sessionStore.api, router: router) }
    }
}

/// A load forgotten during the session, given on the recap.
private struct MuscuMissingLoad: View {
    let name: String
    let onSet: (Double) -> Void
    @State private var text = ""
    @FocusState private var focused: Bool

    var body: some View {
        HStack(spacing: Spacing.sm) {
            Text(name).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
            Spacer()
            TextField(text: $text, prompt: Text(verbatim: "kg")) { Text("Load of \(name)") }
                .keyboardType(.decimalPad)
                .focused($focused)
                .multilineTextAlignment(.center)
                .font(.body.monospacedDigit())
                .frame(width: 72, height: 40)
                .background(Color.chip, in: RoundedRectangle(cornerRadius: Radius.xs))
            Button("OK") {
                if let kg = Double(text.replacingOccurrences(of: ",", with: ".").trimmingCharacters(in: .whitespaces)) {
                    focused = false
                    onSet(kg)
                }
            }
            .buttonStyle(.bordered)
        }
    }
}
