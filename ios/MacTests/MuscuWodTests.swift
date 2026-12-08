import Foundation
import Testing

private var paris: Calendar {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "Europe/Paris")!
    return calendar
}

/// « Moteur 12 » as the Coach saved it: AMRAP 12 min, 30 counted reps a round (the row's meters don't count).
private let engine = MuscuWod(
    id: 1, name: "Moteur 12", format: "amrap", note: "Rythme tenable, vise 5 tours.",
    movements: [
        MuscuWodMovement(name: "Kettlebell swings", reps: 12, load: "20 kg"),
        MuscuWodMovement(name: "Box jumps", reps: 10, load: "50 cm"),
        MuscuWodMovement(name: "Burpees", reps: 8),
        MuscuWodMovement(name: "Rameur", reps: 250, unit: "m"),
    ],
    minutes: 12)

private let shoulders = MuscuWod(
    id: 2, name: "Épaules", format: "emom", note: "",
    movements: [MuscuWodMovement(name: "Wall balls", reps: 12, load: "9 kg"), MuscuWodMovement(name: "Push press", reps: 10, load: "30 kg")],
    minutes: 4, every: 60)

private let core = MuscuWod(
    id: 3, name: "Finisher gainage", format: "tabata", note: "",
    movements: [MuscuWodMovement(name: "Mountain climbers"), MuscuWodMovement(name: "Hollow hold")],
    rounds: 4, work: 20, rest: 10)

private let ladder = MuscuWod(
    id: 4, name: "21-15-9", format: "fortime", note: "",
    movements: [MuscuWodMovement(name: "Thrusters", load: "30 kg"), MuscuWodMovement(name: "Tractions")],
    minutes: 15, ladder: [21, 15, 9])

struct MuscuWodTests {
    /// Tuesday 1 December 2026, 18:40 in Paris: « Start » is tapped, the clock starts 10 s later.
    private let tapped = paris.date(from: DateComponents(year: 2026, month: 12, day: 1, hour: 18, minute: 40))!
    private var start: Date { tapped.addingTimeInterval(MuscuWodRun.countdown) }
    private func at(_ seconds: TimeInterval) -> Date { start.addingTimeInterval(seconds) }

    @Test func theCountdownLeadsToTheClockAndPausesAreLeftOut() {
        var run = MuscuWodRun(wod: engine, now: tapped, id: "wod-2026-12-01-1840")
        #expect(run.phase(of: engine, at: tapped.addingTimeInterval(4)) == .countdown(left: 6))
        #expect(run.phase(of: engine, at: at(60)) == .amrap(left: 660))
        run.pause(now: at(100))
        #expect(run.phase(of: engine, at: at(400)) == .amrap(left: 620))
        run.resume(now: at(400))
        #expect(run.phase(of: engine, at: at(410)) == .amrap(left: 610))
        #expect(run.phase(of: engine, at: at(1100)) == .over)
    }

    @Test func anAmrapCountsRoundsAndThePartialRoundsReps() throws {
        var run = MuscuWodRun(wod: engine, now: tapped, id: "wod-2026-12-01-1840")
        run.completeMovement(engine, now: tapped.addingTimeInterval(5))
        #expect(run.movement == 0, "nothing counts during the countdown")
        for (i, end) in [144.0, 300, 458, 629].enumerated() {
            if i == 3 {
                run.completeRound(engine, now: at(end))
            } else {
                for step in 0..<4 { run.completeMovement(engine, now: at(end - Double(3 - step) * 20)) }
            }
        }
        run.completeMovement(engine, now: at(660))
        run.completeMovement(engine, now: at(700))
        run.finish(engine, now: at(800))
        #expect(run.endedAt == at(720), "the clock stops at 12:00, not when the screen is closed")
        let body = run.resultBody(of: engine, calendar: paris)
        #expect(body.day == "2026-12-01")
        #expect(body.seconds == 720)
        #expect(body.rounds == 4)
        #expect(body.reps == 22)
        #expect(body.laps == [144, 156, 158, 171])
        run.partialReps = 26
        #expect(run.resultBody(of: engine, calendar: paris).reps == 26)
    }

