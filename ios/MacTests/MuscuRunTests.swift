import Foundation
import Testing

private var paris: Calendar {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "Europe/Paris")!
    return calendar
}

/// "Upper body" as the Coach saved it: two supersets of Matrix machines, 3 sets, planned on Tuesday.
private let upperBody = MuscuSession(
    id: 101, name: "Upper body", note: "Do the blocks in any order.",
    blocks: [
        MuscuBlock(exercises: [
            MuscuExercise(name: "Chest Press", reps: 10, alts: ["Pec Fly"]),
            MuscuExercise(name: "Seated Row", reps: 10, alts: ["Seated Cable Row"]),
        ]),
        MuscuBlock(exercises: [
            MuscuExercise(name: "Lat Pulldown", reps: 10, alts: ["Cable Lat Pulldown"]),
            MuscuExercise(name: "Lateral Raise", reps: 15, alts: []),
        ]),
    ],
    sets: 3, rest: 75, restBlock: 120, rir: 2, days: [2])

private let legs = MuscuSession(
    id: 102, name: "Legs and core", note: "",
    blocks: [MuscuBlock(exercises: [MuscuExercise(name: "Leg Press", reps: 10, alts: ["Hack Squat"])])],
    sets: 3, rest: 75, restBlock: 120, rir: 2, days: [4])

struct MuscuRunTests {
    /// Tuesday 8 September 2026, 18:45 in Paris.
    private let tuesday = paris.date(from: DateComponents(year: 2026, month: 9, day: 8, hour: 18, minute: 45))!

    @Test func theSessionPlannedTodayOpensElseTheLastOneElseTheNewest() {
        let thursday = tuesday.addingTimeInterval(2 * 86_400)
        let saturday = tuesday.addingTimeInterval(4 * 86_400)
        #expect(MuscuPlan.isoWeekday(tuesday, calendar: paris) == 2)
        #expect(MuscuPlan.pick([legs, upperBody], date: tuesday, lastId: nil, calendar: paris)?.id == 101)
        #expect(MuscuPlan.pick([legs, upperBody], date: thursday, lastId: 101, calendar: paris)?.id == 102)
        #expect(MuscuPlan.pick([legs, upperBody], date: saturday, lastId: 101, calendar: paris)?.id == 101)
        #expect(MuscuPlan.pick([legs, upperBody], date: saturday, lastId: nil, calendar: paris)?.id == 102)
        #expect(MuscuPlan.pick([], date: saturday, lastId: nil, calendar: paris) == nil)
    }

    @Test func aNewRunIsPrefilledWithTheLastLoads() {
        let loads = MuscuLoads(gateway: ["Chest Press": MuscuLastLoad(kg: 30, reps: 10, day: "2026-09-01")])
        let run = MuscuRun(session: upperBody, loads: loads, now: tuesday, id: "run-2026-09-08-1845")
        let first = run.exercises(of: 0, in: upperBody)
        #expect(first.map(\.kg) == [30, nil])
        #expect(first.map(\.reps) == [10, 10])
        #expect(run.stepLabel(in: upperBody) == "Block A · set 1/3")
        let oneMachine = MuscuRun(session: legs, loads: loads, now: tuesday, id: "run-2026-09-10-1830")
        #expect(oneMachine.stepLabel(in: legs) == "Leg Press · set 1/3")
    }

    @Test func aSetRestsWithinTheBlockThenLongerWhenMovingToTheNext() {
        var loads = MuscuLoads()
        var run = MuscuRun(session: upperBody, loads: loads, now: tuesday, id: "run-2026-09-08-1845")
        run.setKg(30, key: "0.0")
        run.completeSet(in: upperBody, loads: &loads, now: tuesday)
        #expect(run.rest == MuscuRun.Rest(until: tuesday.addingTimeInterval(75), total: 75, kind: .set))
        #expect(loads.kg(for: "chest press") == 30)
        run.completeSet(in: upperBody, loads: &loads, now: tuesday.addingTimeInterval(150))
        run.completeSet(in: upperBody, loads: &loads, now: tuesday.addingTimeInterval(300))
        #expect(run.current == 1)
        #expect(run.rest?.kind == .block)
        #expect(run.rest?.total == 120)
        #expect(run.stepLabel(in: upperBody) == "Block B · set 1/3")
    }

