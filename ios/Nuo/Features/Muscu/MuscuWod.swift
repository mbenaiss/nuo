import Foundation

// MARK: - Gateway payloads (`GET /api/muscu` `wods`, `POST /api/muscu/wods/results`)

struct MuscuWodMovement: Codable, Hashable, Sendable {
    var name: String
    /// Count in `unit`; nil for max reps (a Tabata round).
    var reps: Int?
    /// "m", "cal" or "s"; nil for reps.
    var unit: String?
    /// As the Coach wrote it: "20 kg", "50 cm".
    var load: String?

    /// Reps that add up on a whiteboard score: a row's meters or a hold's seconds don't.
    var countedReps: Int { unit == nil || unit == "cal" ? reps ?? 0 : 0 }

    /// Done against the clock ("60 s Rameur", "60 s Repos"): the clock ticks it off, not a tap.
    var isTimed: Bool { unit == "s" }

    /// A timed rest, told by its name: the screen says "Rest" rather than "Under way".
    var isRest: Bool {
        guard isTimed else { return false }
        let word = name.folding(options: [.caseInsensitive, .diacriticInsensitive], locale: nil)
            .split(whereSeparator: { !$0.isLetter }).first.map(String.init) ?? ""
        return ["rest", "repos", "recup", "recuperation", "recovery", "pause"].contains(word)
    }
}

/// The last result of a WOD, as the gateway keeps it.
struct MuscuWodScore: Codable, Hashable, Sendable {
    var day: String
    var seconds: Int
    var rx: Bool
    var rpe: Int?
    var rounds: Int?
    var reps: Int?
    var finished: Bool?
    var laps: [Int?]?
    var roundReps: [Int]?
}

/// A timed workout the Coach saved for the WOD tab.
struct MuscuWod: Codable, Hashable, Sendable, Identifiable {
    enum Format: String, Sendable { case amrap, emom, tabata, fortime }

    var id: Int
    var name: String
    /// Kept as text: a format this version doesn't know is skipped instead of failing the whole list.
    var format: String
    var note: String
    var movements: [MuscuWodMovement]
    var minutes: Int?
    var every: Int?
    var rounds: Int?
    var work: Int?
    var rest: Int?
    var ladder: [Int]?
    var last: MuscuWodScore?

    var kind: Format? { movements.isEmpty ? nil : Format(rawValue: format) }

    var intervals: Int { max(1, minutes ?? 10) }
    var interval: Int { max(1, every ?? 60) }
    var tabataRounds: Int { max(1, rounds ?? 8) }
    var workSeconds: Int { max(1, work ?? 20) }
    var restSeconds: Int { max(0, rest ?? 10) }
    /// For Time: rounds of the whole list.
    var forTimeRounds: Int { max(1, ladder?.count ?? rounds ?? 1) }

    /// When the clock stops by itself, from the start; nil for a For Time without a cap.
    var duration: TimeInterval? {
        switch kind {
        case .amrap: TimeInterval(max(1, minutes ?? 12) * 60)
        case .emom: TimeInterval(intervals * interval)
        case .tabata: TimeInterval(tabataRounds * (workSeconds + restSeconds) - restSeconds)
        case .fortime: minutes.map { TimeInterval($0 * 60) }
        case nil: nil
        }
    }

    /// EMOM and Tabata turn through the list, one movement per interval or round.
    func movement(at index: Int) -> MuscuWodMovement { movements[((index % movements.count) + movements.count) % movements.count] }

    /// For Time: reps of a movement in a round, the ladder's when there is one.
    func reps(of movement: Int, round: Int) -> Int? {
        if let ladder, round < ladder.count { return ladder[round] }
        return movements[movement].reps
    }

    func countedReps(of movement: Int, round: Int) -> Int {
        let m = movements[movement]
        guard m.unit == nil || m.unit == "cal" else { return 0 }
        return (kind == .fortime ? reps(of: movement, round: round) : m.reps) ?? 0
    }

    /// EMOM: an interval of a timed movement, ticked by the clock once it is over.
    func isTimedInterval(_ index: Int) -> Bool { kind == .emom && movement(at: index).isTimed }

    var timedIntervals: Int { (0..<intervals).filter(isTimedInterval).count }