    @Test func anEmomMarksEachIntervalAndSendsAMissedOneAsNull() throws {
        var run = MuscuWodRun(wod: shoulders, now: tapped, id: "wod-2026-12-02-0700")
        #expect(run.phase(of: shoulders, at: at(97)) == .emom(index: 1, left: 23))
        run.markInterval(shoulders, now: at(34))
        run.markInterval(shoulders, now: at(96))
        run.markInterval(shoulders, now: at(97))
        run.markInterval(shoulders, now: at(221))
        run.finish(shoulders, now: at(300))
        let body = run.resultBody(of: shoulders, calendar: paris)
        #expect(body.laps == [34, 36, nil, 41])
        let json = try #require(String(data: JSONEncoder().encode(body), encoding: .utf8))
        #expect(json.contains(#""laps":[34,36,null,41]"#))
    }

    @Test func aTabataAlternatesWorkAndRestAndKeepsTheRepsOfTheRoundsReached() {
        var run = MuscuWodRun(wod: core, now: tapped, id: "wod-2026-12-01-1855")
        #expect(core.duration == 110)
        #expect(run.phase(of: core, at: at(6)) == .tabata(round: 0, work: true, left: 14))
        #expect(run.phase(of: core, at: at(25)) == .tabata(round: 0, work: false, left: 5))
        #expect(run.phase(of: core, at: at(36)) == .tabata(round: 1, work: true, left: 14))
        #expect(core.movement(at: 1).name == "Hollow hold")
        run.setRoundReps(22, round: 0)
        run.setRoundReps(18, round: 1)
        run.finish(core, now: at(50))
        #expect(run.resultBody(of: core, calendar: paris).roundReps == [22, 18])
    }