    @Test func blocksGoInAnyOrderAndTheLastSetWaitsForFinish() {
        var loads = MuscuLoads()
        var run = MuscuRun(session: upperBody, loads: loads, now: tuesday, id: "run-2026-09-08-1845")
        run.switchBlock(to: 1)
        for i in 0..<3 { run.completeSet(in: upperBody, loads: &loads, now: tuesday.addingTimeInterval(Double(i) * 120)) }
        #expect(run.current == 0)
        run.skipSet(in: upperBody, now: tuesday.addingTimeInterval(400))
        #expect(run.rest == nil)
        run.completeSet(in: upperBody, loads: &loads, now: tuesday.addingTimeInterval(500))
        run.completeSet(in: upperBody, loads: &loads, now: tuesday.addingTimeInterval(1934))
        // An exercise can still be added: only « Finish » ends the session.
        #expect(!run.isFinished)
        #expect(run.allDone(in: upperBody))
        #expect(run.realOrder == [1, 0])
        #expect(run.setsDone == 5)
        #expect(run.rest == nil)
        run.completeSet(in: upperBody, loads: &loads, now: tuesday.addingTimeInterval(2000))
        #expect(run.setsDone == 5)
        run.finish(now: tuesday.addingTimeInterval(2000))
        #expect(run.isFinished)
    }

    @Test func anExerciseAddedOnTheSpotIsSentOutsideTheBlocks() throws {
        var loads = MuscuLoads(gateway: ["Kettlebell triceps extension": MuscuLastLoad(kg: 8, reps: 12, day: "2026-09-01")])
        var run = MuscuRun(session: upperBody, loads: loads, now: tuesday, id: "run-2026-09-08-1845")
        run.completeSet(in: upperBody, loads: &loads, now: tuesday.addingTimeInterval(60))
        run.addExercise("  Kettlebell triceps extension ", in: upperBody, loads: loads, photo: "/api/muscu/photos/kb-triceps-0.jpg")
        #expect(run.current == 2)
        #expect(run.isAdded(2))
        #expect(run.stepLabel(in: upperBody) == "Kettlebell triceps extension · set 1/3")
        #expect(run.exercises(of: 2, in: upperBody).map(\.kg) == [8])
        #expect(run.photos?["Kettlebell triceps extension"] == "/api/muscu/photos/kb-triceps-0.jpg")
        #expect(run.setsTotal(in: upperBody) == 9)
        run.setKg(12, key: "2.0")
        run.completeSet(in: upperBody, loads: &loads, now: tuesday.addingTimeInterval(200))
        #expect(run.rest?.kind == .set)
        #expect(loads.kg(for: "kettlebell triceps extension") == 12)
        run.finish(now: tuesday.addingTimeInterval(1934))
        let body = run.finishedBody(calendar: paris, into: 4821)
        #expect(body.sets.map(\.block) == [0, nil])
        #expect(body.into == 4821)
        let json = try #require(String(data: JSONEncoder().encode(body.sets[1]), encoding: .utf8))
        #expect(json.contains("\"block\":null"))
        // A run saved with an added exercise resumes with it.
        let resumed = MuscuRun.restore(try JSONEncoder().encode(run), sessions: [upperBody], now: tuesday.addingTimeInterval(2000))
        #expect(resumed?.added?.map(\.name) == ["Kettlebell triceps extension"])
    }

    @Test func aRunSavedBeforeAddedExercisesStillResumes() throws {
        var run = MuscuRun(session: upperBody, loads: MuscuLoads(), now: tuesday, id: "run-2026-09-08-1845")
        var loads = MuscuLoads()
        run.completeSet(in: upperBody, loads: &loads, now: tuesday)
        var saved = try #require(JSONSerialization.jsonObject(with: JSONEncoder().encode(run)) as? [String: Any])
        saved.removeValue(forKey: "added")
        saved.removeValue(forKey: "photos")
        let data = try JSONSerialization.data(withJSONObject: saved)
        #expect(MuscuRun.restore(data, sessions: [upperBody], now: tuesday.addingTimeInterval(30))?.setsDone == 1)
    }