    /// EMOM: intervals on time among those ticked by hand, out of how many, and the timed ones the clock got through.
    /// By the score's time, not its laps: an older version sent a timed interval as missed.
    func emomTally(_ score: MuscuWodScore) -> (onTime: Int, counted: Int, timed: Int) {
        let laps = score.laps ?? []
        let onTime = laps.prefix(intervals).enumerated().filter { !isTimedInterval($0.offset) && $0.element != nil }.count
        let timed = (0..<intervals).filter { isTimedInterval($0) && ($0 + 1) * interval <= score.seconds }.count
        return (onTime, intervals - timedIntervals, timed)
    }

    /// AMRAP: the seconds of a timed movement, which runs out by itself; nil for one ticked by hand.
    func timedSeconds(of movement: Int) -> Int? {
        guard kind == .amrap, movements.indices.contains(movement), movements[movement].isTimed else { return nil }
        return movements[movement].reps.map { max(1, $0) }
    }

    /// AMRAP: reps of one whole round, to compare two scores.
    var repsPerRound: Int { movements.reduce(0) { $0 + $1.countedReps } }

    /// What the Apple Watch guides: work and rest with their length, named after the movement when it changes.
    /// Nil past the 50 steps the watch accepts.
    var watchSteps: [MuscuWodWatchStep]? {
        let steps: [MuscuWodWatchStep]
        switch kind {
        case .amrap:
            steps = [MuscuWodWatchStep(work: true, seconds: Int(duration ?? 0), name: name)]
        case .emom:
            steps = (0..<intervals).map { MuscuWodWatchStep(work: true, seconds: interval, name: movement(at: $0).name) }
        case .tabata:
            steps = (0..<tabataRounds).flatMap { round -> [MuscuWodWatchStep] in
                let work = MuscuWodWatchStep(work: true, seconds: workSeconds, name: movement(at: round).name)
                guard restSeconds > 0, round < tabataRounds - 1 else { return [work] }
                return [work, MuscuWodWatchStep(work: false, seconds: restSeconds, name: nil)]
            }
        case .fortime:
            steps = [MuscuWodWatchStep(work: true, seconds: minutes.map { $0 * 60 }, name: name)]
        case nil:
            return nil
        }
        return steps.count <= 50 ? steps : nil
    }
}

extension MuscuWod {
    /// What Nuo's own watch app counts through during the Coach's workout, with each step's reps and load.
    var intervalPlan: IntervalPlan? {
        let steps: [IntervalPlan.Step]
        switch kind {
        case .emom:
            steps = (0..<intervals).map { step(movement(at: $0), seconds: interval) }
        case .tabata:
            steps = (0..<tabataRounds).flatMap { round -> [IntervalPlan.Step] in
                let work = step(movement(at: round), seconds: workSeconds)
                guard restSeconds > 0, round < tabataRounds - 1 else { return [work] }
                return [work, IntervalPlan.Step(work: false, seconds: restSeconds)]
            }
        case .amrap, .fortime:
            let list = movements.map { [MuscuWod.amount($0.reps, unit: $0.unit), $0.name].compactMap { $0 }.joined(separator: " ") }
            steps = [IntervalPlan.Step(work: true, seconds: duration.map { Int($0) }, name: name, detail: list.joined(separator: " · "))]
        case nil:
            return nil
        }
        return IntervalPlan(id: "wod-\(id)", name: name, format: format, steps: steps)
    }

    private func step(_ movement: MuscuWodMovement, seconds: Int) -> IntervalPlan.Step {
        let detail = [MuscuWod.amount(movement.reps, unit: movement.unit), movement.load].compactMap { $0 }.joined(separator: " · ")
        return IntervalPlan.Step(work: true, seconds: seconds, name: movement.name, detail: detail.isEmpty ? nil : detail)
    }

    private static func amount(_ reps: Int?, unit: String?) -> String? {
        reps.map { reps in unit.map { "\(reps) \($0)" } ?? "\(reps)" }
    }
}

/// One step of the Apple Watch's plan; no length is an open step, ended on the wrist.
struct MuscuWodWatchStep: Equatable, Sendable {
    var work: Bool
    var seconds: Int?
    var name: String?
}

struct MuscuWodResultBody: Codable, Equatable, Sendable {
    var runId: String
    var wodId: Int
    var day: String
    var seconds: Int
    var rx: Bool
    var rpe: Int?
    var rounds: Int?
    var reps: Int?
    var finished: Bool?
    var laps: [Int?]?
    var roundReps: [Int]?

