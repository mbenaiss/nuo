import Foundation

// MARK: - Gateway payloads (`GET /api/muscu`, `POST /api/muscu/sessions`)

struct MuscuExercise: Codable, Hashable, Sendable {
    var name: String
    var reps: Int
    /// Replacements when the machine is taken, the suggested one first.
    var alts: [String]
}

struct MuscuBlock: Codable, Hashable, Sendable {
    var exercises: [MuscuExercise]
    var note: String?
}

/// A gym session the Coach saved: every block for `sets` sets, in any order.
struct MuscuSession: Codable, Hashable, Sendable, Identifiable {
    var id: Int
    var name: String
    var note: String
    var blocks: [MuscuBlock]
    var sets: Int
    /// Rest between two sets of a block (s).
    var rest: Int
    /// Rest when moving to another block (s).
    var restBlock: Int
    var rir: Int?
    /// ISO weekdays (1 = Monday) the session is planned on.
    var days: [Int]
}

struct MuscuLastLoad: Codable, Hashable, Sendable {
    var kg: Double?
    var reps: Int
    var day: String
}

struct MuscuCatalog: Codable, Hashable, Sendable {
    enum Feature: String, Sendable {
        /// `GET /api/muscu/exercises`.
        case search
        /// Sets of exercises added during the session (`block: null`).
        case extras
        /// `GET /api/muscu/workouts` and `into`: completing a workout the Coach already logged.
        case merge
        /// `wods` and `POST /api/muscu/wods/results`: the timed workouts of the WOD tab.
        case wods
        /// The Coach's `muscu_session` and `muscu_log`: it reads and fills in the run from the chat.
        case chat
    }

    var sessions: [MuscuSession]
    /// Gateway path of the machine photo of each exercise and replacement.
    var photos: [String: String]
    var loads: [String: MuscuLastLoad]
    /// Absent from an older gateway, which would file an added exercise under block A.
    var features: [String]?
    /// Absent from a gateway without the WOD tab.
    var wods: [MuscuWod]?
    /// Equipment code of each exercise and replacement the gateway's catalog knows; absent from an older gateway.
    var equipment: [String: String]?

    func has(_ feature: Feature) -> Bool { features?.contains(feature.rawValue) ?? false }
}

/// `GET /api/muscu/exercises?q=`.
struct MuscuSearchResult: Codable, Hashable, Sendable {
    struct Exercise: Codable, Hashable, Sendable, Identifiable {
        var name: String
        var photo: String?
        var load: MuscuLastLoad?
        var id: String { name }
    }

    var exercises: [Exercise]
}

/// `GET /api/muscu/workouts?day=`: the day's workouts the Coach logged itself, which a session can complete.
struct MuscuDayWorkouts: Codable, Hashable, Sendable {
    struct Workout: Codable, Hashable, Sendable, Identifiable {
        var id: Int
        var title: String
        var createdAt: String?
    }

    var workouts: [Workout]
}

struct MuscuFinishedBody: Codable, Equatable, Sendable {
    struct Exercise: Codable, Equatable, Sendable {
        var name: String
        var base: String
        var reps: Int
        var kg: Double?
    }

    struct DoneSet: Codable, Equatable, Sendable {
        /// nil for an exercise added during the session, outside the planned blocks.
        var block: Int?
        var exercises: [Exercise]

        init(block: Int?, exercises: [Exercise]) {
            self.block = block
            self.exercises = exercises
        }

        private enum CodingKeys: String, CodingKey { case block, exercises }

        // The gateway reads a missing block as block A: an added exercise must say `null`.
        func encode(to encoder: any Encoder) throws {
            var c = encoder.container(keyedBy: CodingKeys.self)
            try c.encode(block, forKey: .block)
            try c.encode(exercises, forKey: .exercises)
        }
    }

    var runId: String
    var sessionId: Int
    var day: String
    var seconds: Int
    var sets: [DoneSet]
    /// A workout of the same day to complete instead of logging a second one.
    var into: Int?
}

struct MuscuLogged: Codable, Sendable {
    var workoutId: Int
    var title: String
    var detail: String
}

// MARK: - A run of a session

/// One session as it is being done, saved after every action so a relaunch resumes it. Blocks are done in any order:
/// `current` is the block on screen, the real order comes from the log. Mirrors the chrono's `session.js`.
struct MuscuRun: Codable, Equatable, Sendable {
    static let version = 1
    /// A run left open this long is a forgotten session, not one to resume.
    static let maxAge: TimeInterval = 4 * 3600

