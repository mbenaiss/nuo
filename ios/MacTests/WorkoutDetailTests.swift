import Foundation
import Testing

/// A 2 × 12 min threshold run: 10 min warm-up, two blocks with 3 min of recovery between, 5 min cool-down, at a
/// steady 5 min/km, with the heart peaking at 191 in the second block.
private struct Run {
    let start = Date(timeIntervalSince1970: 1_800_000_000)
    let plan: [PlannedWorkoutStep] = [
        PlannedWorkoutStep(purpose: "warmup", goal: .time(600)),
        PlannedWorkoutStep(purpose: "work", name: "Seuil", goal: .time(720), block: 1, repetition: 1),
        PlannedWorkoutStep(purpose: "recovery", goal: .time(180), block: 1, repetition: 1),
        PlannedWorkoutStep(purpose: "work", name: "Seuil", goal: .time(720), block: 1, repetition: 2),
        PlannedWorkoutStep(purpose: "cooldown", goal: .open),
    ]

    var end: Date { start.addingTimeInterval(2520) }

    func at(_ seconds: Double) -> Date { start.addingTimeInterval(seconds) }

    func data(pauses: [DateInterval] = []) -> WorkoutDetailData {
        var d = WorkoutDetailData(summary: WorkoutSummary(id: "W", activity: "running", start: start, end: end, distanceMeters: 8400))
        // 10 s readings: 33.33 m each (5:00/km), heart 150, 191 at 25:00 (second work step), 175 at 15:00.
        d.distance = stride(from: 0.0, to: 2520, by: 10).map { WorkoutPoint(start: at($0), end: at($0 + 10), value: 1000.0 / 30) }
        d.heartRate = stride(from: 0.0, to: 2520, by: 5).map { t in
            WorkoutPoint(start: at(t), value: t == 1500 ? 191 : t == 900 ? 175 : 150)
        }
        d.steps = stride(from: 0.0, to: 2520, by: 60).map { WorkoutPoint(start: at($0), end: at($0 + 60), value: 170) }
        d.plan = plan
        d.planName = "Seuil 2 × 12 min"
        d.pauses = pauses
        return d
    }
}

private func object(_ value: JSONValue?) -> [String: JSONValue] {
    if case let .object(o) = value { return o }
    return [:]
}

private func array(_ value: JSONValue?) -> [JSONValue] {
    if case let .array(a) = value { return a }
    return []
}

struct WorkoutSeriesTests {
    private let t0 = Date(timeIntervalSince1970: 0)

    @Test func aReadingOverTimeCountsForTheShareInsideTheStretch() {
        let series = [WorkoutPoint(start: t0, end: t0.addingTimeInterval(10), value: 100)]
        #expect(WorkoutSeries.sum(series, t0.addingTimeInterval(5), t0.addingTimeInterval(20)) == 50)
    }

    @Test func marksFallInsideTheReadingThatCrossesThem() {
        let series = (0..<4).map { WorkoutPoint(start: t0.addingTimeInterval(Double($0) * 10), end: t0.addingTimeInterval(Double($0 + 1) * 10), value: 400) }
        let marks = WorkoutSeries.marks(series, every: 1000)
        #expect(marks == [t0.addingTimeInterval(25)])
    }

    @Test func aPauseHoldsTheStepsClock() {
        let pause = DateInterval(start: t0.addingTimeInterval(60), duration: 30)
        #expect(WorkoutDetailReport.advance(t0, by: 120, pauses: [pause]) == t0.addingTimeInterval(150))
        #expect(WorkoutDetailReport.advance(t0, by: 50, pauses: [pause]) == t0.addingTimeInterval(50))
    }
}

struct WorkoutDetailReportTests {
    private let run = Run()

    @Test func thePlanIsLaidOnTheWorkoutAndThePeakFallsInTheSecondBlock() {
        let out = object(WorkoutDetailReport.json(run.data()))
        let plan = object(out["plan"])
        let steps = array(plan["steps"]).map(object)
        #expect(steps.count == 5)
        #expect(steps[1]["from"] == .string("10:00") && steps[1]["to"] == .string("22:00"))
        #expect(steps[3]["from"] == .string("25:00") && steps[3]["to"] == .string("37:00"))
        #expect(steps[4]["to"] == .string("42:00"))
        #expect(steps[3]["maxBpm"] == .number(191))
        #expect(steps[1]["maxBpm"] == .number(175))
        #expect(steps[1]["pace"] == .string("5:00/km"))
        #expect(steps[1]["cadenceSpm"] == .number(170))
        let peak = object(out["peakHeartRate"])
        #expect(peak["bpm"] == .number(191))
        #expect(peak["at"] == .string("25:00"))
        #expect(peak["planStep"] == .string("Seuil, repetition 2"))
        #expect(peak["atKm"] == .number(5))
    }

    @Test func splitsEveryKilometreWithThePartialLast() {
        let out = object(WorkoutDetailReport.json(run.data()))
        let splits = array(out["splits"]).map(object)
        #expect(splits.count == 9)
        #expect(splits[0]["at"] == .string("5:00"))
        #expect(splits[0]["pace"] == .string("5:00/km"))
        #expect(splits[8]["partial"] == .bool(true))
    }

    @Test func aPauseMovesTheFollowingStepsAndIsReported() {
        let pause = DateInterval(start: run.at(300), duration: 60)
        let out = object(WorkoutDetailReport.json(run.data(pauses: [pause])))
        #expect(out["pausedTime"] == .string("1:00"))
        let steps = array(object(out["plan"])["steps"]).map(object)
        #expect(steps[1]["from"] == .string("11:00"))
    }

    @Test func zonesFromTheBotsBounds() {
        let options = WorkoutDetailOptions(zones: [160, 180])
        let zones = array(object(object(WorkoutDetailReport.json(run.data(), options: options))["heartRateZones"])["zones"]).map(object)
        #expect(zones.count == 3)
        #expect(zones[2]["bpm"] == .string("≥180"))
        #expect(zones[2]["time"] == .string("0:05"))
    }

    @Test func watchSegmentsWinWhenThereIsOnePerStep() {
        var d = run.data()
        d.stretches = [0.0, 590, 1300, 1500, 2220].enumerated().map { i, t in
            let ends = [590.0, 1300, 1500, 2220, 2520]
            return WorkoutStretch(kind: .segment, start: run.at(t), end: run.at(ends[i]))
        }
        let plan = object(object(WorkoutDetailReport.json(d))["plan"])
        #expect(plan["source"] == .string("watch segments"))
        #expect(object(array(plan["steps"])[1])["from"] == .string("9:50"))
    }

    @Test func optionsAreChecked() throws {
        #expect(throws: DeviceToolError.self) { try WorkoutDetailOptions.parse(DeviceToolArgs(["zones": .array([.number(150), .number(300)])])) }
        let options = try WorkoutDetailOptions.parse(DeviceToolArgs(["split_km": .number(0.5), "max_bpm": .number(190)]))
        #expect(options.splitMeters == 500)
        #expect(options.maxHeartRate == 190)
    }
}