    var score: MuscuWodScore {
        MuscuWodScore(day: day, seconds: seconds, rx: rx, rpe: rpe, rounds: rounds, reps: reps, finished: finished, laps: laps, roundReps: roundReps)
    }

    private enum CodingKeys: String, CodingKey { case runId, wodId, day, seconds, rx, rpe, rounds, reps, finished, laps, roundReps }

    // A missed EMOM interval must reach the gateway as `null`, not vanish from the list.
    func encode(to encoder: any Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(runId, forKey: .runId)
        try c.encode(wodId, forKey: .wodId)
        try c.encode(day, forKey: .day)
        try c.encode(seconds, forKey: .seconds)
        try c.encode(rx, forKey: .rx)
        try c.encodeIfPresent(rpe, forKey: .rpe)
        try c.encodeIfPresent(rounds, forKey: .rounds)
        try c.encodeIfPresent(reps, forKey: .reps)
        try c.encodeIfPresent(finished, forKey: .finished)
        if let laps {
            var list = c.nestedUnkeyedContainer(forKey: .laps)
            for lap in laps {
                if let lap { try list.encode(lap) } else { try list.encodeNil() }
            }
        }
        try c.encodeIfPresent(roundReps, forKey: .roundReps)
    }
}

// MARK: - A run of a WOD

/// One WOD as it is being done. Time is never counted by the app: everything derives from the start date and the
/// pauses, so a relaunch or a screen that slept resumes on the right second. Saved after every action.
struct MuscuWodRun: Codable, Equatable, Sendable {
    static let version = 1
    /// The 10 s to put the phone down and get in place.
    static let countdown: TimeInterval = 10
    /// A run left open this long is a forgotten one.
    static let maxAge: TimeInterval = 3 * 3600

    enum Phase: Equatable, Sendable {
        case countdown(left: TimeInterval)
        case amrap(left: TimeInterval)
        /// `index` from 0; `left` in the interval.
        case emom(index: Int, left: TimeInterval)
        case tabata(round: Int, work: Bool, left: TimeInterval)
        case fortime(elapsed: TimeInterval, capLeft: TimeInterval?)
        case over
    }

    /// A beep and a haptic: a short one for the last three seconds, a strong one when the phase changes.
    struct Cue: Equatable, Sendable {
        var at: TimeInterval
        var strong: Bool
    }

    var v = MuscuWodRun.version
    var id: String
    var wodId: Int
    var startsAt: Date
    var pausedAt: Date?
    var pausedTotal: TimeInterval = 0
    var endedAt: Date?
    /// AMRAP and For Time: complete rounds, and the next movement of the round under way.
    var round = 0
    var movement = 0
    /// AMRAP: elapsed time when the movement under way began, for a timed one to run out; nil is the start.
    var movementStart: TimeInterval?
    /// Elapsed time at the end of each complete round.
    var roundEnds: [TimeInterval] = []
    /// For Time: elapsed time at each movement done, and the reps counted on the one under way.
    var stepTimes: [TimeInterval] = []
    var currentReps = 0
    /// EMOM: time each interval took, nil while not done.
    var intervalTimes: [TimeInterval?] = []
    /// Tabata: reps of each round.
    var roundReps: [Int] = []
    /// The complete rounds and the partial round as corrected on the recap.
    var roundsOverride: Int?
    var partialReps: Int?
    /// The WOD's movement count at the start: a run saved before the Coach changed the list is not resumed.
    var movementCount: Int?
    var rx = true
    var rpe: Int?
    var uploaded = false
    /// The WorkoutKit plan put on the Apple Watch for this run, removed once the run is closed.
    var watchPlan: String?

    init(wod: MuscuWod, now: Date, id: String = UUID().uuidString, countdown: TimeInterval = MuscuWodRun.countdown) {
        self.id = id
        wodId = wod.id
        movementCount = wod.movements.count
        startsAt = now.addingTimeInterval(countdown)
        if wod.kind == .emom { intervalTimes = Array(repeating: nil, count: wod.intervals) }
        if wod.kind == .tabata { roundReps = Array(repeating: 0, count: wod.tabataRounds) }
    }

    var isFinished: Bool { endedAt != nil }
    var isPaused: Bool { pausedAt != nil }