    struct Value: Codable, Equatable, Sendable {
        var reps: Int
        var kg: Double?
    }

    struct LoggedSet: Codable, Equatable, Sendable {
        var block: Int
        var at: Date
        var exercises: [MuscuFinishedBody.Exercise]
        /// A set of a superset told to the Coach one exercise at a time: the others are still to lift.
        var open: Bool?
    }

    enum RestKind: String, Codable, Sendable { case set, block }

    struct Rest: Codable, Equatable, Sendable {
        var until: Date
        var total: Int
        var kind: RestKind
    }

    var v = MuscuRun.version
    /// Sent with the finished session: sending it again rewrites the same workout.
    var id: String
    var sessionId: Int
    var blockCount: Int
    var startedAt: Date
    var endedAt: Date?
    var current = 0
    var done: [Int]
    var skipped: [Int]
    /// Replacement of an exercise, by `exerciseKey`.
    var swaps: [String: String] = [:]
    var values: [String: Value] = [:]
    var log: [LoggedSet] = []
    var rest: Rest?
    /// The gateway logged it for the Coach.
    var uploaded = false
    /// Exercises added during the session, outside the session's blocks: block `blockCount + i` is `added[i]` alone.
    /// Optional, like the fields below, so a run saved by an earlier version still resumes.
    var added: [MuscuExercise]?
    /// Photos of exercises picked from the catalog search, which the session's own photos don't have.
    var photos: [String: String]?

    static func exerciseKey(_ block: Int, _ exercise: Int) -> String { "\(block).\(exercise)" }

    init(session: MuscuSession, loads: MuscuLoads, now: Date, id: String = UUID().uuidString) {
        self.id = id
        sessionId = session.id
        blockCount = session.blocks.count
        startedAt = now
        done = Array(repeating: 0, count: session.blocks.count)
        skipped = Array(repeating: 0, count: session.blocks.count)
        for (bi, block) in session.blocks.enumerated() {
            for (ei, exercise) in block.exercises.enumerated() {
                values[Self.exerciseKey(bi, ei)] = Value(reps: exercise.reps, kg: loads.kg(for: exercise.name))
            }
        }
    }

    var isFinished: Bool { endedAt != nil }

    /// An exercise of a block as it stands in this run: replacement applied, current reps and load.
    struct LiveExercise: Equatable, Identifiable, Sendable {
        var key: String
        var index: Int
        var base: MuscuExercise
        var name: String
        var reps: Int
        var kg: Double?
        /// Once swapped, the original machine is the first way back.
        var alts: [String]
        var id: String { key }
        var swapped: Bool { name != base.name }
    }

    /// The session's blocks, then one block per exercise added during the run.
    func blocks(in session: MuscuSession) -> [MuscuBlock] {
        session.blocks + (added ?? []).map { MuscuBlock(exercises: [$0]) }
    }

    func isAdded(_ block: Int) -> Bool { block >= blockCount }

    func exercises(of block: Int, in session: MuscuSession) -> [LiveExercise] {
        let all = blocks(in: session)
        guard all.indices.contains(block) else { return [] }
        return all[block].exercises.enumerated().map { ei, base in
            let key = Self.exerciseKey(block, ei)
            let name = swaps[key] ?? base.name
            let value = values[key] ?? Value(reps: base.reps, kg: nil)
            let alts = name != base.name ? [base.name] + base.alts.filter { $0 != name } : base.alts
            return LiveExercise(key: key, index: ei, base: base, name: name, reps: value.reps, kg: value.kg, alts: alts)
        }
    }

    /// What is left to lift in the set on screen: fewer than the block's exercises once the Coach noted some of them.
    func pending(of block: Int, in session: MuscuSession) -> [LiveExercise] {
        let live = exercises(of: block, in: session)
        guard let open = openSet(of: block) else { return live }
        let lifted = Set(log[open].exercises.map(\.base))
        return live.filter { !lifted.contains($0.base.name) }
    }

    /// What the set on screen already has for an exercise, noted by the Coach.
    func noted(_ exercise: LiveExercise, of block: Int) -> MuscuFinishedBody.Exercise? {
        openSet(of: block).flatMap { log[$0].exercises.first { $0.base == exercise.base.name } }
    }

    private func openSet(of block: Int) -> Int? { log.firstIndex { $0.block == block && $0.open == true } }

