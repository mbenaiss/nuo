import SwiftUI
import WatchKit

/// The set under way in the iPhone's gym session, full screen: where it stands, each exercise with its reps and load
/// as tiles the Digital Crown adjusts, what comes after, and « Set done », which logs the tiles as they stand.
struct PhoneSetView: View {
    @State private var edits: [String: Edit] = [:]
    @State private var sending = false
    @State private var unreachable = false
    @FocusState private var focus: Field?

    struct Edit: Equatable {
        var reps: Double
        var kg: Double
        /// A load the iPhone had, or one the crown set: without either the tile stays empty and none is logged.
        var hasKg: Bool
    }

    enum Field: Hashable {
        case reps(String)
        case kg(String)
    }

    var body: some View {
        ScrollViewReader { proxy in
            ScrollView {
                if let run = WatchRest.shared.phoneRun {
                    content(run)
                        .onChange(of: run, initial: true) { _, run in
                            edits = Dictionary(run.lifts.map { ($0.key, Edit(reps: Double($0.reps), kg: $0.kg ?? 0, hasKg: $0.kg != nil)) },
                                               uniquingKeysWith: { first, _ in first })
                            focus = nil
                        }
                        .task {
                            // `-watchScreen gymSet` screenshots: a tile holding the crown, the end of the screen.
                            guard WatchDemoDirector.argument("-watchScreen") != nil else { return }
                            try? await Task.sleep(for: .milliseconds(600))
                            if let key = run.lifts.last?.key, let kg = WatchDemoDirector.argument("-watchKg").flatMap(Double.init) {
                                focus = .kg(key)
                                edits[key]?.kg = kg
                            }
                            if WatchDemoDirector.scrollsToEnd { proxy.scrollTo("end", anchor: .bottom) }
                        }
                } else {
                    VStack(spacing: 6) {
                        Image(systemName: "checkmark.circle.fill")
                            .font(.title2)
                            .foregroundStyle(Color.good)
                        Text("Every set is done. Finish the session on the iPhone.")
                            .font(.footnote)
                            .multilineTextAlignment(.center)
                            .foregroundStyle(.secondary)
                    }
                    .padding(.top, 20)
                }
            }
        }
        .navigationTitle("Gym")
    }