    /// Seconds of work since the start, pauses left out; negative during the countdown.
    func elapsed(at now: Date) -> TimeInterval {
        (endedAt ?? pausedAt ?? now).timeIntervalSince(startsAt) - pausedTotal
    }

    /// Wall-clock date of an elapsed time, at the current pause total.
    func date(ofElapsed elapsed: TimeInterval) -> Date { startsAt.addingTimeInterval(elapsed + pausedTotal) }

    func isOver(_ wod: MuscuWod, at now: Date) -> Bool {
        if isFinished { return true }
        guard let duration = wod.duration else { return false }
        return elapsed(at: now) >= duration
    }

    func phase(of wod: MuscuWod, at now: Date) -> Phase {
        let t = elapsed(at: now)
        if t < 0 { return .countdown(left: -t) }
        if isOver(wod, at: now) { return .over }
        switch wod.kind {
        case .amrap:
            return .amrap(left: (wod.duration ?? 0) - t)
        case .emom:
            let every = TimeInterval(wod.interval)
            let index = min(Int(t / every), wod.intervals - 1)
            return .emom(index: index, left: TimeInterval(index + 1) * every - t)
        case .tabata:
            let cycle = TimeInterval(wod.workSeconds + wod.restSeconds)
            let round = min(Int(t / cycle), wod.tabataRounds - 1)
            let within = t - TimeInterval(round) * cycle
            let work = within < TimeInterval(wod.workSeconds)
            return .tabata(round: round, work: work, left: work ? TimeInterval(wod.workSeconds) - within : cycle - within)
        case .fortime:
            return .fortime(elapsed: t, capLeft: wod.duration.map { $0 - t })
        case nil:
            return .over
        }
    }

    /// Every beep of the WOD, as elapsed times.
    static func cues(of wod: MuscuWod) -> [Cue] {
        var changes: [TimeInterval] = [0]
        switch wod.kind {
        case .emom:
            changes += (1..<max(1, wod.intervals)).map { TimeInterval($0 * wod.interval) }
        case .tabata:
            for round in 0..<wod.tabataRounds {
                let start = TimeInterval(round * (wod.workSeconds + wod.restSeconds))
                if round > 0 { changes.append(start) }
                if wod.restSeconds > 0, round < wod.tabataRounds - 1 { changes.append(start + TimeInterval(wod.workSeconds)) }
            }
        default:
            break
        }
        if let end = wod.duration { changes.append(end) }
        var cues: [Cue] = []
        for change in changes {
            for before in [3.0, 2.0, 1.0] where change - before >= -countdown {
                // A short phase doesn't beep into the previous change.
                if let last = cues.last, change - before <= last.at { continue }
                cues.append(Cue(at: change - before, strong: false))
            }
            cues.append(Cue(at: change, strong: true))
        }
        return cues
    }

    /// The next beep after `now`, or nil; the end of a timed AMRAP movement beeps too.
    func nextCue(of wod: MuscuWod, after now: Date) -> Cue? {
        guard !isFinished, !isPaused else { return nil }
        let t = elapsed(at: now)
        let cues = Self.cues(of: wod) + settled(wod, at: now).timedMovementCues(of: wod)
        return cues.filter { $0.at > t }.min { ($0.at, $0.strong ? 0 : 1) < ($1.at, $1.strong ? 0 : 1) }
    }

    private func timedMovementCues(of wod: MuscuWod) -> [Cue] {
        guard let seconds = wod.timedSeconds(of: movement) else { return [] }
        let start = movementStart ?? 0
        let end = start + TimeInterval(seconds)
        guard end < wod.duration ?? .infinity else { return [] }
        return [3.0, 2.0, 1.0].filter { end - $0 > start }.map { Cue(at: end - $0, strong: false) } + [Cue(at: end, strong: true)]
    }

    // MARK: Actions

    mutating func pause(now: Date) {
        guard !isFinished, pausedAt == nil else { return }
        pausedAt = now
    }

    mutating func resume(now: Date) {
        guard let pausedAt else { return }
        pausedTotal += now.timeIntervalSince(pausedAt)
        self.pausedAt = nil
    }

    /// Ends the clock: at once, or when the WOD's own time ran out if that came first.
    mutating func finish(_ wod: MuscuWod, now: Date) {
        guard !isFinished else { return }
        settle(wod, now: now)
        let stop = pausedAt ?? now
        if let duration = wod.duration { endedAt = min(stop, date(ofElapsed: duration)) } else { endedAt = stop }
        pausedAt = nil
    }