    func setsLeft(_ block: Int, in session: MuscuSession) -> Int {
        guard done.indices.contains(block) else { return 0 }
        return session.sets - done[block] - skipped[block]
    }

    func isFinished(block: Int, in session: MuscuSession) -> Bool { setsLeft(block, in: session) <= 0 }
    /// 1-based number of the set on screen in its block.
    func setNumber(_ block: Int) -> Int { done[block] + skipped[block] + 1 }
    var setsDone: Int { done.reduce(0, +) }
    /// Planned sets, the added exercises' included.
    func setsTotal(in session: MuscuSession) -> Int { session.sets * blocks(in: session).count }

    /// Blocks still to do besides the one on screen, in the planned order, added ones last.
    func remainingBlocks(in session: MuscuSession) -> [Int] {
        blocks(in: session).indices.filter { $0 != current && !isFinished(block: $0, in: session) }
    }

    /// Every set is done or skipped: the run waits for « Finish », so an exercise can still be added.
    func allDone(in session: MuscuSession) -> Bool {
        isFinished(block: current, in: session) && remainingBlocks(in: session).isEmpty
    }

    /// Blocks in the order they were really done (first set logged).
    var realOrder: [Int] {
        var seen: [Int] = []
        for entry in log where !seen.contains(entry.block) { seen.append(entry.block) }
        return seen
    }

    func restLeft(at now: Date) -> TimeInterval {
        guard let rest else { return 0 }
        return max(0, rest.until.timeIntervalSince(now))
    }

    /// The sets logged for a block, in order.
    func loggedSets(of block: Int) -> [LoggedSet] { log.filter { $0.block == block } }

    /// Exercises lifted without a load (forgotten on the spot), in the order first done.
    var exercisesWithoutLoad: [String] {
        var names: [String] = []
        for set in log {
            for exercise in set.exercises where exercise.kg == nil && !names.contains(exercise.name) { names.append(exercise.name) }
        }
        return names
    }

    // MARK: Actions

    /// Logs the set on screen with its reps and loads, remembers the loads for next time, starts the rest.
    mutating func completeSet(in session: MuscuSession, loads: inout MuscuLoads, now: Date) {
        let block = current
        guard !isFinished(block: block, in: session) else { return }
        let lifted = pending(of: block, in: session).map {
            MuscuFinishedBody.Exercise(name: $0.name, base: $0.base.name, reps: $0.reps, kg: $0.kg)
        }
        for exercise in lifted { note(exercise, block: block, in: session, now: now) }
        for exercise in lifted {
            if let kg = exercise.kg { loads.remember(exercise.name, kg: kg) }
        }
        advance(in: session, now: now, rest: true)
    }

    /// "Skip": the set on screen is dropped, not logged, and the next one starts without rest.
    mutating func skipSet(in session: MuscuSession, now: Date) {
        guard !isFinished(block: current, in: session) else { return }
        if let open = openSet(of: current) { log[open].open = nil }
        skipped[current] += 1
        rest = nil
        advance(in: session, now: now, rest: false)
    }

    /// Puts one lifted exercise in the block's first set that lacks it, or in a new one. The set counts once it is whole.
    private mutating func note(_ exercise: MuscuFinishedBody.Exercise, block: Int, in session: MuscuSession, now: Date) {
        let order = blocks(in: session)[block].exercises.map(\.name)
        let waiting = log.firstIndex { set in
            set.block == block && set.open == true && !set.exercises.contains { $0.base == exercise.base }
        }
        let index: Int
        if let waiting {
            index = waiting
            log[index].exercises.append(exercise)
            log[index].exercises.sort { (order.firstIndex(of: $0.base) ?? 0) < (order.firstIndex(of: $1.base) ?? 0) }
            log[index].at = now
        } else {
            log.append(LoggedSet(block: block, at: now, exercises: [exercise]))
            index = log.count - 1
        }
        if isWhole(log[index], in: session) {
            log[index].open = nil
            done[block] += 1
        } else {
            log[index].open = true
        }
    }

    private func isWhole(_ set: LoggedSet, in session: MuscuSession) -> Bool {
        let lifted = Set(set.exercises.map(\.base))
        return blocks(in: session)[set.block].exercises.allSatisfy { lifted.contains($0.name) }
    }

    // MARK: Told in the Coach's chat

