import Foundation

/// The Muscu screen's rest, sent by the iPhone to the watch so the countdown and the tap at its end are on the wrist,
/// with the set under way for the watch's « Set done ». The watch answers with an `Action`.
enum MuscuRestLink {
    static let key = "muscu.rest"
    private static let until = "until"
    private static let total = "total"
    private static let title = "title"
    private static let next = "next"
    private static let phoneRings = "phoneRings"
    private static let sentAt = "sentAt"
    private static let step = "step"
    private static let lift = "lift"
    private static let lifts = "lifts"
    private static let set = "set"
    private static let sets = "sets"
    private static let startedAt = "startedAt"
    private static let after = "after"
    private static let doneKey = "muscu.done"
    static let actionKey = "muscu.action"

    struct Rest: Equatable, Sendable {
        var until: Date
        /// Length of the whole rest, in seconds, for the ring.
        var total: Int
        /// "Rest" or "Block change", already localized by the iPhone.
        var title: String
        /// What comes after: "Block B · set 2/3".
        var next: String
        /// The iPhone's own notification ends this rest (the app is not in front there): the watch adds none of its
        /// own, or the wrist would buzz twice.
        var phoneRings = false

        /// Whole seconds left, rounded up: a rest of 1:30 starts on 1:30 and reaches 0:00 as it ends.
        func left(at date: Date) -> Int { max(0, Int(until.timeIntervalSince(date).rounded(.up))) }

        /// Part of the rest left, from 1 to 0, for the ring.
        func fractionLeft(at date: Date) -> Double {
            guard total > 0 else { return 0 }
            return min(1, max(0, until.timeIntervalSince(date) / Double(total)))
        }
    }

    /// The session under way on the iPhone, while a set is left to do.
    struct Run: Codable, Equatable, Sendable {
        /// "Squat · set 2/4".
        var step: String
        /// What « Set done » logs: "8 × 60 kg".
        var lift: String
        /// The set's exercises for the watch's tiles; empty from an iPhone without them, the watch then shows `step`
        /// and `lift`.
        var lifts: [Lift] = []
        /// The set on screen in its block, from 1, and the block's sets.
        var set = 0
        var sets = 0
        var startedAt: Date?
        /// What comes after the set, already localized: "Rest 1:15".
        var after = ""
    }

    struct Lift: Codable, Equatable, Sendable {
        /// The exercise's key in the iPhone's run, sent back with « Set done ».
        var key: String
        var name: String
        var reps: Int
        var kg: Double?
        /// "Machine", "Dumbbells": already localized by the iPhone.
        var equipment: String?
    }

    /// One exercise as the watch's tiles stood at « Set done ».
    struct Done: Equatable, Sendable {
        var key: String
        var reps: Int
        var kg: Double?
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
            payload[phoneRings] = rest.phoneRings
        }
        if let run {
            payload[step] = run.step
            payload[lift] = run.lift
            payload[lifts] = run.lifts.map { lift -> [String: Any] in
                var entry: [String: Any] = ["key": lift.key, "name": lift.name, "reps": lift.reps]
                if let kg = lift.kg { entry["kg"] = kg }
                if let equipment = lift.equipment { entry["equipment"] = equipment }
                return entry
            }
            payload[set] = run.set
            payload[sets] = run.sets
            if let started = run.startedAt { payload[startedAt] = started.timeIntervalSince1970 }
            payload[after] = run.after
        }
        return payload
    }

    /// The set under way in a payload `decode` accepts; nil when there is none.
    static func run(in payload: [String: Any]) -> Run? {
        guard let step = payload[step] as? String, !step.isEmpty else { return nil }
        let lifts = (payload[lifts] as? [[String: Any]] ?? []).compactMap { entry -> Lift? in
            guard let key = entry["key"] as? String, let name = entry["name"] as? String, let reps = entry["reps"] as? Int else { return nil }
            return Lift(key: key, name: name, reps: reps, kg: entry["kg"] as? Double, equipment: entry["equipment"] as? String)
        }
        return Run(step: step, lift: payload[lift] as? String ?? "", lifts: lifts, set: payload[set] as? Int ?? 0,
                   sets: payload[sets] as? Int ?? 0, startedAt: (payload[startedAt] as? Double).map(Date.init(timeIntervalSince1970:)),
                   after: payload[after] as? String ?? "")
    }

    /// `done`: the tiles of « Set done » on the watch, which the iPhone logs instead of what it had planned.
    static func payload(_ action: Action, done: [Done] = []) -> [String: Any] {
        var payload: [String: Any] = [actionKey: action.rawValue]
        if !done.isEmpty {
            payload[doneKey] = done.map { done -> [String: Any] in
                var entry: [String: Any] = ["key": done.key, "reps": done.reps]
                if let kg = done.kg { entry["kg"] = kg }
                return entry
            }
        }
        return payload
    }

    static func done(in message: [String: Any]) -> [Done] {
        (message[doneKey] as? [[String: Any]] ?? []).compactMap { entry in
            guard let key = entry["key"] as? String, let reps = entry["reps"] as? Int else { return nil }
            return Done(key: key, reps: reps, kg: entry["kg"] as? Double)
        }
    }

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
                               next: payload[next] as? String ?? "", phoneRings: payload[phoneRings] as? Bool ?? false), sentAt: at)
        default:
            return nil
        }
    }
}
