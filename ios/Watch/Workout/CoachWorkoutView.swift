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
                            Task { await workout.start(kind) }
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
            Text("Recorded in Health on the watch. The watch sends nothing to your bots.")
                .font(.caption2)
                .foregroundStyle(.secondary)
                .multilineTextAlignment(.center)
                .padding(.top, 2)
        }
    }

    private var live: some View {
        VStack(spacing: 8) {
            TimelineView(.periodic(from: .now, by: 1)) { context in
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
            HStack(spacing: 14) {
                metric(symbol: "heart.fill", tint: .red, value: workout.heartRate.map { "\(Int($0.rounded()))" } ?? "--", unit: String(localized: "bpm"))
                metric(symbol: "flame.fill", tint: .accent, value: "\(Int(workout.activeCalories.rounded()))", unit: String(localized: "kcal"))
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
