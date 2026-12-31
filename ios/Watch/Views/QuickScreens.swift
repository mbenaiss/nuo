import SwiftUI

// Screens of the watch's one button, fed with plain values so they render the same live and in captures.

/// The one action of the home screen: a request said in under a minute, a meeting recorded past it.
struct HomeCapture: View {
    var isRecording: Bool
    /// A capture still under a minute, left for the home screen.
    var isListening = false
    var action: () -> Void

    var body: some View {
        VStack(spacing: 5) {
            if isRecording {
                VoiceButton(size: 76, symbol: "waveform", fill: .bad, ink: .black, action: action)
                    .accessibilityLabel("Back to the recording")
                Text(String(localized: "watch.recording.live", defaultValue: "Recording"))
                    .font(.watchTitle)
            } else {
                VoiceButton(size: 76, action: action)
                    .handGestureShortcut(.primaryAction)
                    .accessibilityLabel(isListening ? String(localized: "Back to the request") : String(localized: "Talk to Nuo"))
                Text(isListening ? String(localized: "Listening") : String(localized: "Talk to Nuo"))
                    .font(.watchTitle)
                Text("Over a minute: meeting recorded")
                    .font(.watchDetail)
                    .foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .frame(maxWidth: .infinity)
        .multilineTextAlignment(.center)
    }
}

/// Bars that follow the voice.
struct LevelMeter: View {
    var level: Float
    var tint: Color = .white
    var bars = 13

    var body: some View {
        HStack(alignment: .center, spacing: 3) {
            ForEach(0..<bars, id: \.self) { index in
                let center = Double(bars - 1) / 2
                let falloff = 1 - abs(Double(index) - center) / (center + 1)
                let wobble = 0.55 + 0.45 * sin(Double(index) * 1.7 + Double(level) * 9)
                Capsule()
                    .fill(tint.opacity(0.35 + 0.65 * falloff))
                    .frame(width: 4, height: max(4, 34 * CGFloat(Double(level) * falloff * wobble)))
            }
        }
        .frame(height: 36)
        .animation(.easeOut(duration: 0.12), value: level)
    }
}

/// While the user speaks a request: level, time, and « Envoyer » on the double tap.
struct ListeningPanel: View {
    var targetName: String
    var level: Float
    var seconds: TimeInterval
    /// The minute is up: the microphone is off, the request waits for « Envoyer ».
    var capped = false
    /// The watch's button: past the minute the capture goes on as a recording instead of stopping.
    var becomesRecording = false
    var onSend: () -> Void
    var onCancel: () -> Void

    var body: some View {
        VStack(spacing: 8) {
            Text("For \(targetName)")
                .font(.watchDetail)
                .foregroundStyle(.secondary)
                .lineLimit(1)
            if capped {
                Text("One minute reached: the mic is off. Send what was said?")
                    .font(.watchDetail)
                    .foregroundStyle(Color.accent)
                    .multilineTextAlignment(.center)
            } else {
                LevelMeter(level: level)
            }
            Text(NoteFormat.clock(seconds))
                .font(.watchTitle.monospacedDigit())
            Button(action: onSend) {
                Label("Send", systemImage: "arrow.up")
            }
            .buttonStyle(WatchButtonStyle(prominent: true))
            .handGestureShortcut(.primaryAction)
            Button("Cancel", role: .cancel, action: onCancel)
                .buttonStyle(WatchButtonStyle())
            if !capped {
                Text("Double pinch to send")
                    .font(.watchDetail)
                    .foregroundStyle(.secondary)
            }
            if becomesRecording {
                Label("Over a minute: meeting recorded", systemImage: "record.circle")
                    .font(.watchDetail)
                    .foregroundStyle(.secondary)
                    .multilineTextAlignment(.center)
            }
        }
    }
}

/// A request kept on the watch until the iPhone answers.
struct QueuedAskPanel: View {
    var reason: String?
    var onDone: () -> Void

    var body: some View {
        VStack(spacing: 8) {
            Image(systemName: "iphone.slash")
                .font(.system(size: 30))
                .foregroundStyle(Color.accent)
            Text("Waiting for iPhone")
                .font(.watchTitle)
            Text(reason ?? String(localized: "Your request is kept on the watch and goes as soon as the iPhone answers. You'll get the reply as a notification."))
                .font(.watchDetail)
                .foregroundStyle(.secondary)
                .multilineTextAlignment(.center)
            Button("OK", action: onDone)
                .buttonStyle(WatchButtonStyle(prominent: true))
                .handGestureShortcut(.primaryAction)
        }
    }
}

/// A request that could not leave yet.
struct PendingAskRow: View {
    var label: String
    var detail: String
    var waiting: Bool

    var body: some View {
        HStack(spacing: 8) {
            Image(systemName: waiting ? "iphone.slash" : "arrow.up.circle")
                .font(.system(size: 16, weight: .semibold))
                .foregroundStyle(waiting ? AnyShapeStyle(Color.accent) : AnyShapeStyle(.secondary))
            VStack(alignment: .leading, spacing: 1) {
                Text(label).font(.watchTitle).lineLimit(2)
                Text(detail).font(.watchDetail).foregroundStyle(.secondary).lineLimit(2)
            }
        }
    }
}

// MARK: - Recorder

enum RecorderScreenState: Equatable {
    case recording
    /// A call or Siri took the microphone.
    case interrupted
}

/// The recording under way: time, level, markers, and « Repère » on the double tap.
struct RecorderScreen: View {
    var state: RecorderScreenState
    var elapsed: TimeInterval
    var level: Float
    var markers: Int
    var markerPulse: Int
    var warning: String? = nil
    var onMark: () -> Void
    var onResume: () -> Void
    var onStop: () -> Void

    @State private var blink = false

    var body: some View {
        // Never scrolls: what doesn't fit on a small watch goes, the gesture's hint first, then the level.
        ViewThatFits(in: .vertical) {
            panel(showsLevel: true, showsHint: true)
            panel(showsLevel: true, showsHint: false)
            panel(showsLevel: false, showsHint: false)
        }
        .overlay {
            MarkerFlash(pulse: markerPulse)
        }
        .onAppear {
            withAnimation(.easeInOut(duration: 0.8).repeatForever()) { blink = true }
        }
    }

    private func panel(showsLevel: Bool, showsHint: Bool) -> some View {
        VStack(spacing: 6) {
            HStack(spacing: 6) {
                Circle()
                    .fill(state == .recording ? Color.bad : Color.accent)
                    .frame(width: 9, height: 9)
                    .opacity(state == .recording && blink ? 0.25 : 1)
                Text(state == .recording ? String(localized: "RECORDING") : String(localized: "PAUSED"))
                    .font(.watchDetail.weight(.semibold))
                    .foregroundStyle(state == .recording ? Color.bad : Color.accent)
            }
            Text(NoteFormat.clock(elapsed))
                .font(.system(size: 40, weight: .semibold).monospacedDigit())
                .lineLimit(1)
                .minimumScaleFactor(0.6)
            if state == .interrupted {
                Text("A call or Siri took the microphone.")
                    .font(.watchDetail)
                    .foregroundStyle(.secondary)
                    .multilineTextAlignment(.center)
            } else if showsLevel {
                LevelMeter(level: level, bars: 15)
            }
            HStack(spacing: 6) {
                if state == .recording {
                    Button(action: onMark) {
                        Label(markers == 0 ? String(localized: "Marker") : String(localized: "Marker · \(markers)"), systemImage: "bookmark.fill")
                            .lineLimit(1)
                    }
                    .buttonStyle(WatchButtonStyle(prominent: true))
                    .handGestureShortcut(.primaryAction)
                } else {
                    Button(action: onResume) {
                        Label("Resume", systemImage: "record.circle")
                            .lineLimit(1)
                    }
                    .buttonStyle(WatchButtonStyle(prominent: true))
                    .handGestureShortcut(.primaryAction)
                }
                Button(action: onStop) {
                    Image(systemName: "stop.fill")
                }
                .buttonStyle(WatchButtonStyle())
                .frame(width: 50)
                .accessibilityLabel("Stop recording")
            }
            if let warning {
                Label(warning, systemImage: "exclamationmark.triangle.fill")
                    .font(.watchDetail)
                    .foregroundStyle(Color.accent)
                    .multilineTextAlignment(.center)
            } else if showsHint {
                // Clear of the screen's rounded corners.
                Text(state == .recording ? String(localized: "Double pinch to mark a moment") : String(localized: "Double pinch to resume"))
                    .font(.watchDetail)
                    .foregroundStyle(.secondary)
                    .lineLimit(1)
                    .minimumScaleFactor(0.75)
                    .padding(.horizontal, 14)
            }
        }
    }
}

/// A brief glow around the screen when a marker is set.
private struct MarkerFlash: View {
    var pulse: Int
    @State private var visible = false

    var body: some View {
        RoundedRectangle(cornerRadius: 28, style: .continuous)
            .strokeBorder(Color.accent, lineWidth: 4)
            .opacity(visible ? 1 : 0)
            .allowsHitTesting(false)
            .onChange(of: pulse) { _, _ in
                visible = true
                withAnimation(.easeOut(duration: 0.6)) { visible = false }
            }
    }
}

enum RecordingTransferState: Equatable {
    /// Pieces still on the watch, the iPhone in reach.
    case sending(left: Int)
    /// The iPhone does not answer: the pieces leave when it comes back.
    case waitingPhone(left: Int)
    case delivered
}

/// The recording just stopped: what it holds and where it is.
struct RecorderFinishedScreen: View {
    var duration: TimeInterval
    var markers: Int
    var transfer: RecordingTransferState
    var interrupted: Bool
    var onDone: () -> Void

    var body: some View {
        VStack(spacing: 8) {
            // On one line, so OK stays whole on a small watch.
            Label {
                Text("Saved")
            } icon: {
                Image(systemName: "checkmark.circle.fill").foregroundStyle(Color.good)
            }
            .font(.system(size: 22, weight: .semibold))
            HStack(spacing: 10) {
                Label(NoteFormat.clock(duration), systemImage: "timer")
                Label("\(markers)", systemImage: "bookmark.fill")
            }
            .font(.watchDetail.monospacedDigit())
            .foregroundStyle(.secondary)
            transferRow
            if interrupted {
                Text("Interrupted by a restart: the last few seconds may be missing.")
                    .font(.watchDetail)
                    .foregroundStyle(.secondary)
                    .multilineTextAlignment(.center)
            }
            Button("OK", action: onDone)
                .buttonStyle(WatchButtonStyle(prominent: true))
                .handGestureShortcut(.primaryAction)
        }
    }

    @ViewBuilder private var transferRow: some View {
        switch transfer {
        case let .sending(left):
            Label(left == 0 ? String(localized: "Sending to iPhone…") : String(localized: "Sending to iPhone · \(left) chunks"), systemImage: "arrow.up.circle")
                .font(.watchDetail)
                .foregroundStyle(.secondary)
                .multilineTextAlignment(.center)
        case let .waitingPhone(left):
            Label(String(localized: "Waiting for iPhone · \(left) chunks kept"), systemImage: "iphone.slash")
                .font(.watchDetail)
                .foregroundStyle(Color.accent)
                .multilineTextAlignment(.center)
        case .delivered:
            Label("On iPhone: summary being prepared", systemImage: "iphone")
                .font(.watchDetail)
                .foregroundStyle(.secondary)
                .multilineTextAlignment(.center)
        }
    }
}

// MARK: - Conversation additions

/// The agent waits for a yes before acting: one tap each way.
struct ConfirmationCard: View {
    var title: String
    /// Nil when the agent offers no « allow once »: the yes is given on the iPhone.
    var confirmLabel: String?
    /// Nil too when the request came on the watch's own connection: the iPhone shows it and takes the answer.
    var cancelLabel: String?
    var busy: Bool
    var onConfirm: () -> Void
    var onCancel: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Label("CONFIRMATION", systemImage: "hand.raised.fill")
                .font(.watchDetail.weight(.semibold))
                .foregroundStyle(Color.accent)
            Text(title)
                .font(.watchTitle)
                .fixedSize(horizontal: false, vertical: true)
            if let confirmLabel {
                Button(action: onConfirm) {
                    Text(confirmLabel)
                }
                .buttonStyle(WatchButtonStyle(prominent: true))
                .disabled(busy)
            } else {
                Label("Confirm on iPhone", systemImage: "iphone")
                    .font(.watchDetail)
                    .foregroundStyle(.secondary)
            }
            if let cancelLabel {
                Button(role: .cancel, action: onCancel) {
                    Text(cancelLabel)
                }
                .buttonStyle(WatchButtonStyle())
                .disabled(busy)
            }
        }
        .watchCard()
    }
}

struct LatencyRow: View {
    var seconds: TimeInterval

    var body: some View {
        Label(AskLatency.label(seconds), systemImage: "bolt.fill")
            .font(.watchDetail)
            .foregroundStyle(.secondary)
    }
}

/// The disc of a microphone: the screen's one orange button, or a grey one beside it.
struct RoundLabel: View {
    let symbol: String
    let size: CGFloat
    var fill: Color = .accent
    var ink: Color = .black
    @Environment(\.inWatchBar) private var inBar

    var body: some View {
        Image(systemName: symbol)
            .font(.system(size: size * 0.4, weight: .semibold))
            .foregroundStyle(ink)
            .frame(width: size, height: size)
            .watchSurface(fill, glass: inBar, in: Circle())
            .contentShape(Circle())
    }
}

/// The big microphone of « Parler à Nuo »: Nuo records and transcribes, not the watch's dictation.
struct VoiceButton: View {
    var size: CGFloat = 86
    var symbol = "mic.fill"
    var fill: Color = .accent
    var ink: Color = .black
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            RoundLabel(symbol: symbol, size: size, fill: fill, ink: ink)
        }
        .buttonStyle(PillPressStyle())
    }
}