    @Test func aForgottenLoadIsFilledOnTheRecapAndSentAgain() {
        var loads = MuscuLoads()
        var run = MuscuRun(session: upperBody, loads: loads, now: tuesday, id: "run-2026-09-08-1845")
        run.setKg(30, key: "0.0")
        run.completeSet(in: upperBody, loads: &loads, now: tuesday)
        run.completeSet(in: upperBody, loads: &loads, now: tuesday.addingTimeInterval(120))
        run.uploaded = true
        #expect(run.exercisesWithoutLoad == ["Seated Row"])
        run.fillMissingKg(45, for: "Seated Row")
        #expect(run.exercisesWithoutLoad.isEmpty)
        #expect(run.log.map { $0.exercises.map(\.kg) } == [[30, 45], [30, 45]])
        #expect(!run.uploaded)
    }

    @Test func theSessionTypeChangesAreTheLiftedSwapsTheRealOrderAndTheAddedExercises() throws {
        var loads = MuscuLoads()
        var run = MuscuRun(session: upperBody, loads: loads, now: tuesday, id: "run-2026-09-08-1845")
        run.switchBlock(to: 1)
        run.replaceExercise(block: 1, exercise: 0, with: "Cable Lat Pulldown", in: upperBody, loads: loads)
        run.completeSet(in: upperBody, loads: &loads, now: tuesday)
        // Swapped then put back before any set: nothing to keep.
        run.replaceExercise(block: 0, exercise: 1, with: "Seated Cable Row", in: upperBody, loads: loads)
        run.switchBlock(to: 0)
        run.replaceExercise(block: 0, exercise: 1, with: "Seated Row", in: upperBody, loads: loads)
        run.completeSet(in: upperBody, loads: &loads, now: tuesday.addingTimeInterval(120))
        run.addExercise("Kettlebell triceps extension", in: upperBody, loads: loads)
        run.setReps(12, key: "2.0")
        run.completeSet(in: upperBody, loads: &loads, now: tuesday.addingTimeInterval(240))
        run.addExercise("Hanging leg raise", in: upperBody, loads: loads)

        let changes = MuscuTypeChange.changes(of: run, in: upperBody)
        #expect(changes.map(\.kind) == [
            .swap(block: 1, exercise: 0, from: "Lat Pulldown", to: "Cable Lat Pulldown"),
            .order([1, 0]),
            .added(name: "Kettlebell triceps extension", reps: 12),
        ])
        #expect(changes.map { $0.label(in: upperBody) } == [
            "Cable Lat Pulldown instead of Lat Pulldown",
            "New order: Block B, Block A",
            "Add Kettlebell triceps extension (12 reps)",
        ])

        let kept = MuscuTypeChange.blocks(of: upperBody, keeping: [changes[0], changes[1]])
        #expect(kept.map { $0.exercises.map(\.name) } == [["Cable Lat Pulldown", "Lateral Raise"], ["Chest Press", "Seated Row"]])
        #expect(kept[0].exercises[0].alts == ["Lat Pulldown"])
        #expect(kept[0].exercises[0].reps == 10)

        let message = MuscuTypeChange.message(for: upperBody, keeping: [changes[2]])
        #expect(message.hasPrefix("Update the session type « Upper body » (id 101) with these changes:\n- Add Kettlebell triceps extension (12 reps)\n"))
        let json = try #require(message.components(separatedBy: "```json\n").last?.components(separatedBy: "\n```").first)
        let target = try #require(JSONSerialization.jsonObject(with: Data(json.utf8)) as? [String: Any])
        #expect(target["id"] as? Int == 101)
        #expect((target["blocks"] as? [Any])?.count == 3)
        #expect(target["days"] as? [Int] == [2])
    }

    @Test func aTakenMachineIsReplacedWithItsOwnLoadAndTheOriginalBecomesTheWayBack() {
        let loads = MuscuLoads(gateway: ["Pec Fly": MuscuLastLoad(kg: 32.5, reps: 12, day: "2026-09-01")])
        var run = MuscuRun(session: upperBody, loads: loads, now: tuesday, id: "run-2026-09-08-1845")
        run.replaceExercise(block: 0, exercise: 0, with: "Pec Fly", in: upperBody, loads: loads)
        let swapped = run.exercises(of: 0, in: upperBody)[0]
        #expect(swapped.name == "Pec Fly")
        #expect(swapped.swapped)
        #expect(swapped.kg == 32.5)
        #expect(swapped.alts == ["Chest Press"])
        run.replaceExercise(block: 0, exercise: 0, with: "Chest Press", in: upperBody, loads: loads)
        #expect(!run.exercises(of: 0, in: upperBody)[0].swapped)
    }

    @Test func theFinishedSessionIsSentWithItsLocalDayAndWhatWasLifted() throws {
        var loads = MuscuLoads()
        var run = MuscuRun(session: upperBody, loads: loads, now: tuesday, id: "run-2026-09-08-1845")
        run.replaceExercise(block: 0, exercise: 0, with: "Pec Fly", in: upperBody, loads: loads)
        run.setKg(32.5, key: "0.0")
        run.setReps(12, key: "0.0")
        run.completeSet(in: upperBody, loads: &loads, now: tuesday.addingTimeInterval(60))
        run.finish(now: tuesday.addingTimeInterval(1934))
        let body = run.finishedBody(calendar: paris)
        #expect(body.day == "2026-09-08")
        #expect(body.seconds == 1934)
        #expect(body.sessionId == 101)
        #expect(body.sets == [MuscuFinishedBody.DoneSet(block: 0, exercises: [
            .init(name: "Pec Fly", base: "Chest Press", reps: 12, kg: 32.5),
            .init(name: "Seated Row", base: "Seated Row", reps: 10, kg: nil),
        ])])
    }

    @Test func aSavedRunResumesUnlessForgottenOrItsSessionChanged() throws {
        var run = MuscuRun(session: upperBody, loads: MuscuLoads(), now: tuesday, id: "run-2026-09-08-1845")
        var loads = MuscuLoads()
        run.completeSet(in: upperBody, loads: &loads, now: tuesday)
        let data = try JSONEncoder().encode(run)
        let resumed = MuscuRun.restore(data, sessions: [upperBody], now: tuesday.addingTimeInterval(30))
        #expect(resumed == run)
        // The rest ran out while the app was closed.
        #expect(MuscuRun.restore(data, sessions: [upperBody], now: tuesday.addingTimeInterval(90))?.rest == nil)
        // Forgotten with a set logged: it ends at that set, for its recap to be saved.
        let forgotten = MuscuRun.restore(data, sessions: [upperBody], now: tuesday.addingTimeInterval(20 * 3600))
        #expect(forgotten?.endedAt == tuesday)
        #expect(forgotten?.rest == nil)
        let untouched = MuscuRun(session: upperBody, loads: MuscuLoads(), now: tuesday, id: "run-2026-09-08-1846")
        #expect(MuscuRun.restore(try JSONEncoder().encode(untouched), sessions: [upperBody], now: tuesday.addingTimeInterval(5 * 3600)) == nil)
        var shorter = upperBody
        shorter.blocks.removeLast()
        #expect(MuscuRun.restore(data, sessions: [shorter], now: tuesday) == nil)
        #expect(MuscuRun.restore(data, sessions: [legs], now: tuesday) == nil)
    }

    @Test func formats() {
        #expect(MuscuFormat.kg(32.5, locale: Locale(identifier: "en_US")) == "32.5")
        #expect(MuscuFormat.kg(32.5, locale: Locale(identifier: "fr_FR")) == "32,5")
        #expect(MuscuFormat.kg(30, locale: Locale(identifier: "fr_FR")) == "30")
        #expect(MuscuFormat.clock(75) == "1:15")
        #expect(MuscuFormat.clock(3725) == "1:02:05")
        #expect(MuscuFormat.summary(upperBody) == "2 blocks × 3 sets · rest 1:15 / 2:00 · 2 reps in reserve")
        #expect(MuscuFormat.letter(3) == "D")
    }

    @Test func theRestTravelsToTheWatchAndOnlyThere() throws {
        let rest = MuscuRestLink.Rest(until: tuesday.addingTimeInterval(75), total: 75, title: "Rest", next: "Block A · set 2/3")
        let start = MuscuRestLink.payload(rest, sentAt: tuesday)
        #expect(MuscuRestLink.decode(start) == .start(rest, sentAt: tuesday))
        #expect(MuscuRestLink.decode(MuscuRestLink.payload(nil, sentAt: tuesday)) == .stop(sentAt: tuesday))
        #expect(MuscuRestLink.decode(["kind": "segment", "recordingId": "r1"]) == nil)
    }

    /// The iPhone in the pocket rings the rest's end on the wrist itself: the watch is told, so it adds no second buzz.
    @Test func theWatchKnowsWhenTheIPhoneRingsTheRest() {
        var rest = MuscuRestLink.Rest(until: tuesday.addingTimeInterval(75), total: 75, title: "Rest", next: "Block A · set 2/3")
        rest.phoneRings = true
        #expect(MuscuRestLink.decode(MuscuRestLink.payload(rest, sentAt: tuesday)) == .start(rest, sentAt: tuesday))
        // An iPhone from before the flag: the watch rings it.
        var older = MuscuRestLink.payload(rest, sentAt: tuesday)
        older["phoneRings"] = nil
        rest.phoneRings = false
        #expect(MuscuRestLink.decode(older) == .start(rest, sentAt: tuesday))
    }

    @Test func theWatchSeesTheSetUnderWayAndTicksItOnTheIPhone() {
        let rest = MuscuRestLink.Rest(until: tuesday.addingTimeInterval(75), total: 75, title: "Rest", next: "Block A · set 2/3")
        let run = MuscuRestLink.Run(step: "Block A · set 2/3", lift: "Chest Press 10 × 30 kg · Seated Row 10 reps")
        let resting = MuscuRestLink.payload(rest, run: run, sentAt: tuesday)
        #expect(MuscuRestLink.decode(resting) == .start(rest, sentAt: tuesday))
        #expect(MuscuRestLink.run(in: resting) == run)
        let lifting = MuscuRestLink.payload(nil, run: run, sentAt: tuesday)
        #expect(MuscuRestLink.decode(lifting) == .stop(sentAt: tuesday))
        #expect(MuscuRestLink.run(in: lifting) == run)
        // Every set done, or no session: the watch's « Set done » goes away.
        #expect(MuscuRestLink.run(in: MuscuRestLink.payload(nil, sentAt: tuesday)) == nil)

        for action in [MuscuRestLink.Action.setDone, .moreRest, .skipRest] {
            #expect(MuscuRestLink.action(in: MuscuRestLink.payload(action)) == action)
        }
        #expect(MuscuRestLink.action(in: ["request": "credentials"]) == nil)
        #expect(MuscuRestLink.decode(MuscuRestLink.payload(.setDone)) == nil)
    }

    @Test func theWatchGetsTheSetAsTilesAndItsCorrectionsAreLogged() throws {
        var loads = MuscuLoads(gateway: ["Chest Press": MuscuLastLoad(kg: 32.5, reps: 10, day: "2026-09-01"),
                                         "Leg Press": MuscuLastLoad(kg: 120, reps: 10, day: "2026-09-03")])
        let equipment = ["Chest Press": "machine", "Seated Row": "machine", "Pec Fly": "machine", "Leg Press": "machine",
                         "Lateral Raise": "dumbbells", "Lat Pulldown": "treadmill"]
        var run = MuscuRun(session: upperBody, loads: loads, now: tuesday, id: "run-2026-09-08-1845")
        let first = try #require(run.watchRun(in: upperBody, equipment: equipment, locale: Locale(identifier: "fr_FR")))
        #expect(first.lifts == [MuscuRestLink.Lift(key: "0.0", name: "Chest Press", reps: 10, kg: 32.5, equipment: "Machine"),
                                MuscuRestLink.Lift(key: "0.1", name: "Seated Row", reps: 10, kg: nil, equipment: "Machine")])
        #expect(first.step == "Block A · set 1/3")
        #expect(first.lift == "Chest Press 10 × 32,5 kg · Seated Row 10 reps")
        #expect(first.set == 1 && first.sets == 3 && first.startedAt == tuesday)
        #expect(first.after == "Rest 1:15")

        // Sent and read back as WatchConnectivity carries it.
        let message = MuscuRestLink.payload(nil, run: first, sentAt: tuesday)
        #expect(MuscuRestLink.run(in: message) == first)

        // The watch's crown: one more rep and 35 kg on the press, a first load on the row; a key of another block is
        // not this set's.
        let done = [MuscuRestLink.Done(key: "0.0", reps: 11, kg: 35), MuscuRestLink.Done(key: "0.1", reps: 10, kg: 40),
                    MuscuRestLink.Done(key: "1.0", reps: 6, kg: 80)]
        let tap = MuscuRestLink.payload(.setDone, done: done)
        #expect(MuscuRestLink.action(in: tap) == .setDone)
        #expect(MuscuRestLink.done(in: tap) == done)
        #expect(MuscuRestLink.done(in: MuscuRestLink.payload(.setDone)).isEmpty)

        run.completeSet(in: upperBody, done: MuscuRestLink.done(in: tap), loads: &loads, now: tuesday.addingTimeInterval(60))
        #expect(run.log.first?.exercises == [MuscuFinishedBody.Exercise(name: "Chest Press", base: "Chest Press", reps: 11, kg: 35),
                                             MuscuFinishedBody.Exercise(name: "Seated Row", base: "Seated Row", reps: 10, kg: 40)])
        #expect(run.exercises(of: 1, in: upperBody).map(\.kg) == [nil, nil])
        #expect(loads.kg(for: "Chest Press") == 35)

        // The block's last set says what comes after it; the session's last set, its end.
        run.endRest()
        run.completeSet(in: upperBody, loads: &loads, now: tuesday.addingTimeInterval(200))
        run.endRest()
        let third = try #require(run.watchRun(in: upperBody, equipment: equipment))
        #expect(third.set == 3)
        #expect(third.after == "Block change 2:00 · Block B")
        run.completeSet(in: upperBody, loads: &loads, now: tuesday.addingTimeInterval(340))
        run.endRest()
        for _ in 0..<2 { run.completeSet(in: upperBody, loads: &loads, now: tuesday.addingTimeInterval(500)) }
        run.endRest()
        let last = try #require(run.watchRun(in: upperBody, equipment: equipment))
        #expect(last.after == "End of the session")
        // A code this app does not know names nothing.
        #expect(last.lifts.map(\.equipment) == [nil, "Dumbbells"])
        run.completeSet(in: upperBody, loads: &loads, now: tuesday.addingTimeInterval(700))
        #expect(run.watchRun(in: upperBody, equipment: equipment) == nil)
    }

    @Test func theChatShowsWhatSetDoneWillLog() {
        let loads = MuscuLoads(gateway: ["Chest Press": MuscuLastLoad(kg: 32.5, reps: 10, day: "2026-09-01"),
                                         "Leg Press": MuscuLastLoad(kg: 120, reps: 10, day: "2026-09-03")])
        let superset = MuscuRun(session: upperBody, loads: loads, now: tuesday, id: "run-2026-09-08-1845")
        #expect(superset.liftLabel(in: upperBody, locale: Locale(identifier: "fr_FR")) == "Chest Press 10 × 32,5 kg · Seated Row 10 reps")
        var oneMachine = MuscuRun(session: legs, loads: loads, now: tuesday, id: "run-2026-09-10-1830")
        #expect(oneMachine.liftLabel(in: legs, locale: Locale(identifier: "fr_FR")) == "10 × 120 kg")
        oneMachine.replaceExercise(block: 0, exercise: 0, with: "Hack Squat", in: legs, loads: loads, photo: nil)
        #expect(oneMachine.liftLabel(in: legs) == "10 reps")
    }

    // MARK: Told in the Coach's chat

    private func told(_ name: String, _ sets: [(Int, Double?)], insteadOf: String? = nil, replace: Bool = false) -> MuscuRun.Told {
        MuscuRun.Told(name: name, insteadOf: insteadOf, sets: sets.map { MuscuRun.Value(reps: $0.0, kg: $0.1) }, replace: replace)
    }

    @Test func setsToldInTheChatAreDoneOnTheScreenWhichGoesOnFromThere() {
        var loads = MuscuLoads()
        var run = MuscuRun(session: legs, loads: loads, now: tuesday, id: "run-2026-09-10-1830")
        run.tell(told("leg press", [(10, 73), (8, 73)]), in: legs, loads: &loads, now: tuesday.addingTimeInterval(300))
        #expect(run.stepLabel(in: legs) == "Leg Press · set 3/3")
        #expect(run.exercises(of: 0, in: legs).first?.kg == 73)
        #expect(loads.kg(for: "Leg Press") == 73)
        #expect(run.rest == nil)
        run.completeSet(in: legs, loads: &loads, now: tuesday.addingTimeInterval(400))
        #expect(run.allDone(in: legs))
        #expect(run.finishedBody(calendar: paris).sets.flatMap(\.exercises).map(\.reps) == [10, 8, 10])
        // A fourth set told after the plan is over is kept too.
        run.tell(told("Leg Press", [(6, 80)]), in: legs, loads: &loads, now: tuesday.addingTimeInterval(500))
        #expect(run.log.count == 4)
        #expect(run.allDone(in: legs))
    }

    @Test func aSupersetToldOneExerciseAtATimeWaitsForTheOther() {
        var loads = MuscuLoads()
        var run = MuscuRun(session: upperBody, loads: loads, now: tuesday, id: "run-2026-09-08-1845")
        run.tell(told("Seated Row", [(10, 45), (10, 45)]), in: upperBody, loads: &loads, now: tuesday)
        #expect(run.setsDone == 0)
        #expect(run.pending(of: 0, in: upperBody).map(\.name) == ["Chest Press"])
        #expect(run.liftLabel(in: upperBody, locale: Locale(identifier: "en")) == "Chest Press 10 reps")
        run.setKg(30, key: "0.0")
        run.completeSet(in: upperBody, loads: &loads, now: tuesday.addingTimeInterval(90))
        #expect(run.setsDone == 1)
        #expect(run.log[0].exercises.map(\.name) == ["Chest Press", "Seated Row"])
        run.tell(told("Chest Press", [(9, 30), (8, 30)]), in: upperBody, loads: &loads, now: tuesday.addingTimeInterval(200))
        #expect(run.setsDone == 2)
        #expect(run.pending(of: 0, in: upperBody).map(\.name) == ["Seated Row"])
        // Skipped, the set keeps what was lifted and the block is over.
        run.skipSet(in: upperBody, now: tuesday.addingTimeInterval(300))
        #expect(run.current == 1)
        #expect(run.log.map(\.exercises.count) == [2, 2, 1])
        #expect(run.pending(of: 0, in: upperBody).count == 2)
    }

    @Test func aMistakeToldInTheChatIsCorrected() {
        var loads = MuscuLoads()
        var run = MuscuRun(session: upperBody, loads: loads, now: tuesday, id: "run-2026-09-08-1845")
        for i in 0..<3 { run.completeSet(in: upperBody, loads: &loads, now: tuesday.addingTimeInterval(Double(i) * 90)) }
        #expect(run.current == 1)
        run.tell(told("Chest Press", [(10, 32.5), (10, 32.5)], replace: true), in: upperBody, loads: &loads, now: tuesday.addingTimeInterval(400))
        #expect(run.setsDone == 2)
        #expect(run.current == 0)
        #expect(run.loggedSets(of: 0).map(\.exercises.count) == [2, 2, 1])
        #expect(run.loggedSets(of: 0)[0].exercises[0].kg == 32.5)
        run.tell(told("Seated Row", [], replace: true), in: upperBody, loads: &loads, now: tuesday.addingTimeInterval(410))
        #expect(run.setsDone == 0)
        #expect(run.log.map(\.exercises.count) == [1, 1])
    }

    @Test func aReplacementToldInTheChatTakesThePlannedPlaceAndAnythingElseIsAdded() {
        var loads = MuscuLoads()
        var run = MuscuRun(session: upperBody, loads: loads, now: tuesday, id: "run-2026-09-08-1845")
        run.tell(told("Pec Fly", [(12, 32.5)]), in: upperBody, loads: &loads, now: tuesday)
        #expect(run.exercises(of: 0, in: upperBody)[0].name == "Pec Fly")
        #expect(run.log[0].exercises[0].base == "Chest Press")
        run.tell(told("Tractions", [(6, nil)], insteadOf: "Lat Pulldown"), in: upperBody, loads: &loads, now: tuesday)
        #expect(run.exercises(of: 1, in: upperBody)[0].name == "Tractions")
        #expect(run.added == nil)
        run.tell(told("Cable Curl", [(12, 15)]), in: upperBody, loads: &loads, now: tuesday)
        #expect(run.added?.map(\.name) == ["Cable Curl"])
        #expect(run.current == 2)
        run.tell(told("Cable Curl", [], replace: true), in: upperBody, loads: &loads, now: tuesday)
        #expect(!run.remainingBlocks(in: upperBody).contains(2))
        #expect(run.current == 0)
    }

    @Test func whatTheCoachSendsIsCheckedBeforeItIsNoted() throws {
        let args = DeviceToolArgs([
            "session_id": .number(102), "started_at": .string("2026-09-08T18:10"), "rest": .bool(true),
            "exercises": .array([.object(["name": .string("Leg Press"), "sets": .array([
                .object(["reps": .number(10), "kg": .string("72,5")]), .object(["reps": .number(8)]),
            ])])]),
        ])
        let log = try MuscuChat.parse(args, now: tuesday, timeZone: paris.timeZone)
        #expect(log.sessionId == 102)
        #expect(log.startedAt == tuesday.addingTimeInterval(-35 * 60))
        #expect(log.told == [told("Leg Press", [(10, 72.5), (8, nil)])])
        #expect(log.rest && !log.finish)

        let refused: [[String: JSONValue]] = [
            ["started_at": .string("2026-09-08T19:30")],
            ["exercises": .array([.object(["name": .string("Leg Press"), "sets": .array([])])])],
            ["exercises": .array([.object(["name": .string("Leg Press"), "sets": .array([.object(["kg": .number(70)])])])])],
            ["exercises": .array([.object(["name": .string("Leg Press"), "sets": .array([.object(["reps": .number(5), "kg": .number(900)])])])])],
            ["session_id": .string("jambes")],
        ]
        for raw in refused {
            #expect(throws: DeviceToolError.self) { try MuscuChat.parse(DeviceToolArgs(raw), now: tuesday, timeZone: paris.timeZone) }
        }
    }

    @Test func theCoachReadsTheSetsTickedOnTheScreen() throws {
        var loads = MuscuLoads(gateway: ["Leg Press": MuscuLastLoad(kg: 73, reps: 10, day: "2026-09-01")])
        var run = MuscuRun(session: legs, loads: loads, now: tuesday, id: "run-2026-09-10-1830")
        run.completeSet(in: legs, loads: &loads, now: tuesday.addingTimeInterval(60))
        guard case let .object(seen) = MuscuChat.describe(run, in: legs, now: tuesday.addingTimeInterval(90), timeZone: paris.timeZone),
              case let .array(blocks)? = seen["blocks"], case let .object(block)? = blocks.first,
              case let .array(exercises)? = block["exercises"], case let .object(press)? = exercises.first else {
            Issue.record("unexpected shape")
            return
        }
        #expect(seen["state"] == .string("under_way"))
        #expect(seen["startedAt"] == .string("2026-09-08T18:45:00+02:00"))
        #expect(seen["restSecondsLeft"] == .number(45))
        #expect(block["setsLeft"] == .number(2))
        #expect(press["done"] == .array([.object(["reps": .number(10), "kg": .number(73)])]))

        guard case let .object(next) = MuscuChat.describe(next: legs, all: [legs, upperBody], loads: loads) else { return }
        #expect(next["state"] == .string("not_started"))
        #expect(next["lastSaved"] == nil)
    }

    @Test func aRestStartedFromTheChatCanBeStretchedAndRunsOut() {
        var rest = MuscuFreeRest(seconds: 90, now: tuesday)
        #expect(rest.until == tuesday.addingTimeInterval(90))
        #expect(!rest.isOver(at: tuesday.addingTimeInterval(89)))
        rest.extend(by: MuscuRestLink.moreRestSeconds)
        #expect(rest.total == 120)
        #expect(!rest.isOver(at: tuesday.addingTimeInterval(100)))
        #expect(rest.isOver(at: tuesday.addingTimeInterval(120)))
        let saved = try? JSONDecoder().decode(MuscuFreeRest.self, from: JSONEncoder().encode(rest))
        #expect(saved == rest)
        #expect(MuscuFreeRest.choices == [60, 90, 120, 180])
    }

    @Test func theBigTimerCountsTheRestInWholeSecondsAndEmptiesItsRing() {
        let rest = MuscuRestLink.Rest(until: tuesday.addingTimeInterval(90), total: 90, title: "Rest", next: "Next set")
        #expect(rest.left(at: tuesday) == 90)
        #expect(rest.left(at: tuesday.addingTimeInterval(0.2)) == 90)
        #expect(rest.left(at: tuesday.addingTimeInterval(89.5)) == 1)
        #expect(rest.left(at: tuesday.addingTimeInterval(90)) == 0)
        #expect(rest.left(at: tuesday.addingTimeInterval(95)) == 0)
        #expect(rest.fractionLeft(at: tuesday.addingTimeInterval(45)) == 0.5)
        #expect(rest.fractionLeft(at: tuesday.addingTimeInterval(95)) == 0)
    }
}