    /// Sets the user told the Coach, for one exercise.
    struct Told: Equatable, Sendable {
        var name: String
        /// The planned exercise it was done in place of.
        var insteadOf: String?
        var sets: [Value]
        /// These are all the sets of the exercise: those noted before are dropped.
        var replace = false
    }

    /// Notes sets told in the chat. The exercise is found by its name on screen, its planned name or a replacement;
    /// any other is added outside the session. The screen moves to it, or on to what is left once its block is done.
    mutating func tell(_ told: Told, in session: MuscuSession, loads: inout MuscuLoads, now: Date) {
        let name = Self.cleanName(told.name)
        guard !name.isEmpty else { return }
        var spot = find(name, in: session)
        if let planned = told.insteadOf, let taken = find(planned, in: session) { spot = taken }
        if let spot {
            let live = exercises(of: spot.block, in: session)[spot.exercise]
            if MuscuLoads.fold(live.name) != MuscuLoads.fold(name) {
                let known = ([live.base.name] + live.alts).first { MuscuLoads.fold($0) == MuscuLoads.fold(name) }
                replaceExercise(block: spot.block, exercise: spot.exercise, with: known ?? name, in: session, loads: loads)
            }
        } else {
            guard !told.sets.isEmpty else { return }
            let before = current
            addExercise(name, in: session, loads: loads)
            spot = (done.count - 1, 0)
            current = before
        }
        guard let spot else { return }
        let live = exercises(of: spot.block, in: session)[spot.exercise]
        if told.replace { forget(live.base.name, block: spot.block, in: session) }
        for set in told.sets {
            let kg = set.kg.map { min(500, max(0, ($0 * 100).rounded() / 100)) }
            note(MuscuFinishedBody.Exercise(name: live.name, base: live.base.name, reps: min(100, max(1, set.reps)), kg: kg),
                 block: spot.block, in: session, now: now)
            if let kg {
                values[live.key]?.kg = kg
                loads.remember(live.name, kg: kg)
            }
        }
        // An exercise added by mistake then emptied is not one to do.
        if isAdded(spot.block), loggedSets(of: spot.block).isEmpty { skipped[spot.block] = session.sets }
        if !isFinished(block: spot.block, in: session) {
            current = spot.block
        } else if isFinished(block: current, in: session), let next = remainingBlocks(in: session).first {
            current = next
        }
    }

    private func find(_ name: String, in session: MuscuSession) -> (block: Int, exercise: Int)? {
        let wanted = MuscuLoads.fold(name)
        // The same machine may be planned in two blocks: the one still to do first.
        let order = blocks(in: session).indices.sorted {
            (isFinished(block: $0, in: session) ? 1 : 0, $0) < (isFinished(block: $1, in: session) ? 1 : 0, $1)
        }
        let matches: [(LiveExercise) -> Bool] = [
            { MuscuLoads.fold($0.name) == wanted },
            { MuscuLoads.fold($0.base.name) == wanted },
            { $0.alts.contains { MuscuLoads.fold($0) == wanted } },
        ]
        for match in matches {
            for block in order {
                if let found = exercises(of: block, in: session).first(where: match) { return (block, found.index) }
            }
        }
        return nil
    }

    /// Drops every set of an exercise; the sets of a superset it leaves short are to complete again.
    private mutating func forget(_ base: String, block: Int, in session: MuscuSession) {
        for index in log.indices.reversed() where log[index].block == block && log[index].exercises.contains(where: { $0.base == base }) {
            let whole = isWhole(log[index], in: session)
            log[index].exercises.removeAll { $0.base == base }
            if whole { done[block] -= 1 }
            if log[index].exercises.isEmpty { log.remove(at: index) } else if whole { log[index].open = true }
        }
    }

    /// Another block now; the one left keeps its sets and stays in the remaining blocks.
    mutating func switchBlock(to block: Int) {
        guard done.indices.contains(block) else { return }
        current = block
        rest = nil
    }

    /// Replaces one exercise of a block for the rest of the session; its own last load is prefilled.
    mutating func replaceExercise(block: Int, exercise: Int, with name: String, in session: MuscuSession, loads: MuscuLoads, photo: String? = nil) {
        let all = blocks(in: session)
        guard all.indices.contains(block), all[block].exercises.indices.contains(exercise) else { return }
        let key = Self.exerciseKey(block, exercise)
        let base = all[block].exercises[exercise]
        let clean = Self.cleanName(name)
        guard !clean.isEmpty else { return }
        if clean == base.name { swaps[key] = nil } else { swaps[key] = clean }
        values[key] = Value(reps: values[key]?.reps ?? base.reps, kg: loads.kg(for: clean))
        if let photo { photos = (photos ?? [:]).merging([clean: photo]) { _, new in new } }
    }