    @Test func theBeepsCountDownTheLastThreeSecondsOfEachPhase() {
        let cues = MuscuWodRun.cues(of: core)
        #expect(cues.prefix(5) == [
            .init(at: -3, strong: false), .init(at: -2, strong: false), .init(at: -1, strong: false), .init(at: 0, strong: true),
            .init(at: 17, strong: false),
        ])
        #expect(cues.last == .init(at: 110, strong: true))
        let run = MuscuWodRun(wod: core, now: tapped, id: "wod-2026-12-01-1855")
        #expect(run.nextCue(of: core, after: at(19.5)) == .init(at: 20, strong: true))
    }

    @Test func aForTimeLadderFinishesOnTheLastMovementOrCountsTheRepsAtTheCap() {
        var finished = MuscuWodRun(wod: ladder, now: tapped, id: "wod-2026-12-03-1830")
        for (i, t) in [161.0, 302, 415, 540, 640, 761].enumerated() {
            if i == 3 { for _ in 0..<20 { finished.addRep(ladder, now: at(500)) } }
            finished.completeMovement(ladder, now: at(t))
        }
        #expect(finished.isFinished)
        let done = finished.resultBody(of: ladder, calendar: paris)
        #expect(done.finished == true)
        #expect(done.seconds == 761)
        #expect(done.laps == [302, 238, 221])
        #expect(done.rounds == nil)

        var capped = MuscuWodRun(wod: ladder, now: tapped, id: "wod-2026-12-04-1830")
        for t in [200.0, 420, 600] { capped.completeMovement(ladder, now: at(t)) }
        for _ in 0..<9 { capped.addRep(ladder, now: at(800)) }
        #expect(capped.currentReps == 9)
        capped.finish(ladder, now: at(950))
        let cap = capped.resultBody(of: ladder, calendar: paris)
        #expect(cap.finished == false)
        #expect(cap.seconds == 900)
        #expect(cap.rounds == 1)
        #expect(cap.reps == 24, "15 thrusters done and 9 pull-ups counted")
    }

    @Test func theScoreComparesWithTheLastOne() {
        let last = MuscuWodScore(day: "2026-11-17", seconds: 720, rx: true, rounds: 4, reps: 6)
        let today = MuscuWodScore(day: "2026-12-01", seconds: 720, rx: true, rounds: 4, reps: 22)
        #expect(MuscuWodRun.progress(of: today, over: last, in: engine) == 16)
        let slower = MuscuWodScore(day: "2026-12-03", seconds: 761, rx: true, finished: true)
        #expect(MuscuWodRun.progress(of: slower, over: .init(day: "2026-11-19", seconds: 802, rx: true, finished: true), in: ladder) == 41)
        #expect(MuscuWodRun.progress(of: slower, over: .init(day: "2026-11-19", seconds: 900, rx: true, finished: false), in: ladder) == nil)
    }

    @Test func whatWasNotTrackedIsNotSentAsZero() throws {
        var tabata = MuscuWodRun(wod: core, now: tapped, id: "wod-2026-12-01-1855")
        tabata.finish(core, now: at(200))
        #expect(tabata.resultBody(of: core, calendar: paris).roundReps == nil)
        var emom = MuscuWodRun(wod: shoulders, now: tapped, id: "wod-2026-12-02-0700")
        emom.finish(shoulders, now: at(300))
        let body = emom.resultBody(of: shoulders, calendar: paris)
        #expect(body.laps == nil)
        #expect(MuscuWodRun.progress(of: body.score, over: .init(day: "2026-11-25", seconds: 240, rx: true, laps: [30, 31, 33, 35]), in: shoulders) == nil)
    }

    @Test func theRoundsAndTheLastRoundsRepsCanBeCorrectedOnTheRecap() {
        var run = MuscuWodRun(wod: engine, now: tapped, id: "wod-2026-12-01-1840")
        run.completeRound(engine, now: at(150))
        run.finish(engine, now: at(800))
        run.roundsOverride = 4
        run.partialReps = 12
        let body = run.resultBody(of: engine, calendar: paris)
        #expect(body.rounds == 4)
        #expect(body.reps == 12)
    }

    @Test func aRunSavedBeforeTheCoachChangedTheMovementsIsNotResumed() throws {
        var run = MuscuWodRun(wod: engine, now: tapped, id: "wod-2026-12-01-1840")
        run.completeMovement(engine, now: at(30))
        var shorter = engine
        shorter.movements.removeLast(2)
        #expect(MuscuWodRun.restore(try JSONEncoder().encode(run), wods: [shorter], now: at(60)) == nil)
        #expect(MuscuWodRun.restore(try JSONEncoder().encode(run), wods: [engine], now: at(60))?.movement == 1)
    }

    @Test func theWatchGetsTheIntervalsNamedAfterEachMovement() {
        #expect(engine.watchSteps == [MuscuWodWatchStep(work: true, seconds: 720, name: "Moteur 12")])
        #expect(shoulders.watchSteps?.map(\.name) == ["Wall balls", "Push press", "Wall balls", "Push press"])
        #expect(core.watchSteps == [
            .init(work: true, seconds: 20, name: "Mountain climbers"), .init(work: false, seconds: 10, name: nil),
            .init(work: true, seconds: 20, name: "Hollow hold"), .init(work: false, seconds: 10, name: nil),
            .init(work: true, seconds: 20, name: "Mountain climbers"), .init(work: false, seconds: 10, name: nil),
            .init(work: true, seconds: 20, name: "Hollow hold"),
        ])
        #expect(ladder.watchSteps == [MuscuWodWatchStep(work: true, seconds: 900, name: "21-15-9")])
        var long = shoulders
        long.minutes = 60
        #expect(long.watchSteps == nil, "the watch refuses more than 50 steps")
    }

    @Test func aWodOfAnUnknownFormatOrACatalogWithoutWodsStillDecodes() throws {
        let old = #"{"sessions":[],"photos":{},"loads":{},"features":["search","extras","merge"]}"#
        #expect(try JSONDecoder().decode(MuscuCatalog.self, from: Data(old.utf8)).wods == nil)
        let newer = #"{"sessions":[],"photos":{},"loads":{},"features":["wods"],"wods":[{"id":9,"name":"Chipper","format":"chipper","note":"","movements":[{"name":"Burpees","reps":50}]}]}"#
        let catalog = try JSONDecoder().decode(MuscuCatalog.self, from: Data(newer.utf8))
        #expect(catalog.wods?.first?.kind == nil)
        #expect(catalog.has(.wods))
    }

    @Test func aRunLeftOpenIsClosedAtTheWodsEndAndAnEmptyOneDropped() throws {
        var run = MuscuWodRun(wod: engine, now: tapped, id: "wod-2026-12-01-1840")
        run.completeRound(engine, now: at(150))
        let later = tapped.addingTimeInterval(5 * 3600)
        let restored = try #require(MuscuWodRun.restore(try JSONEncoder().encode(run), wods: [engine], now: later))
        #expect(restored.endedAt == at(720))
        let empty = MuscuWodRun(wod: engine, now: tapped, id: "wod-2026-12-01-1841")
        #expect(MuscuWodRun.restore(try JSONEncoder().encode(empty), wods: [engine], now: later) == nil)
        #expect(MuscuWodRun.restore(try JSONEncoder().encode(run), wods: [shoulders], now: tapped) == nil)
    }
}

