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
                        .font(.watchDetail)
                        .foregroundStyle(Color.accent)
                }
            }
            .padding(.horizontal, 4)
        }
        // Started from low in the list: the live screen opens at its top, on the countdown.
        .id(workout.isActive)
        .navigationTitle("Workout")
    }

    private var picker: some View {
        VStack(spacing: 6) {
            header("Start a workout")
            ForEach(CoachWorkout.Kind.allCases) { kind in
                // HIIT turns on the minute: the countdown and the tap at each one.
                choice(kind.title, symbol: kind.symbol) { await workout.start(kind, plan: kind == .hiit ? .minuteClock : nil) }
            }
            let wods = WatchWods.plans
            if !wods.isEmpty {
                header("Coach's WODs").padding(.top, 4)
                ForEach(wods) { wod in
                    choice(wod.name, detail: Self.summary(of: wod), symbol: Self.symbol(of: wod)) { await workout.start(.hiit, plan: wod) }
                }
            }
            Text("Recorded in Health on the watch. The watch sends nothing to your bots.")
                .font(.watchDetail)
                .foregroundStyle(.secondary)
                .multilineTextAlignment(.center)
                .padding(.top, 2)
        }
    }

    private func header(_ title: LocalizedStringKey) -> some View {
        Text(title)
            .font(.watchDetail.weight(.semibold))
            .foregroundStyle(.secondary)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.leading, 4)
    }

    private func choice(_ title: String, detail: String? = nil, symbol: String, start: @escaping @MainActor () async -> Void) -> some View {
        Button {
            WKInterfaceDevice.current().play(.start)
            Task { await start() }
        } label: {
            HStack(spacing: 8) {
                Image(systemName: symbol).font(.watchTitle).foregroundStyle(.secondary).frame(width: 26)
                VStack(alignment: .leading, spacing: 0) {
                    Text(title).font(.watchTitle).lineLimit(1).minimumScaleFactor(0.75)
                    if let detail { Text(detail).font(.watchDetail).foregroundStyle(.secondary).lineLimit(1) }
                }
            }
            .padding(.vertical, 4)
            .watchRow()
        }
        .buttonStyle(PillPressStyle())
        .disabled(workout.phase == .starting)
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
                                .font(.watchDetail.weight(.semibold))
                                .foregroundStyle(.secondary)
                        }
                        Text(Duration.seconds(workout.elapsed(at: context.date)), format: .time(pattern: .hourMinuteSecond))
                            .font(.system(size: 42, weight: .semibold).monospacedDigit())
                            .lineLimit(1)
                            .minimumScaleFactor(0.6)
                            .foregroundStyle(workout.phase == .paused ? Color.secondary : .white)
                    }
                }
            }
            HStack(spacing: 10) {
                metric(symbol: "heart.fill", tint: .bad, value: workout.heartRate.map { "\(Int($0.rounded()))" } ?? "--", unit: String(localized: "bpm"))
                metric(symbol: "flame.fill", tint: .secondary, value: "\(Int(workout.activeCalories.rounded()))", unit: String(localized: "kcal"))
            }
            // The iPhone's gym session drives the sets and rests: its set and « Set done », not the watch's own rests.
            if WatchRest.shared.phoneRun != nil {
                CoachGymSection(leads: true)
            } else if workout.kind == .strength {
                rests
            }
            HStack(spacing: 6) {
                Button {
                    workout.phase == .paused ? workout.resume() : workout.pause()
                } label: {
                    Label(workout.phase == .paused ? "Resume" : "Pause", systemImage: workout.phase == .paused ? "play.fill" : "pause.fill")
                }
                .buttonStyle(WatchButtonStyle())
                Button(role: .destructive) {
                    WKInterfaceDevice.current().play(.stop)
                    Task { await workout.end() }
                } label: {
                    Label("End", systemImage: "stop.fill")
                }
                .buttonStyle(WatchButtonStyle())
                .disabled(workout.phase == .ending)
            }
            if let coach {
                Button {
                    path.append(.conversation(botId: coach.id, conversationId: nil, prompt: nil))
                } label: {
                    Label("Ask \(coach.displayName)", systemImage: "mic.fill")
                }
                .buttonStyle(WatchButtonStyle())
            }
        }
    }

    /// The step under way: what to do, the seconds left in it, and what comes next.
    private func interval(_ plan: IntervalPlan, _ position: IntervalPlan.Position, at date: Date) -> some View {
        let paused = workout.phase == .paused
        return VStack(spacing: 1) {
            Text(Self.counter(plan, position))
                .font(.watchDetail.weight(.semibold))
                .foregroundStyle(.secondary)
            // The plain minute clock has nothing to name: the minute and its countdown say it all.
            if let title = position.isOver ? String(localized: "WOD done")
                : position.step.work ? position.step.name ?? (plan.repeats ? nil : plan.name) : String(localized: "Rest") {
                Text(title)
                    .font(.watchTitle)
                    .foregroundStyle(position.step.work && !position.isOver ? Color.white : .secondary)
                    .lineLimit(2)
                    .multilineTextAlignment(.center)
            }
            if let detail = position.step.detail, !position.isOver {
                Text(detail).font(.watchDetail).foregroundStyle(.secondary).lineLimit(2).multilineTextAlignment(.center)
            }
            Group {
                if let remaining = position.remaining, !position.isOver {
                    Text(Duration.seconds(remaining.rounded(.up)), format: .time(pattern: .minuteSecond))
                } else {
                    Text(Duration.seconds(workout.elapsed(at: date)), format: .time(pattern: .minuteSecond))
                }
            }
            .font(.system(size: 48, weight: .semibold).monospacedDigit())
            .lineLimit(1)
            .minimumScaleFactor(0.6)
            .foregroundStyle(paused ? Color.secondary : (position.remaining ?? 99) <= 3.5 && !position.isOver ? Color.accent : .white)
            if let next = position.next, !position.isOver, next.name != nil || !next.work {
                Text(next.work ? String(localized: "Then \(next.name ?? plan.name)") : String(localized: "Then rest"))
                    .font(.watchDetail)
                    .foregroundStyle(.secondary)
                    .lineLimit(1)
            }
            if position.remaining != nil, !position.isOver {
                Text(Duration.seconds(workout.elapsed(at: date)), format: .time(pattern: .hourMinuteSecond))
                    .font(.watchDetail.monospacedDigit())
                    .foregroundStyle(.secondary)
            }
        }
    }

    /// One tap starts the rest; its length stays for the next set.
    private var rests: some View {
        VStack(spacing: 4) {
            HStack {
                Text("Rest").font(.watchDetail.weight(.semibold))
                Spacer(minLength: 0)
                Text("Set \(workout.sets + 1)").font(.watchDetail)
            }
            .foregroundStyle(.secondary)
            .padding(.horizontal, 4)
            RestChoices(selected: workout.restSeconds) { workout.rest($0) }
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
            Text(value).font(.system(size: 26, weight: .semibold).monospacedDigit())
            Text(unit).font(.watchDetail).foregroundStyle(.secondary)
        }
        .lineLimit(1)
        .minimumScaleFactor(0.6)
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
                    Image(systemName: "heart.fill").foregroundStyle(Color.bad)
                    Text(Duration.seconds(workout.elapsed(at: context.date)), format: .time(pattern: .minuteSecond))
                        .monospacedDigit()
                    if let rate = workout.heartRate {
                        Text("\(Int(rate.rounded())) bpm").foregroundStyle(.secondary)
                    }
                    Spacer(minLength: 0)
                    Image(systemName: "chevron.right").font(.watchDetail).foregroundStyle(.secondary)
                }
                .font(.watchTitle)
                .lineLimit(1)
                .minimumScaleFactor(0.75)
                .watchRow()
            }
        }
        .buttonStyle(PillPressStyle())
    }
}
