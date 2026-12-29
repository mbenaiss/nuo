import Foundation

/// The run under way as the Coach reads it (`muscu_session`) and fills it in (`muscu_log`) from the chat. The iPhone
/// keeps the only copy: a set told in the chat and one ticked on the Muscu screen land in the same run.
enum MuscuChat {
    /// The gateway takes no more sets than that in one session.
    static let maxSets = 100

    /// What `muscu_log` asks.
    struct Log: Equatable, Sendable {
        var sessionId: Int?
        var startedAt: Date?
        var told: [MuscuRun.Told] = []
        var rest = false
        var finish = false
    }

    static func parse(_ args: DeviceToolArgs, now: Date, timeZone: TimeZone = .current) throws -> Log {
        var log = Log()
        if args.has("session_id") {
            guard let id = args.number("session_id"), id == id.rounded(), abs(id) < 1e9 else { throw DeviceToolError("session_id invalide : prends l'id que donne muscu_session.") }
            log.sessionId = Int(id)
        }
        if let started = try DeviceToolDate.require(args, "started_at", timeZone: timeZone) {
            guard !started.dayOnly, started.date <= now, now.timeIntervalSince(started.date) < MuscuRun.maxAge else {
                throw DeviceToolError("started_at doit être une heure passée, il y a moins de 4 heures.")
            }
            log.startedAt = started.date
        }
        if args.has("exercises") {
            guard case let .array(items) = args.raw["exercises"] else { throw DeviceToolError("exercises doit être une liste.") }
            log.told = try items.map(told)
        }
        guard log.told.reduce(0, { $0 + $1.sets.count }) <= maxSets else { throw DeviceToolError("Trop de séries d'un coup (\(maxSets) au plus).") }
        log.rest = args.bool("rest") ?? false
        log.finish = args.bool("finish") ?? false
        return log
    }

    private static func told(_ item: JSONValue) throws -> MuscuRun.Told {
        guard case let .object(raw) = item else { throw DeviceToolError("Chaque exercice est un objet {name, sets: [{reps, kg}]}.") }
        let args = DeviceToolArgs(raw)
        guard let name = args.string("name") else { throw DeviceToolError("Il manque name, le nom de l'exercice.") }
        let replace = args.bool("replace") ?? false
        guard case let .array(sets)? = raw["sets"], replace || !sets.isEmpty else {
            throw DeviceToolError("Il manque les séries de « \(name) » : sets: [{reps, kg}], une entrée par série.")
        }
        let values = try sets.map { set -> MuscuRun.Value in
            guard case let .object(o) = set, let reps = DeviceToolArgs(o).number("reps"), (1...100).contains(reps) else {
                throw DeviceToolError("Chaque série de « \(name) » a besoin de reps, entre 1 et 100.")
            }
            let set = DeviceToolArgs(o)
            if set.has("kg") {
                guard let kg = set.number("kg"), (0...500).contains(kg) else { throw DeviceToolError("Charge invalide pour « \(name) » : kg entre 0 et 500.") }
                return MuscuRun.Value(reps: Int(reps.rounded()), kg: kg)
            }
            return MuscuRun.Value(reps: Int(reps.rounded()), kg: nil)
        }
        return MuscuRun.Told(name: name, insteadOf: args.string("instead_of"), sets: values, replace: replace)
    }

    // MARK: What the Coach reads

    static func describe(_ run: MuscuRun, in session: MuscuSession, now: Date, timeZone: TimeZone = .current) -> JSONValue {
        let state = !run.isFinished ? "under_way" : run.uploaded ? "saved" : "finished_not_saved"
        let minutes = max(0, (run.endedAt ?? now).timeIntervalSince(run.startedAt) / 60).rounded()
        let restLeft = run.restLeft(at: now).rounded(.up)
        let blocks = run.blocks(in: session).indices.map { describe(block: $0, of: run, in: session) }
        return .fields([
            "state": .string(state),
            "session": reference(session),
            "startedAt": .string(DeviceToolDate.format(run.startedAt, timeZone: timeZone)),
            "minutes": .number(minutes),
            "setsDone": number(run.setsDone),
            "setsPlanned": number(run.setsTotal(in: session)),
            "restSecondsLeft": restLeft > 0 ? .number(restLeft) : nil,
            "blocks": .array(blocks),
        ])
    }

