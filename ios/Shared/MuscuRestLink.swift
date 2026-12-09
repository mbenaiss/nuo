import Foundation

/// The Muscu screen's rest, sent by the iPhone to the watch so the countdown and the tap at its end are on the wrist,
/// with the set under way for the watch's « Set done ». The watch answers with an `Action`.
enum MuscuRestLink {
    static let key = "muscu.rest"
    private static let until = "until"
    private static let total = "total"
    private static let title = "title"
    private static let next = "next"
    private static let sentAt = "sentAt"
    private static let step = "step"
    private static let lift = "lift"
    static let actionKey = "muscu.action"

    struct Rest: Equatable, Sendable {
        var until: Date
        /// Length of the whole rest, in seconds, for the ring.
        var total: Int
        /// "Rest" or "Block change", already localized by the iPhone.
        var title: String
        /// What comes after: "Block B · set 2/3".
        var next: String
    }

    /// The session under way on the iPhone, while a set is left to do.
    struct Run: Equatable, Sendable {
        /// "Squat · set 2/4".
        var step: String
        /// What « Set done » logs: "8 × 60 kg".
        var lift: String
    }

    /// What the watch asks of the iPhone's session.
    enum Action: String, Equatable, Sendable {
        case setDone = "set"
        case moreRest = "more"
        case skipRest = "skip"
    }

    static let moreRestSeconds = 30

    enum Message: Equatable, Sendable {
        case start(Rest, sentAt: Date)
        case stop(sentAt: Date)

        var sentAt: Date {
            switch self {
            case let .start(_, at), let .stop(at): at
            }
        }
    }

    /// `rest` nil ends the rest on the watch (skipped, or the session is over); `run` nil, no set left to do.
    static func payload(_ rest: Rest?, run: Run? = nil, sentAt: Date = .now) -> [String: Any] {
        var payload: [String: Any] = [key: "stop", Self.sentAt: sentAt.timeIntervalSince1970]
        if let rest {
            payload[key] = "start"
            payload[until] = rest.until.timeIntervalSince1970
            payload[total] = rest.total
            payload[title] = rest.title
            payload[next] = rest.next
        }
        if let run {
            payload[step] = run.step
            payload[lift] = run.lift
        }
        return payload
    }

    /// The set under way in a payload `decode` accepts; nil when there is none.
    static func run(in payload: [String: Any]) -> Run? {
        guard let step = payload[step] as? String, !step.isEmpty else { return nil }
        return Run(step: step, lift: payload[lift] as? String ?? "")
    }

    static func payload(_ action: Action) -> [String: Any] { [actionKey: action.rawValue] }

    /// Nil for any other WatchConnectivity message.
    static func action(in message: [String: Any]) -> Action? {
        (message[actionKey] as? String).flatMap(Action.init(rawValue:))
    }

    /// Nil for any other WatchConnectivity payload.
    static func decode(_ payload: [String: Any]) -> Message? {
        guard let kind = payload[key] as? String, let sent = payload[sentAt] as? Double else { return nil }
        let at = Date(timeIntervalSince1970: sent)
        switch kind {
        case "stop":
            return .stop(sentAt: at)
        case "start":
            guard let end = payload[until] as? Double, let length = payload[total] as? Int else { return nil }
            return .start(Rest(until: Date(timeIntervalSince1970: end), total: length, title: payload[title] as? String ?? String(localized: "Rest"),
                               next: payload[next] as? String ?? ""), sentAt: at)
        default:
            return nil
        }
    }
}
