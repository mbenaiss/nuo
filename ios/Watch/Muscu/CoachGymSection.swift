import SwiftUI
import WatchKit

/// A gym session followed in the Coach's chat, on the Coach's screen: « Set done » for the iPhone's session, or a rest
/// of the watch's own. Nothing is read or written in Santé, so Apple's Workout app can record the session.
struct CoachGymSection: View {
    @State private var unreachable = false
    @State private var sending = false

    var body: some View {
        if let run = WatchRest.shared.phoneRun {
            VStack(spacing: 4) {
                // The set's own screen, where the crown corrects its reps and loads before « Set done ».
                NavigationLink(value: WatchRoute.gymSet) {
                    HStack(spacing: 6) {
                        VStack(alignment: .leading, spacing: 1) {
                            Text(run.step)
                                .font(.footnote.weight(.semibold))
                                .lineLimit(2)
                            if !run.lift.isEmpty {
                                Text(run.lift)
                                    .font(.caption2)
                                    .foregroundStyle(.secondary)
                                    .lineLimit(2)
                            }
                        }
                        Spacer(minLength: 0)
                        Image(systemName: "chevron.right")
                            .font(.caption2.weight(.bold))
                            .foregroundStyle(.secondary)
                    }
                    .padding(.horizontal, 10)
                    .padding(.vertical, 6)
                    .background(Color.surface2, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                }
                .buttonStyle(.plain)
                Button {
                    setDone()
                } label: {
                    Label("Set done", systemImage: "checkmark")
                        .font(.footnote.weight(.semibold))
                        .frame(maxWidth: .infinity, minHeight: 36)
                        .background(Color.accent.opacity(0.25), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                }
                .buttonStyle(PillPressStyle())
                .disabled(sending)
                if unreachable {
                    Text("iPhone unreachable.")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                }
            }
        } else if !CoachWorkout.shared.isActive {
            VStack(spacing: 4) {
                HStack {
                    Text("Rest").font(.caption2.weight(.semibold))
                    Spacer(minLength: 0)
                }
                HStack(spacing: 4) {
                    ForEach(CoachWorkout.restChoices, id: \.self) { seconds in
                        Button {
                            WKInterfaceDevice.current().play(.click)
                            WatchRest.shared.start(seconds: seconds, title: String(localized: "Rest"), next: String(localized: "Next set"))
                        } label: {
                            Text(Duration.seconds(seconds), format: .time(pattern: .minuteSecond))
                                .font(.footnote.weight(.semibold).monospacedDigit())
                                .lineLimit(1)
                                .minimumScaleFactor(0.7)
                                .frame(maxWidth: .infinity, minHeight: 34)
                                .background(Color.surface2, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                        }
                        .buttonStyle(PillPressStyle())
                    }
                }
            }
        }
    }

    private func setDone() {
        sending = true
        Task {
            let sent = await PhoneLink.sendMuscu(.setDone)
            sending = false
            unreachable = !sent
            WKInterfaceDevice.current().play(sent ? .success : .failure)
        }
    }
}