/// What the watch counts through when a workout follows one of these WODs.
struct WorkoutIntervalsTests {
    @Test func anEmomTellsTheMovementAndTheSecondsLeftInItsMinute() throws {
        let plan = try #require(shoulders.intervalPlan)
        #expect(plan.steps.map(\.name) == ["Wall balls", "Push press", "Wall balls", "Push press"])
        #expect(plan.steps.first?.detail == "12 · 9 kg")
        let second = try #require(plan.position(at: 83))
        #expect(second.step.name == "Push press")
        #expect(second.remaining == 37)
        #expect(second.round == 2 && second.rounds == 4)
        #expect(second.next?.name == "Wall balls")
        let over = try #require(plan.position(at: 240))
        #expect(over.isOver)
        #expect(over.next == nil)
    }

    @Test func aTabataAlternatesWorkAndRestWithoutATrailingRest() throws {
        let plan = try #require(core.intervalPlan)
        #expect(plan.steps.count == 7)
        #expect(plan.steps.last?.work == true)
        let rest = try #require(plan.position(at: 24))
        #expect(!rest.step.work)
        #expect(rest.remaining == 6)
        #expect(rest.round == 1)
        #expect(rest.next?.name == "Hollow hold")
        let lastRound = try #require(plan.position(at: 95))
        #expect(lastRound.round == 4 && lastRound.step.name == "Hollow hold")
    }

    @Test func anAmrapIsOneStepListingTheRound() throws {
        let plan = try #require(engine.intervalPlan)
        #expect(plan.steps.count == 1)
        #expect(plan.steps.first?.seconds == 720)
        #expect(plan.steps.first?.detail == "12 Kettlebell swings · 10 Box jumps · 8 Burpees · 250 m Rameur")
        #expect(plan.position(at: 600)?.remaining == 120)
    }

    @Test func aForTimeWithoutACapStaysOpen() throws {
        var open = ladder
        open.minutes = nil
        let plan = try #require(open.intervalPlan)
        let position = try #require(plan.position(at: 3_600))
        #expect(position.remaining == nil)
        #expect(!position.isOver)
    }

    @Test func theMinuteClockTurnsForever() throws {
        let position = try #require(IntervalPlan.minuteClock.position(at: 7 * 60 + 15))
        #expect(position.round == 8)
        #expect(position.rounds == nil)
        #expect(position.remaining == 45)
        #expect(!position.isOver)
    }

    @Test func theWatchGetsTheWodsAsSteps() throws {
        let plans = [shoulders, core, engine].compactMap(\.intervalPlan)
        let data = try #require(WatchWodsPayload.encode(plans))
        #expect(WatchWodsPayload.decode(data) == plans)
        #expect(plans.map(\.id) == ["wod-2", "wod-3", "wod-1"])
    }

    @Test func tooManyWodsForTheContextLeaveTheOldestOut() throws {
        var long = shoulders
        long.minutes = 60
        let plans = (0..<12).compactMap { index -> IntervalPlan? in
            var wod = long
            wod.id = 100 + index
            return wod.intervalPlan
        }
        let data = try #require(WatchWodsPayload.encode(plans))
        #expect(data.count <= WatchWodsPayload.maxBytes)
        let kept = try #require(WatchWodsPayload.decode(data))
        #expect(!kept.isEmpty && kept.count < plans.count)
        #expect(kept.map(\.id) == plans.prefix(kept.count).map(\.id))
    }
}
