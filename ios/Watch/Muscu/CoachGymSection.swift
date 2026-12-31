import SwiftUI
import WatchKit

/// A gym session followed in the Coach's chat, on the Coach's screen: « Set done » for the iPhone's session, or a rest
/// of the watch's own. Nothing is read or written in Santé, so Apple's Workout app can record the session.
struct CoachGymSection: View {
    /// During a workout « Set done » is the screen's main action; on the Coach's screen the microphone is.
    var leads = false
    @State private var unreachable = false
    @State private var sending = false

    var body: some View {
        if let run = WatchRest.shared.phoneRun {
            VStack(spacing: 6) {
                // The set's own screen, where the crown corrects its reps and loads before « Set done ».
                NavigationLink(value: WatchRoute.gymSet) {
                    HStack(spacing: 6) {
                        VStack(alignment: .leading, spacing: 1) {
                            Text(run.step)
                                .font(.watchTitle)
                                .lineLimit(2)
                            if !run.lift.isEmpty {
                                Text(run.lift)
                                    .font(.watchDetail)
                                    .foregroundStyle(.secondary)
                                    .lineLimit(2)
                            }
                        }
                        Spacer(minLength: 0)
                        Image(systemName: "chevron.right")
                            .font(.watchDetail.weight(.semibold))
                            .foregroundStyle(.secondary)
                    }
                    .padding(.vertical, 6)
                    .watchRow()
                }
                .buttonStyle(PillPressStyle())
                Button {
                    setDone()
                } label: {
                    Label("Set done", systemImage: "checkmark")
                }
                .buttonStyle(WatchButtonStyle(prominent: leads))
                .disabled(sending)
                if unreachable {
                    Text("iPhone unreachable.")
                        .font(.watchDetail)
                        .foregroundStyle(Color.accent)
                }
            }
        } else if !CoachWorkout.shared.isActive {
            VStack(alignment: .leading, spacing: 4) {
                Text("Rest").font(.watchDetail.weight(.semibold)).foregroundStyle(.secondary).padding(.leading, 4)
                RestChoices { seconds in
                    WatchRest.shared.start(seconds: seconds, title: String(localized: "Rest"), next: String(localized: "Next set"))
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

/// The lengths of a rest side by side; one tap starts it.
struct RestChoices: View {
    /// The length last taken, in white like any selected choice.
    var selected: Int?
    let onStart: (Int) -> Void

    var body: some View {
        HStack(spacing: 4) {
            ForEach(CoachWorkout.restChoices, id: \.self) { seconds in
                Button {
                    WKInterfaceDevice.current().play(.click)
                    onStart(seconds)
                } label: {
                    Text(Duration.seconds(seconds), format: .time(pattern: .minuteSecond))
                        .font(.watchTitle.monospacedDigit())
                        .foregroundStyle(seconds == selected ? Color.black : .white)
                        .lineLimit(1)
                        .minimumScaleFactor(0.7)
                        .padding(.horizontal, 4)
                        .frame(maxWidth: .infinity, minHeight: 44)
                        .background(seconds == selected ? Color.white : .surface2, in: Capsule())
                }
                .buttonStyle(PillPressStyle())
                .accessibilityLabel(String(localized: "Rest \(seconds) seconds"))
            }
        }
    }
}