    /// The clock runs: not in the countdown, not paused, not over.
    func canAct(_ wod: MuscuWod, now: Date) -> Bool { !isPaused && elapsed(at: now) >= 0 && !isOver(wod, at: now) }

    /// AMRAP and For Time: the movement under way is done. A timed one isn't ticked: it runs out by itself.
    mutating func completeMovement(_ wod: MuscuWod, now: Date) {
        guard canAct(wod, now: now), !wod.movements.isEmpty else { return }
        settle(wod, now: now)
        guard wod.timedSeconds(of: movement) == nil else { return }
        advance(wod, at: elapsed(at: now))
        if wod.kind == .fortime, round >= wod.forTimeRounds { endedAt = now }
    }

    /// AMRAP: a whole round, for who doesn't tick each movement.
    mutating func completeRound(_ wod: MuscuWod, now: Date) {
        guard wod.kind == .amrap, canAct(wod, now: now) else { return }
        settle(wod, now: now)
        let t = elapsed(at: now)
        movement = 0
        movementStart = t
        round += 1
        roundEnds.append(t)
    }

    /// AMRAP: moves past every timed movement that ran out by `now`, at the second it did, as a tap would have.
    mutating func settle(_ wod: MuscuWod, now: Date) {
        guard wod.kind == .amrap, !wod.movements.isEmpty else { return }
        let t = min(elapsed(at: now), wod.duration ?? .infinity)
        while let seconds = wod.timedSeconds(of: movement) {
            let end = (movementStart ?? 0) + TimeInterval(seconds)
            guard end <= t else { return }
            advance(wod, at: end)
        }
    }

    /// The run as it stands at `now`, the timed movements that ran out moved past.
    func settled(_ wod: MuscuWod, at now: Date) -> MuscuWodRun {
        var run = self
        run.settle(wod, now: now)
        return run
    }

    private mutating func advance(_ wod: MuscuWod, at t: TimeInterval) {
        if wod.kind == .fortime { stepTimes.append(t) }
        currentReps = 0
        movement += 1
        movementStart = t
        if movement >= wod.movements.count {
            movement = 0
            round += 1
            roundEnds.append(t)
        }
    }

    /// For Time: one rep of the movement under way.
    mutating func addRep(_ wod: MuscuWod, now: Date) {
        guard wod.kind == .fortime, canAct(wod, now: now) else { return }
        let target = wod.reps(of: movement, round: round) ?? Int.max
        currentReps = min(currentReps + 1, max(0, target - 1))
    }

    /// EMOM: the interval under way is done. A timed one isn't ticked: it counts once its interval is over.
    mutating func markInterval(_ wod: MuscuWod, now: Date) {
        guard !isPaused, case let .emom(index, left) = phase(of: wod, at: now), index < intervalTimes.count, intervalTimes[index] == nil,
              !wod.isTimedInterval(index) else { return }
        intervalTimes[index] = TimeInterval(wod.interval) - left
    }

    /// EMOM: the time an interval took, nil while not done; a timed one takes its whole interval once it is over.
    func intervalTime(_ index: Int, of wod: MuscuWod, at now: Date) -> TimeInterval? {
        guard wod.isTimedInterval(index) else { return index < intervalTimes.count ? intervalTimes[index] : nil }
        // The clock stops on the last second with a rounding error, which must not leave the last interval out.
        return elapsed(at: now) + 0.001 >= TimeInterval((index + 1) * wod.interval) ? TimeInterval(wod.interval) : nil
    }

    mutating func unmarkInterval(_ index: Int) {
        guard index < intervalTimes.count else { return }
        intervalTimes[index] = nil
    }

    /// Tabata: the reps of a round.
    mutating func setRoundReps(_ reps: Int, round: Int) {
        guard round < roundReps.count else { return }
        roundReps[round] = max(0, min(reps, 500))
    }

    // MARK: Score

    /// Reps of the round under way: the movements done, plus the reps counted on the current one.
    func computedPartialReps(of wod: MuscuWod) -> Int {
        guard !wod.movements.isEmpty else { return 0 }
        let done = (0..<min(movement, wod.movements.count)).reduce(0) { $0 + wod.countedReps(of: $1, round: round) }
        return done + (wod.kind == .fortime ? currentReps : 0)
    }

