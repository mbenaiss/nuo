import SwiftUI
import UserNotifications
import WatchKit

/// The rest of the iPhone's Muscu screen, counted down on the wrist with a tap when it ends, and the set under way
/// there for « Set done » on the Coach's screen.
@MainActor
@Observable
final class WatchRest {
    static let shared = WatchRest()

    private(set) var rest: MuscuRestLink.Rest?
    /// Started on the watch, between two sets of its own workout: the iPhone's Muscu screen didn't start it, so its
    /// "no rest" (sent at each launch) doesn't end it.
    private(set) var isLocal = false
    /// The set to do in the iPhone's session; nil with no session or every set done. Kept across launches: the iPhone
    /// sends it only when it changes, and watchOS may close Nuo while Apple's Workout app is in front.
    private(set) var phoneRun: MuscuRestLink.Run? = WatchRest.savedRun() {
        didSet {
            guard phoneRun != oldValue else { return }
            let defaults = UserDefaults.standard
            let key = AppIdentity.local(.watchMuscuRun)
            if let phoneRun, let data = try? JSONEncoder().encode(phoneRun) { defaults.set(data, forKey: key) } else { defaults.removeObject(forKey: key) }
        }
    }
    /// Messages come live or queued, possibly out of order: an older one never undoes a newer one.
    @ObservationIgnored private var lastSentAt = Date.distantPast
    @ObservationIgnored private var alarm: Task<Void, Never>?

    /// True when the payload was the Muscu screen's.
    @discardableResult
    func receive(_ payload: [String: Any]) -> Bool {
        guard let message = MuscuRestLink.decode(payload) else { return false }
        guard message.sentAt > lastSentAt else { return true }
        lastSentAt = message.sentAt
        phoneRun = MuscuRestLink.run(in: payload)
        switch message {
        case let .start(rest, _) where rest.until > .now:
            isLocal = false
            show(rest)
        default:
            if !isLocal { dismiss() }
        }
        // No rest and no set left: the iPhone's session is over, and so is the workout it started here.
        if phoneRun == nil, case let .stop(sentAt) = message {
            Task { await CoachWorkout.shared.phoneSessionEnded(sentAt: sentAt) }
        }
        return true
    }

    /// A rest the watch starts itself, between two sets of a workout recorded on the wrist or of a session followed in
    /// the chat.
    func start(seconds: Int, title: String, next: String) {
        lastSentAt = .now
        isLocal = true
        show(MuscuRestLink.Rest(until: .now.addingTimeInterval(TimeInterval(seconds)), total: seconds, title: title, next: next))
    }

    /// « +30 s » and « Skip »: the iPhone's rest is changed there and comes back; the watch's own, here.
    func perform(_ action: MuscuRestLink.Action) {
        guard isLocal else {
            Task {
                if await !PhoneLink.sendMuscu(action) { WKInterfaceDevice.current().play(.failure) }
            }
            return
        }
        switch action {
        case .moreRest:
            guard var rest else { return }
            rest.until.addTimeInterval(TimeInterval(MuscuRestLink.moreRestSeconds))
            rest.total += MuscuRestLink.moreRestSeconds
            show(rest)
        case .skipRest:
            dismiss()
        case .setDone:
            break
        }
    }

    func dismiss() {
        alarm?.cancel()
        alarm = nil
        rest = nil
        isLocal = false
        Self.cancelNotification()
    }

    private func show(_ rest: MuscuRestLink.Rest) {
        self.rest = rest
        alarm?.cancel()
        // A workout keeps the app running wrist down, so its own taps come: a notification would buzz twice. So would
        // one when the iPhone, in the pocket, rings the end itself.
        if !rest.phoneRings && !CoachWorkout.shared.isActive { Self.notify(rest) } else { Self.cancelNotification() }
        alarm = Task { [weak self] in
            // A tap for each of the last three seconds, so the eyes can stay off the screen.
            for second in [3, 2, 1] {
                let wait = rest.until.timeIntervalSinceNow - TimeInterval(second)
                guard wait > -0.5 else { continue }
                try? await Task.sleep(for: .seconds(max(0, wait)))
                guard !Task.isCancelled, self?.rest == rest else { return }
                WKInterfaceDevice.current().play(.click)
            }
            try? await Task.sleep(for: .seconds(max(0, rest.until.timeIntervalSinceNow)))
            guard !Task.isCancelled, let self, self.rest == rest else { return }
            WKInterfaceDevice.current().play(.notification)
            // "Back to it" stays a moment, then the screen goes back where it was.
            try? await Task.sleep(for: .seconds(4))
            guard !Task.isCancelled, self.rest == rest else { return }
            self.rest = nil
        }
    }
}