    /// An exercise outside the session, done for the session's number of sets; it becomes the one on screen.
    mutating func addExercise(_ name: String, in session: MuscuSession, loads: MuscuLoads, photo: String? = nil) {
        let clean = Self.cleanName(name)
        guard !clean.isEmpty else { return }
        let reps = session.blocks.first?.exercises.first?.reps ?? 10
        added = (added ?? []) + [MuscuExercise(name: clean, reps: reps, alts: [])]
        done.append(0)
        skipped.append(0)
        let block = done.count - 1
        values[Self.exerciseKey(block, 0)] = Value(reps: reps, kg: loads.kg(for: clean))
        if let photo { photos = (photos ?? [:]).merging([clean: photo]) { _, new in new } }
        current = block
    }

    /// A load forgotten during the session, given on the recap: every set of that exercise lifted without one.
    mutating func fillMissingKg(_ kg: Double, for name: String) {
        let value = min(500, max(0, (kg * 100).rounded() / 100))
        for si in log.indices {
            for ei in log[si].exercises.indices where log[si].exercises[ei].name == name && log[si].exercises[ei].kg == nil {
                log[si].exercises[ei].kg = value
            }
        }
        uploaded = false
    }

    mutating func setReps(_ reps: Int, key: String) {
        values[key]?.reps = min(100, max(1, reps))
    }

    mutating func setKg(_ kg: Double?, key: String) {
        values[key]?.kg = kg.map { min(500, max(0, ($0 * 100).rounded() / 100)) }
    }

    mutating func addRest(seconds: Int) {
        guard var rest else { return }
        rest.until.addTimeInterval(TimeInterval(seconds))
        rest.total += seconds
        self.rest = rest
    }

    mutating func endRest() { rest = nil }

    /// A rest without « Set done »: the set itself is told to the Coach.
    mutating func startRest(in session: MuscuSession, now: Date) {
        rest = Rest(until: now.addingTimeInterval(TimeInterval(session.rest)), total: session.rest, kind: .set)
    }

    mutating func finish(now: Date) {
        endedAt = now
        rest = nil
    }

    /// After a set: rest before the next set of the block, or move on to the next block (longer rest). After the last
    /// one the run stays open: « Finish » ends it, or an added exercise goes on.
    private mutating func advance(in session: MuscuSession, now: Date, rest withRest: Bool) {
        if !isFinished(block: current, in: session) {
            if withRest { rest = Rest(until: now.addingTimeInterval(TimeInterval(session.rest)), total: session.rest, kind: .set) }
            return
        }
        guard let next = remainingBlocks(in: session).first else {
            rest = nil
            return
        }
        current = next
        if withRest { rest = Rest(until: now.addingTimeInterval(TimeInterval(session.restBlock)), total: session.restBlock, kind: .block) }
    }

    static func cleanName(_ name: String) -> String {
        String(name.trimmingCharacters(in: .whitespacesAndNewlines).prefix(60))
    }

    // MARK: Restore and send

    /// The saved run if it still belongs to a known session. One left open too long was forgotten: with sets logged it
    /// ends at its last set, for its recap to be saved; without any, it is dropped.
    static func restore(_ data: Data?, sessions: [MuscuSession], now: Date) -> MuscuRun? {
        guard let data, var run = try? JSONDecoder().decode(MuscuRun.self, from: data), run.v == version else { return nil }
        guard let session = sessions.first(where: { $0.id == run.sessionId }), session.blocks.count == run.blockCount else { return nil }
        guard run.done.count == run.blockCount + (run.added?.count ?? 0), run.skipped.count == run.done.count else { return nil }
        if run.endedAt == nil, now.timeIntervalSince(run.startedAt) > maxAge {
            guard let last = run.log.last else { return nil }
            run.finish(now: last.at)
        }
        // A rest that ran out while the app was closed is over.
        if let rest = run.rest, rest.until <= now { run.rest = nil }
        return run
    }