    private static func describe(block: Int, of run: MuscuRun, in session: MuscuSession) -> JSONValue {
        let finished = run.isFinished || run.isFinished(block: block, in: session)
        let lifted = run.loggedSets(of: block).flatMap(\.exercises)
        let exercises = run.exercises(of: block, in: session).map { exercise -> JSONValue in
            let done = lifted.filter { $0.base == exercise.base.name }.map { describe($0, under: exercise.name) }
            return .fields([
                "name": .string(exercise.name),
                "insteadOf": exercise.swapped ? .string(exercise.base.name) : nil,
                "plannedReps": number(exercise.reps),
                "nextKg": JSONValue.num(exercise.kg),
                "done": .array(done),
            ])
        }
        return .fields([
            "block": .string(run.isAdded(block) ? "added" : MuscuFormat.letter(block)),
            "onScreen": block == run.current && !finished ? .bool(true) : nil,
            "setsDone": number(run.done[block]),
            "setsLeft": number(max(0, run.setsLeft(block, in: session))),
            "exercises": .array(exercises),
        ])
    }

    /// The name only when it is not the exercise's current one: replaced halfway through the session.
    private static func describe(_ lifted: MuscuFinishedBody.Exercise, under name: String) -> JSONValue {
        .fields([
            "name": lifted.name == name ? nil : .string(lifted.name),
            "reps": number(lifted.reps),
            "kg": JSONValue.num(lifted.kg),
        ])
    }

    /// No session under way: the one the Muscu screen would start, and the others.
    static func describe(next session: MuscuSession?, all sessions: [MuscuSession], loads: MuscuLoads, saved: MuscuRun? = nil,
                         timeZone: TimeZone = .current) -> JSONValue {
        let lastSaved = saved.map { run -> JSONValue in
            .fields([
                "id": number(run.sessionId),
                "name": JSONValue.str(sessions.first { $0.id == run.sessionId }?.name),
                "startedAt": .string(DeviceToolDate.format(run.startedAt, timeZone: timeZone)),
            ])
        }
        return .fields([
            "state": .string("not_started"),
            "lastSaved": lastSaved,
            "next": session.map { plan($0, loads: loads) },
            "sessions": .array(sessions.map(reference)),
        ])
    }

    private static func plan(_ session: MuscuSession, loads: MuscuLoads) -> JSONValue {
        let blocks = session.blocks.enumerated().map { bi, block -> JSONValue in
            let exercises = block.exercises.map { exercise -> JSONValue in
                .fields([
                    "name": .string(exercise.name),
                    "plannedReps": number(exercise.reps),
                    "lastKg": JSONValue.num(loads.kg(for: exercise.name)),
                ])
            }
            return .fields(["block": .string(MuscuFormat.letter(bi)), "exercises": .array(exercises)])
        }
        return .fields([
            "id": number(session.id),
            "name": .string(session.name),
            "sets": number(session.sets),
            "blocks": .array(blocks),
        ])
    }

    private static func reference(_ session: MuscuSession) -> JSONValue {
        .fields(["id": number(session.id), "name": .string(session.name)])
    }

    private static func number(_ value: Int) -> JSONValue { .number(Double(value)) }

    /// The workout the Coach already logged that day for the gym: most likely this session, told in the chat.
    static func likely(_ workouts: [MuscuDayWorkouts.Workout]) -> MuscuDayWorkouts.Workout? {
        workouts.first { MuscuLoads.fold($0.title).contains("muscu") || MuscuLoads.fold($0.title).contains("gym") }
    }
}