extension WatchRest {
    nonisolated static let notification = "watch.rest"

    private static func savedRun() -> MuscuRestLink.Run? {
        let key = AppIdentity.local(.watchMuscuRun)
        if let data = UserDefaults.standard.data(forKey: key) { return try? JSONDecoder().decode(MuscuRestLink.Run.self, from: data) }
        // Saved by a version before the tiles.
        guard let saved = UserDefaults.standard.stringArray(forKey: key), saved.count == 2 else { return nil }
        return MuscuRestLink.Run(step: saved[0], lift: saved[1])
    }

    /// `-watchScreen gymSet`: a set of the iPhone's session, for screenshots.
    func playDemo(_ run: MuscuRestLink.Run) {
        lastSentAt = .now
        phoneRun = run
    }

    /// Without a Nuo workout the app sleeps wrist down, or behind Apple's Workout app, and its own tap never comes: the
    /// system's notification does.
    private static func notify(_ rest: MuscuRestLink.Rest) {
        let center = UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers: [notification])
        let left = rest.until.timeIntervalSinceNow
        guard left > 1 else { return }
        let content = UNMutableNotificationContent()
        content.title = String(localized: "Rest over")
        content.body = rest.next
        content.sound = .default
        let request = UNNotificationRequest(identifier: notification, content: content,
                                            trigger: UNTimeIntervalNotificationTrigger(timeInterval: left, repeats: false))
        Task {
            _ = try? await center.requestAuthorization(options: [.alert, .sound])
            try? await center.add(request)
        }
    }

    private static func cancelNotification() {
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [notification])
    }
}

struct WatchRestView: View {
    let rest: MuscuRestLink.Rest
    let onClose: () -> Void

    var body: some View {
        TimelineView(.periodic(from: .now, by: 1)) { context in
            let over = rest.until <= context.date
            VStack(spacing: 6) {
                Text(over ? String(localized: "Back to it") : rest.title)
                    .font(.watchTitle)
                    .foregroundStyle(.secondary)
                ZStack {
                    Circle().stroke(Color.surface2, lineWidth: 8)
                    Circle()
                        .trim(from: 0, to: rest.fractionLeft(at: context.date))
                        .stroke(.white, style: StrokeStyle(lineWidth: 8, lineCap: .round))
                        .rotationEffect(.degrees(-90))
                    if over {
                        Image(systemName: "figure.strengthtraining.traditional").font(.title)
                    } else {
                        Text(timerInterval: context.date...rest.until, countsDown: true)
                            .font(.system(size: 44, weight: .semibold))
                            .monospacedDigit()
                            .lineLimit(1)
                            .minimumScaleFactor(0.3)
                            .padding(.horizontal, 10)
                    }
                }
                // The height sets the ring's size on a small watch: the time has to fit in the ring, not in the screen.
                .aspectRatio(1, contentMode: .fit)
                .padding(.horizontal, 12)
                Text(rest.next)
                    .font(.watchDetail)
                    .foregroundStyle(.secondary)
                    .lineLimit(1)
                    .minimumScaleFactor(0.75)
                    .multilineTextAlignment(.center)
                if !over {
                    // Small, so the ring keeps its size.
                    HStack(spacing: 6) {
                        Button {
                            WKInterfaceDevice.current().play(.click)
                            WatchRest.shared.perform(.moreRest)
                        } label: {
                            restButton(Text(verbatim: "+\(MuscuRestLink.moreRestSeconds) s"))
                        }
                        .buttonStyle(PillPressStyle())
                        Button {
                            WKInterfaceDevice.current().play(.click)
                            WatchRest.shared.perform(.skipRest)
                        } label: {
                            restButton(Text("Skip"))
                        }
                        .buttonStyle(PillPressStyle())
                    }
                }
            }
        }
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("OK", action: onClose)
            }
        }
    }

    private func restButton(_ text: Text) -> some View {
        text
            .font(.watchTitle)
            .frame(maxWidth: .infinity, minHeight: 36)
            .background(Color.surface2, in: Capsule())
    }
}