    func finishedBody(calendar: Calendar = .current, into workout: Int? = nil) -> MuscuFinishedBody {
        let day = calendar.dateComponents([.year, .month, .day], from: startedAt)
        let end = endedAt ?? startedAt
        return MuscuFinishedBody(
            runId: id,
            sessionId: sessionId,
            day: String(format: "%04d-%02d-%02d", day.year ?? 0, day.month ?? 0, day.day ?? 0),
            seconds: max(0, Int(end.timeIntervalSince(startedAt).rounded())),
            sets: log.map { MuscuFinishedBody.DoneSet(block: isAdded($0.block) ? nil : $0.block, exercises: $0.exercises) },
            into: workout)
    }

    /// "Block B · set 2/3", or the exercise's name when the block has only that one.
    func stepLabel(in session: MuscuSession) -> String {
        let set = min(setNumber(current), session.sets)
        let live = exercises(of: current, in: session)
        if live.count == 1, let name = live.first?.name {
            return String(localized: "\(name) · set \(set)/\(session.sets)")
        }
        return String(localized: "Block \(MuscuFormat.letter(current)) · set \(set)/\(session.sets)")
    }

    /// What « Set done » logs, shown beside the button outside the Muscu screen: "8 × 60 kg", or each exercise of a
    /// superset by name.
    func liftLabel(in session: MuscuSession, locale: Locale = .current) -> String {
        let live = pending(of: current, in: session)
        return live.map { exercise in
            let lift = exercise.kg.map { "\(exercise.reps) × \(MuscuFormat.kg($0, locale: locale)) kg" }
                ?? String(localized: "\(exercise.reps) reps")
            return exercises(of: current, in: session).count == 1 ? lift : "\(exercise.name) \(lift)"
        }
        .joined(separator: " · ")
    }

    /// The set on screen for the watch: its tiles, where it stands and what comes after it. Nil once every set is done.
    func watchRun(in session: MuscuSession, equipment: [String: String], locale: Locale = .current) -> MuscuRestLink.Run? {
        guard !allDone(in: session) else { return nil }
        let set = min(setNumber(current), session.sets)
        let after: String
        if set < session.sets {
            after = String(localized: "Rest \(MuscuFormat.clock(session.rest))")
        } else if let next = remainingBlocks(in: session).first {
            after = String(localized: "Block change \(MuscuFormat.clock(session.restBlock)) · \(title(of: next, in: session))")
        } else {
            after = String(localized: "End of the session")
        }
        let lifts = pending(of: current, in: session).map {
            MuscuRestLink.Lift(key: $0.key, name: $0.name, reps: $0.reps, kg: $0.kg, equipment: equipment[$0.name].flatMap(MuscuFormat.equipment))
        }
        return MuscuRestLink.Run(step: stepLabel(in: session), lift: liftLabel(in: session, locale: locale), lifts: lifts, set: set,
                                 sets: session.sets, startedAt: startedAt, after: after)
    }

    /// The watch's « Set done »: its tiles replace the planned reps and loads of the block on screen, then the set is logged.
    mutating func completeSet(in session: MuscuSession, done: [MuscuRestLink.Done], loads: inout MuscuLoads, now: Date) {
        let keys = Set(pending(of: current, in: session).map(\.key))
        for lifted in done where keys.contains(lifted.key) {
            setReps(lifted.reps, key: lifted.key)
            if let kg = lifted.kg { setKg(kg, key: lifted.key) }
        }
        completeSet(in: session, loads: &loads, now: now)
    }

    /// Name of what is on screen: the exercise of a one-exercise block, else the block's letter.
    func title(of block: Int, in session: MuscuSession) -> String {
        let live = exercises(of: block, in: session)
        if live.count == 1, let only = live.first { return only.name }
        return String(localized: "Block \(MuscuFormat.letter(block))")
    }
}

// MARK: - Updating the session type

/// What this run did differently from its session, each change the user can keep for next time.
struct MuscuTypeChange: Equatable, Hashable, Identifiable, Sendable {
    enum Kind: Equatable, Hashable, Sendable {
        /// The exercise of a block was replaced and the replacement lifted.
        case swap(block: Int, exercise: Int, from: String, to: String)
        /// The blocks were done in another order than planned (planned block indexes, in the new order).
        case order([Int])
        /// An exercise added during the session, with its reps.
        case added(name: String, reps: Int)
    }

    var kind: Kind
    var id: String {
        switch kind {
        case let .swap(block, exercise, _, _): "swap.\(block).\(exercise)"
        case .order: "order"
        case let .added(name, _): "added.\(name)"
        }
    }

