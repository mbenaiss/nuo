import SwiftUI
import WatchKit

/// The Coach's workout: pick a kind, then time, heart rate and calories, with the Coach one tap away.
struct CoachWorkoutView: View {
    let coach: Bot?
    @Binding var path: [WatchRoute]
    private var workout: CoachWorkout { CoachWorkout.shared }

    var body: some View {
        ScrollView {
            VStack(spacing: 10) {
                if workout.isActive {
                    live
                } else {
                    picker
                }
                if let failure = workout.failure {
                    Label(failure, systemImage: "exclamationmark.triangle.fill")
                        .font(.caption2)
                        .foregroundStyle(Color.accent)
                }
            }
            .padding(.horizontal, 4)
        }
        // Started from low in the list: the live screen opens at its top, on the countdown.
        .id(workout.isActive)
        .navigationTitle {
            Label("Workout", systemImage: "heart.fill").foregroundStyle(Color.accent)
        }
    }

    private var picker: some View {
        VStack(spacing: 6) {
            Text("Start a workout")
                .font(.footnote.weight(.semibold))
                .frame(maxWidth: .infinity, alignment: .leading)
            ForEach(Array(stride(from: 0, to: CoachWorkout.Kind.allCases.count, by: 2)), id: \.self) { start in
                HStack(spacing: 6) {
                    ForEach(CoachWorkout.Kind.allCases[start..<min(start + 2, CoachWorkout.Kind.allCases.count)]) { kind in
                        Button {
                            WKInterfaceDevice.current().play(.start)
                            // HIIT turns on the minute: the countdown and the tap at each one.
                            Task { await workout.start(kind, plan: kind == .hiit ? .minuteClock : nil) }
                        } label: {
                            Label(kind.title, systemImage: kind.symbol)
                                .font(.footnote.weight(.semibold))
                                .lineLimit(1)
                                .minimumScaleFactor(0.75)
                                .frame(maxWidth: .infinity, minHeight: 36)
                                .padding(.horizontal, 6)
                                .background(Color.surface2, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                        }
                        .buttonStyle(PillPressStyle())
                        .disabled(workout.phase == .starting)
                    }
                    if start + 1 == CoachWorkout.Kind.allCases.count { Color.clear.frame(maxWidth: .infinity, maxHeight: 1) }
                }
            }
            let wods = WatchWods.plans
            if !wods.isEmpty {
                Text("Coach's WODs")
                    .font(.footnote.weight(.semibold))
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.top, 4)
                ForEach(wods) { wod in
                    Button {
                        WKInterfaceDevice.current().play(.start)
                        Task { await workout.start(.hiit, plan: wod) }
                    } label: {
                        HStack(spacing: 8) {
                            Image(systemName: Self.symbol(of: wod)).foregroundStyle(Color.accent)
                            VStack(alignment: .leading, spacing: 0) {
                                Text(wod.name).font(.footnote.weight(.semibold)).lineLimit(1)
                                Text(Self.summary(of: wod)).font(.caption2).foregroundStyle(.secondary).lineLimit(1)
                            }
                            Spacer(minLength: 0)
                        }
                        .padding(.horizontal, 10)
                        .frame(maxWidth: .infinity, minHeight: 40)
                        .background(Color.surface2, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                    }
                    .buttonStyle(PillPressStyle())
                    .disabled(workout.phase == .starting)
                }
            }
            Text("Recorded in Health on the watch. The watch sends nothing to your bots.")
                .font(.caption2)
                .foregroundStyle(.secondary)
                .multilineTextAlignment(.center)
                .padding(.top, 2)
        }
    }

    private var live: some View {
        VStack(spacing: 8) {
            TimelineView(.periodic(from: .now, by: 0.5)) { context in
                if let plan = workout.plan, let position = workout.position(at: context.date) {
                    interval(plan, position, at: context.date)
                } else {
                    VStack(spacing: 2) {
                        if let kind = workout.kind {
                            Label(kind.title, systemImage: kind.symbol)
                                .font(.caption2.weight(.semibold))
                                .foregroundStyle(.secondary)
                        }
                        Text(Duration.seconds(workout.elapsed(at: context.date)), format: .time(pattern: .hourMinuteSecond))
                            .font(.system(size: 34, weight: .semibold, design: .rounded).monospacedDigit())
                            .foregroundStyle(workout.phase == .paused ? Color.secondary : Color.accent2)
                    }
                }
            }
            HStack(spacing: 14) {
                metric(symbol: "heart.fill", tint: .red, value: workout.heartRate.map { "\(Int($0.rounded()))" } ?? "--", unit: String(localized: "bpm"))
                metric(symbol: "flame.fill", tint: .accent, value: "\(Int(workout.activeCalories.rounded()))", unit: String(localized: "kcal"))
            }
            // The iPhone's gym session drives the sets and rests: its set and « Set done », not the watch's own rests.
            if WatchRest.shared.phoneRun != nil {
                CoachGymSection()
            } else if workout.kind == .strength {
                rests
            }
            HStack(spacing: 6) {
                Button {
                    workout.phase == .paused ? workout.resume() : workout.pause()
                } label: {
                    Label(workout.phase == .paused ? "Resume" : "Pause", systemImage: workout.phase == .paused ? "play.fill" : "pause.fill")
                        .font(.footnote.weight(.semibold))
                        .frame(maxWidth: .infinity, minHeight: 36)
                        .background(Color.surface2, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                }
                .buttonStyle(PillPressStyle())
                Button {
                    WKInterfaceDevice.current().play(.stop)
                    Task { await workout.end() }
                } label: {
                    Label("End", systemImage: "stop.fill")
                        .font(.footnote.weight(.semibold))
                        .foregroundStyle(.white)
                        .frame(maxWidth: .infinity, minHeight: 36)
                        .background(Color.red.opacity(0.8), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                }
                .buttonStyle(PillPressStyle())
                .disabled(workout.phase == .ending)
            }
            if let coach {
                Button {
                    path.append(.conversation(botId: coach.id, conversationId: nil, prompt: nil))
                } label: {
                    Label("Ask \(coach.displayName)", systemImage: "mic.fill")
                        .font(.footnote.weight(.semibold))
                        .frame(maxWidth: .infinity, minHeight: 36)
                        .background(Color.accent.opacity(0.2), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                }
                .buttonStyle(PillPressStyle())
            }
        }
    }

    /// The step under way: what to do, the seconds left in it, and what comes next.
    private func interval(_ plan: IntervalPlan, _ position: IntervalPlan.Position, at date: Date) -> some View {
        let paused = workout.phase == .paused
        return VStack(spacing: 1) {
            Text(Self.counter(plan, position))
                .font(.caption2.weight(.semibold))
                .foregroundStyle(.secondary)
            // The plain minute clock has nothing to name: the minute and its countdown say it all.
            if let title = position.isOver ? String(localized: "WOD done")
                : position.step.work ? position.step.name ?? (plan.repeats ? nil : plan.name) : String(localized: "Rest") {
                Text(title)
                    .font(.headline)
                    .foregroundStyle(position.step.work && !position.isOver ? Color.accent : Color.secondary)
                    .lineLimit(2)
                    .multilineTextAlignment(.center)
            }
            if let detail = position.step.detail, !position.isOver {
                Text(detail).font(.caption2).foregroundStyle(.secondary).lineLimit(2).multilineTextAlignment(.center)
            }
            Group {
                if let remaining = position.remaining, !position.isOver {
                    Text(Duration.seconds(remaining.rounded(.up)), format: .time(pattern: .minuteSecond))
                } else {
                    Text(Duration.seconds(workout.elapsed(at: date)), format: .time(pattern: .minuteSecond))
                }
            }
            .font(.system(size: 40, weight: .bold, design: .rounded).monospacedDigit())
            .foregroundStyle(paused ? Color.secondary : (position.remaining ?? 99) <= 3.5 && !position.isOver ? Color.red : Color.accent2)
            if let next = position.next, !position.isOver, next.name != nil || !next.work {
                Text(next.work ? String(localized: "Then \(next.name ?? plan.name)") : String(localized: "Then rest"))
                    .font(.caption2)
                    .foregroundStyle(.secondary)
                    .lineLimit(1)
            }
            if position.remaining != nil, !position.isOver {
                Text(Duration.seconds(workout.elapsed(at: date)), format: .time(pattern: .hourMinuteSecond))
                    .font(.caption2.monospacedDigit())
                    .foregroundStyle(.tertiary)
            }
        }
    }

    /// One tap starts the rest; its length stays for the next set.
    private var rests: some View {
        VStack(spacing: 4) {
            HStack {
                Text("Rest").font(.caption2.weight(.semibold))
                Spacer(minLength: 0)
                Text("Set \(workout.sets + 1)").font(.caption2).foregroundStyle(.secondary)
            }
            HStack(spacing: 4) {
                ForEach(CoachWorkout.restChoices, id: \.self) { seconds in
                    Button {
                        WKInterfaceDevice.current().play(.click)
                        workout.rest(seconds)
                    } label: {
                        Text(Duration.seconds(seconds), format: .time(pattern: .minuteSecond))
                            .font(.footnote.weight(.semibold).monospacedDigit())
                            .lineLimit(1)
                            .minimumScaleFactor(0.7)
                            .frame(maxWidth: .infinity, minHeight: 34)
                            .background(seconds == workout.restSeconds ? Color.accent.opacity(0.3) : Color.surface2,
                                        in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                    }
                    .buttonStyle(PillPressStyle())
                    .accessibilityLabel(String(localized: "Rest \(seconds) seconds"))
                }
            }
        }
    }

    private static func counter(_ plan: IntervalPlan, _ position: IntervalPlan.Position) -> String {
        let minutes = plan.steps.allSatisfy { $0.work && $0.seconds == 60 }
        return switch (minutes, position.rounds) {
        case (true, let rounds?): String(localized: "Minute \(position.round)/\(rounds)")
        case (true, nil): String(localized: "Minute \(position.round)")
        case (_, let rounds?) where rounds > 1: String(localized: "Round \(position.round)/\(rounds)")
        default: plan.name
        }
    }

    private static func symbol(of wod: IntervalPlan) -> String {
        switch wod.format {
        case "emom": "timer"
        case "tabata": "bolt.heart.fill"
        case "amrap": "arrow.trianglehead.2.clockwise"
        default: "flag.checkered"
        }
    }

    /// "EMOM · 10 min".
    private static func summary(of wod: IntervalPlan) -> String {
        let total = wod.steps.allSatisfy { $0.seconds != nil } ? wod.steps.reduce(0) { $0 + ($1.seconds ?? 0) } : nil
        let format = wod.format == "fortime" ? String(localized: "For Time") : wod.format.uppercased()
        guard let total else { return format }
        return format + " · " + String(localized: "\(Int((Double(total) / 60).rounded(.up))) min")
    }

    private func metric(symbol: String, tint: Color, value: String, unit: String) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 3) {
            Image(systemName: symbol).font(.system(size: 12, weight: .bold)).foregroundStyle(tint)
            Text(value).font(.system(size: 22, weight: .semibold, design: .rounded).monospacedDigit())
            Text(unit).font(.caption2).foregroundStyle(.secondary)
        }
    }
}

/// While a workout runs: back to it from anywhere in one tap.
struct WorkoutBanner: View {
    let onOpen: () -> Void
    private var workout: CoachWorkout { CoachWorkout.shared }

    var body: some View {
        Button(action: onOpen) {
            TimelineView(.periodic(from: .now, by: 1)) { context in
                HStack(spacing: 6) {
                    Image(systemName: "heart.fill").foregroundStyle(.red)
                    Text(Duration.seconds(workout.elapsed(at: context.date)), format: .time(pattern: .minuteSecond))
                        .monospacedDigit()
                    if let rate = workout.heartRate {
                        Text("\(Int(rate.rounded())) bpm").foregroundStyle(.secondary)
                    }
                    Spacer(minLength: 0)
                    Image(systemName: "chevron.right").font(.caption2).foregroundStyle(.secondary)
                }
                .font(.footnote.weight(.semibold))
                .padding(.horizontal, 10)
                .frame(minHeight: 36)
                .background(Color.red.opacity(0.18), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            }
        }
        .buttonStyle(PillPressStyle())
    }
}
