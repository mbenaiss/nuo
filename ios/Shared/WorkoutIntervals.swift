import Foundation

/// A timed workout the watch counts through during the Coach's workout: one of the Coach's WODs as steps, or a plain
/// clock that turns every minute. The clock is the workout's own (pauses left out), so a pause holds the interval too.
struct IntervalPlan: Codable, Equatable, Hashable, Sendable, Identifiable {
    struct Step: Codable, Equatable, Hashable, Sendable {
        var work: Bool
        /// Nil: open, until the workout ends (a For Time without a cap).
        var seconds: Int?
        var name: String?
        /// Reps and load as the Coach wrote them: "12 · 20 kg".
        var detail: String?
    }

    struct Position: Equatable, Sendable {
        var index: Int
        var step: Step
        /// Seconds left in the step, nil for an open one.
        var remaining: TimeInterval?
        var next: Step?
        /// The work step under way, counted from 1, and how many there are (nil when the clock repeats).
        var round: Int
        var rounds: Int?
        /// Past the last step: the WOD is over, the workout goes on until ended.
        var isOver: Bool
    }

    var id: String
    var name: String
    /// "emom", "tabata", "amrap", "fortime", or "minute" for the plain clock.
    var format: String
    var steps: [Step]
    /// The steps start again once done: the plain clock's single minute.
    var repeats = false

    static let minuteClock = IntervalPlan(id: "minute", name: String(localized: "Every minute"), format: "minute",
                                          steps: [Step(work: true, seconds: 60)], repeats: true)

    private var period: Int? {
        steps.allSatisfy { $0.seconds != nil } ? steps.reduce(0) { $0 + ($1.seconds ?? 0) } : nil
    }

    private var workCount: Int { steps.filter(\.work).count }

    func position(at elapsed: TimeInterval) -> Position? {
        guard !steps.isEmpty else { return nil }
        var time = max(0, elapsed)
        var lap = 0
        if repeats, let period, period > 0 {
            lap = Int(time) / period
            time -= TimeInterval(lap * period)
        }
        var start: TimeInterval = 0
        for (index, step) in steps.enumerated() {
            let end = step.seconds.map { start + TimeInterval($0) }
            if end.map({ time < $0 }) ?? true {
                let round = lap * workCount + steps[...index].filter(\.work).count
                let next = index + 1 < steps.count ? steps[index + 1] : (repeats ? steps.first : nil)
                return Position(index: index, step: step, remaining: end.map { $0 - time }, next: next,
                                round: max(1, round), rounds: repeats ? nil : workCount, isOver: false)
            }
            start = end ?? start
        }
        let last = steps.count - 1
        return Position(index: last, step: steps[last], remaining: 0, next: nil, round: workCount, rounds: workCount, isOver: true)
    }
}

/// The Coach's WODs the iPhone hands to the watch with the bots: the steps only, a few at most.
enum WatchWodsPayload {
    static let limit = 12
    /// The context also carries the bots (up to 48 KB) and WatchConnectivity refuses one past about 64 KB.
    static let maxBytes = 12_000

    /// The newest first: the last ones are left out until the list fits.
    static func encode(_ plans: [IntervalPlan]) -> Data? {
        var kept = Array(plans.prefix(limit))
        while let data = try? JSONEncoder().encode(kept) {
            if data.count <= maxBytes { return data }
            if kept.isEmpty { return nil }
            kept.removeLast()
        }
        return nil
    }

    static func decode(_ data: Data) -> [IntervalPlan]? { try? JSONDecoder().decode([IntervalPlan].self, from: data) }
}