    static func changes(of run: MuscuRun, in session: MuscuSession) -> [MuscuTypeChange] {
        var out: [MuscuTypeChange] = []
        let lifted = Set(run.log.flatMap { $0.exercises.map(\.name) })
        for (bi, block) in session.blocks.enumerated() {
            for ei in block.exercises.indices {
                guard let name = run.swaps[MuscuRun.exerciseKey(bi, ei)], lifted.contains(name) else { continue }
                out.append(MuscuTypeChange(kind: .swap(block: bi, exercise: ei, from: block.exercises[ei].name, to: name)))
            }
        }
        let planned = run.realOrder.filter { !run.isAdded($0) }
        if planned != planned.sorted() {
            let rest = session.blocks.indices.filter { !planned.contains($0) }
            out.append(MuscuTypeChange(kind: .order(planned + rest)))
        }
        for (i, exercise) in (run.added ?? []).enumerated() {
            let block = run.blockCount + i
            guard !run.loggedSets(of: block).isEmpty else { continue }
            let reps = run.exercises(of: block, in: session).first?.reps ?? exercise.reps
            out.append(MuscuTypeChange(kind: .added(name: exercise.name, reps: reps)))
        }
        return out
    }

    /// The session's blocks with the kept changes: a replacement takes the exercise's place and the original becomes
    /// its first alternative; notes, reps and other alternatives stay.
    static func blocks(of session: MuscuSession, keeping kept: [MuscuTypeChange]) -> [MuscuBlock] {
        var blocks = session.blocks
        for change in kept {
            guard case let .swap(bi, ei, from, to) = change.kind,
                  blocks.indices.contains(bi), blocks[bi].exercises.indices.contains(ei) else { continue }
            var exercise = blocks[bi].exercises[ei]
            exercise.name = to
            exercise.alts = [from] + exercise.alts.filter { $0 != to && $0 != from }
            blocks[bi].exercises[ei] = exercise
        }
        for change in kept {
            guard case let .order(order) = change.kind, Set(order) == Set(blocks.indices), order.count == blocks.count else { continue }
            blocks = order.map { blocks[$0] }
        }
        for change in kept {
            guard case let .added(name, reps) = change.kind else { continue }
            blocks.append(MuscuBlock(exercises: [MuscuExercise(name: name, reps: reps, alts: [])]))
        }
        return blocks
    }

    /// The session as the Coach stores it, with the kept changes: what it is asked to save.
    static func target(of session: MuscuSession, keeping kept: [MuscuTypeChange]) -> String {
        struct Target: Encodable {
            var id: Int
            var name: String
            var blocks: [MuscuBlock]
            var sets: Int
            var rest: Int
            var restBlock: Int
            var rir: Int?
            var days: [Int]
        }
        let target = Target(id: session.id, name: session.name, blocks: blocks(of: session, keeping: kept), sets: session.sets,
                            rest: session.rest, restBlock: session.restBlock, rir: session.rir, days: session.days)
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.sortedKeys, .withoutEscapingSlashes]
        return (try? encoder.encode(target)).flatMap { String(data: $0, encoding: .utf8) } ?? "{}"
    }

    /// One line per change, as the screen and the message to the Coach say it.
    func label(in session: MuscuSession) -> String {
        switch kind {
        case let .swap(_, _, from, to):
            return String(localized: "\(to) instead of \(from)")
        case let .order(order):
            let names = order.map { bi in
                let exercises = session.blocks[bi].exercises
                return exercises.count == 1 ? exercises[0].name : String(localized: "Block \(MuscuFormat.letter(bi))")
            }
            return String(localized: "New order: \(names.joined(separator: ", "))")
        case let .added(name, reps):
            return String(localized: "Add \(name) (\(reps) reps)")
        }
    }

    /// The message sent to the Coach: the changes, then the whole session as it should be saved.
    static func message(for session: MuscuSession, keeping kept: [MuscuTypeChange]) -> String {
        let lines = kept.map { "- \($0.label(in: session))" }.joined(separator: "\n")
        let intro = String(localized: "Update the session type « \(session.name) » (id \(session.id)) with these changes:")
        let outro = String(localized: "The whole session as it should be saved (reps, alternatives and notes kept):")
        return "\(intro)\n\(lines)\n\n\(outro)\n```json\n\(target(of: session, keeping: kept))\n```"
    }
}

// MARK: - Session choice and last loads