    private func content(_ run: MuscuRestLink.Run) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 6) {
                if run.sets > 0 {
                    Label {
                        Text(verbatim: "\(run.set)/\(run.sets)")
                    } icon: {
                        Image(systemName: "figure.strengthtraining.traditional")
                    }
                    .font(.footnote.weight(.bold).monospacedDigit())
                    .foregroundStyle(Color.accent)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 3)
                    .background(Color.accent.opacity(0.22), in: Capsule())
                }
                Spacer(minLength: 0)
            }
            if let started = run.startedAt {
                Text(timerInterval: started...Date.distantFuture, countsDown: false)
                    .font(.system(size: 26, weight: .semibold, design: .rounded).monospacedDigit())
                    .foregroundStyle(Color.accent2)
            }
            if run.lifts.isEmpty {
                // An iPhone that sends only its two lines.
                Text(run.step).font(.headline).lineLimit(2)
                if !run.lift.isEmpty { Text(run.lift).font(.footnote).foregroundStyle(.secondary) }
            } else {
                ForEach(run.lifts, id: \.key) { lift in
                    exercise(lift, alone: run.lifts.count == 1)
                }
            }
            if !run.after.isEmpty {
                Text("Next up: \(run.after)")
                    .font(.caption2)
                    .foregroundStyle(.secondary)
                    .lineLimit(1)
            }
            Button(action: { setDone(run) }) {
                Label("Set done", systemImage: "checkmark")
                    .font(.footnote.weight(.semibold))
                    .frame(maxWidth: .infinity, minHeight: 38)
                    .background(Color.accent.opacity(0.3), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            }
            .buttonStyle(PillPressStyle())
            .disabled(sending)
            .padding(.top, 2)
            if unreachable {
                Text("iPhone unreachable.")
                    .font(.caption2)
                    .foregroundStyle(.secondary)
            }
            Color.clear.frame(height: 1).id("end")
        }
        .padding(.horizontal, 4)
    }

    private func exercise(_ lift: MuscuRestLink.Lift, alone: Bool) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            VStack(alignment: .leading, spacing: 0) {
                Text(lift.name)
                    .font(alone ? .system(size: 22, weight: .bold) : .headline)
                    .lineLimit(alone ? 2 : 1)
                    .minimumScaleFactor(0.7)
                if let equipment = lift.equipment {
                    Text(equipment).font(.caption2).foregroundStyle(.secondary)
                }
            }
            HStack(spacing: 6) {
                tile(String(localized: "Reps"), value: reps(lift.key), unit: nil, field: .reps(lift.key),
                     crown: binding(lift.key, \.reps), range: 1...100, step: 1)
                tile(String(localized: "Load"), value: load(lift.key), unit: "kg", field: .kg(lift.key),
                     crown: kgBinding(lift.key), range: 0...500, step: 0.5)
            }
        }
    }

    /// Tapped, the tile takes the crown, which changes its value until another tile or nothing has it.
    private func tile(_ label: String, value: String, unit: String?, field: Field, crown: Binding<Double>,
                      range: ClosedRange<Double>, step: Double) -> some View {
        let focused = focus == field
        return VStack(alignment: .leading, spacing: 0) {
            Text(label.uppercased())
                .font(.system(size: 10, weight: .bold))
                .foregroundStyle(focused ? Color.black.opacity(0.7) : Color.accent)
            HStack(alignment: .firstTextBaseline, spacing: 2) {
                Text(value)
                    .font(.system(size: 26, weight: .semibold, design: .rounded).monospacedDigit())
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
                if let unit {
                    Text(unit).font(.caption2.weight(.semibold))
                }
            }
            .foregroundStyle(focused ? Color.black : Color.white)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, 8)
        .padding(.vertical, 5)
        .background(focused ? Color.accent : Color.accent.opacity(0.18), in: RoundedRectangle(cornerRadius: 12, style: .continuous))
        .focusable()
        .focused($focus, equals: field)
        .digitalCrownRotation(crown, from: range.lowerBound, through: range.upperBound, by: step, sensitivity: .medium,
                              isContinuous: false, isHapticFeedbackEnabled: true)
        .onTapGesture { focus = focused ? nil : field }
        .accessibilityElement(children: .combine)
        .accessibilityAdjustableAction { direction in
            let delta = direction == .increment ? step : -step
            crown.wrappedValue = min(range.upperBound, max(range.lowerBound, crown.wrappedValue + delta))
        }
    }

    private func reps(_ key: String) -> String { edits[key].map { "\(Int($0.reps.rounded()))" } ?? "--" }

    private func load(_ key: String) -> String {
        guard let edit = edits[key], edit.hasKg else { return "--" }
        return edit.kg.formatted(.number.precision(.fractionLength(0...2)))
    }

    private func binding(_ key: String, _ path: WritableKeyPath<Edit, Double>) -> Binding<Double> {
        Binding(get: { edits[key]?[keyPath: path] ?? 0 }, set: { edits[key]?[keyPath: path] = $0 })
    }

    private func kgBinding(_ key: String) -> Binding<Double> {
        Binding(get: { edits[key]?.kg ?? 0 }, set: { value in
            guard edits[key]?.kg != value else { return }
            edits[key]?.kg = value
            edits[key]?.hasKg = true
        })
    }

    private func setDone(_ run: MuscuRestLink.Run) {
        let done = run.lifts.compactMap { lift in
            edits[lift.key].map { MuscuRestLink.Done(key: lift.key, reps: Int($0.reps.rounded()), kg: $0.hasKg ? $0.kg : nil) }
        }
        sending = true
        focus = nil
        Task {
            let sent = await PhoneLink.sendMuscu(.setDone, done: done)
            sending = false
            unreachable = !sent
            WKInterfaceDevice.current().play(sent ? .success : .failure)
        }
    }
}