    func reportedPartialReps(of wod: MuscuWod) -> Int { partialReps ?? computedPartialReps(of: wod) }

    var reportedRounds: Int { roundsOverride ?? round }

    func isForTimeComplete(_ wod: MuscuWod) -> Bool { wod.kind == .fortime && round >= wod.forTimeRounds }

    /// Round times from the elapsed time at each round's end.
    var laps: [Int] {
        var previous: TimeInterval = 0
        return roundEnds.map { end in
            defer { previous = end }
            return Int((end - previous).rounded())
        }
    }

    func resultBody(of wod: MuscuWod, calendar: Calendar = .current) -> MuscuWodResultBody {
        let day = calendar.dateComponents([.year, .month, .day], from: startsAt)
        var seconds = max(0, elapsed(at: endedAt ?? startsAt))
        if let duration = wod.duration { seconds = min(seconds, duration) }
        var body = MuscuWodResultBody(
            runId: id, wodId: wodId, day: String(format: "%04d-%02d-%02d", day.year ?? 0, day.month ?? 0, day.day ?? 0),
            seconds: Int(seconds.rounded()), rx: rx, rpe: rpe)
        switch wod.kind {
        case .amrap:
            body.rounds = reportedRounds
            body.reps = reportedPartialReps(of: wod)
            body.laps = laps
        case .emom:
            let laps = (0..<wod.intervals).map { intervalTime($0, of: wod, at: endedAt ?? startsAt).map { Int($0.rounded()) } }
            // Nothing ticked is nothing known, not ten missed intervals: the timed ones tick themselves, so they don't tell.
            let ticked = laps.indices.contains { !wod.isTimedInterval($0) && laps[$0] != nil }
            if ticked || (wod.timedIntervals == wod.intervals && laps.contains { $0 != nil }) { body.laps = laps }
        case .tabata:
            let reached = Int((max(0, seconds) / TimeInterval(wod.workSeconds + wod.restSeconds)).rounded(.up))
            if roundReps.contains(where: { $0 > 0 }) { body.roundReps = Array(roundReps.prefix(max(1, min(reached, roundReps.count)))) }
        case .fortime:
            let complete = isForTimeComplete(wod)
            body.finished = complete
            body.laps = laps
            if !complete {
                body.rounds = reportedRounds
                body.reps = reportedPartialReps(of: wod)
            }
        case nil:
            break
        }
        return body
    }

    /// How this score compares with the last one: positive is better. Reps for AMRAP and Tabata (lowest round),
    /// intervals ticked on time for EMOM, seconds saved for a For Time finished both times.
    static func progress(of score: MuscuWodScore, over last: MuscuWodScore, in wod: MuscuWod) -> Int? {
        switch wod.kind {
        case .amrap:
            let total: (MuscuWodScore) -> Int = { ($0.rounds ?? 0) * wod.repsPerRound + ($0.reps ?? 0) }
            return total(score) - total(last)
        case .emom:
            guard score.laps != nil, last.laps != nil else { return nil }
            return wod.emomTally(score).onTime - wod.emomTally(last).onTime
        case .tabata:
            guard let now = score.roundReps?.min(), let then = last.roundReps?.min() else { return nil }
            return now - then
        case .fortime:
            guard score.finished == true, last.finished == true else { return nil }
            return last.seconds - score.seconds
        case nil:
            return nil
        }
    }

    /// The saved run, unless it is for another WOD list or was left open too long.
    static func restore(_ data: Data?, wods: [MuscuWod], now: Date) -> MuscuWodRun? {
        guard let data, var run = try? JSONDecoder().decode(MuscuWodRun.self, from: data), run.v == version,
              let wod = wods.first(where: { $0.id == run.wodId }), wod.kind != nil,
              run.movementCount == nil || run.movementCount == wod.movements.count else { return nil }
        if !run.isFinished, now.timeIntervalSince(run.startsAt) > maxAge {
            guard run.round > 0 || run.intervalTimes.contains(where: { $0 != nil }) || run.roundReps.contains(where: { $0 > 0 }) else { return nil }
            // An uncapped For Time stops at the last movement ticked, not hours later.
            run.finish(wod, now: wod.duration.map { run.date(ofElapsed: $0) } ?? run.date(ofElapsed: run.stepTimes.last ?? 0))
        }
        return run
    }
}