enum MuscuPlan {
    /// ISO weekday, 1 = Monday.
    static func isoWeekday(_ date: Date, calendar: Calendar = .current) -> Int {
        (calendar.component(.weekday, from: date) + 5) % 7 + 1
    }

    /// The session planned on this weekday, else the one picked last time, else the newest.
    static func pick(_ sessions: [MuscuSession], date: Date, lastId: Int?, calendar: Calendar = .current) -> MuscuSession? {
        let day = isoWeekday(date, calendar: calendar)
        return sessions.first { $0.days.contains(day) } ?? sessions.first { $0.id == lastId } ?? sessions.first
    }

    static func isPlanned(_ session: MuscuSession, on date: Date, calendar: Calendar = .current) -> Bool {
        session.days.contains(isoWeekday(date, calendar: calendar))
    }
}

/// Last load per exercise, by folded name: the gateway's (sessions logged) under the ones lifted on this iPhone.
struct MuscuLoads: Codable, Equatable, Sendable {
    private(set) var kgs: [String: Double] = [:]

    init(gateway: [String: MuscuLastLoad] = [:], local: MuscuLoads? = nil) {
        for (name, load) in gateway { if let kg = load.kg { kgs[Self.fold(name)] = kg } }
        if let local { kgs.merge(local.kgs) { _, mine in mine } }
    }

    static func fold(_ name: String) -> String {
        name.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: Locale(identifier: "fr_FR"))
            .trimmingCharacters(in: .whitespacesAndNewlines)
    }

    func kg(for name: String) -> Double? { kgs[Self.fold(name)] }
    mutating func remember(_ name: String, kg: Double) { kgs[Self.fold(name)] = kg }
}

/// A rest started from the Coach's chat with no session under way: the session is then improvised in the chat.
struct MuscuFreeRest: Codable, Equatable, Sendable {
    static let choices = [60, 90, 120, 180]

    var until: Date
    var total: Int

    init(seconds: Int, now: Date) {
        until = now.addingTimeInterval(TimeInterval(seconds))
        total = seconds
    }

    mutating func extend(by seconds: Int) {
        until.addTimeInterval(TimeInterval(seconds))
        total += seconds
    }

    func isOver(at date: Date) -> Bool { until <= date }
}

enum MuscuFormat {
    static func letter(_ block: Int) -> String { String(Character(UnicodeScalar(UInt8(65 + max(0, min(block, 25)))))) }

    /// 42.5 (42,5 in French); 40.
    static func kg(_ kg: Double, locale: Locale = .current) -> String {
        let rounded = (kg * 100).rounded() / 100
        let text = rounded == rounded.rounded() ? String(Int(rounded)) : String(rounded)
        return text.replacingOccurrences(of: ".", with: locale.decimalSeparator ?? ".")
    }

    /// "3 × 10 · 73 kg"; "3 × 10" with no load known.
    static func lift(sets: Int, reps: Int, kg: Double?, locale: Locale = .current) -> String {
        let volume = "\(sets) × \(reps)"
        return kg.map { "\(volume) · \(self.kg($0, locale: locale)) kg" } ?? volume
    }

    /// The gateway's equipment code in words; nil for a code this app does not know.
    static func equipment(_ code: String) -> String? {
        switch code {
        case "machine": String(localized: "Machine")
        case "dumbbells": String(localized: "Dumbbells")
        case "barbell": String(localized: "Barbell")
        case "kettlebell": String(localized: "Kettlebell")
        case "cable": String(localized: "Cable")
        case "bodyweight": String(localized: "Bodyweight")
        default: nil
        }
    }

    /// 1:15, 2:00.
    static func clock(_ seconds: Int) -> String {
        let s = max(0, seconds)
        let h = s / 3600
        let m = (s % 3600) / 60
        let rest = String(format: "%02d", s % 60)
        return h > 0 ? "\(h):\(String(format: "%02d", m)):\(rest)" : "\(m):\(rest)"
    }

    /// "4 blocks × 3 sets · rest 1:15 / 2:00 · 2 reps in reserve".
    static func summary(_ session: MuscuSession) -> String {
        let blocks = String(localized: "\(session.blocks.count) blocks")
        let sets = String(localized: "\(session.sets) sets")
        var parts = ["\(blocks) × \(sets)",
                     String(localized: "rest \(clock(session.rest)) / \(clock(session.restBlock))")]
        if let rir = session.rir { parts.append(String(localized: "\(rir) reps in reserve")) }
        return parts.joined(separator: " · ")
    }
}
