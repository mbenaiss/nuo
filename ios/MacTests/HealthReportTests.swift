import Foundation
import Testing

/// Paris time, so a night and a day are the ones Alex sees in Santé.
private var paris: Calendar {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "Europe/Paris")!
    return calendar
}

private func at(_ day: Int, _ hour: Int = 0, _ minute: Int = 0, month: Int = 11, year: Int = 2026) -> Date {
    paris.date(from: DateComponents(year: year, month: month, day: day, hour: hour, minute: minute))!
}

private func args(_ pairs: [String: JSONValue]) -> DeviceToolArgs { DeviceToolArgs(pairs) }

struct HealthRangeTests {
    private let now = at(20, 16, 30)

    @Test func daysBackEndsOnToday() throws {
        let window = try HealthRange.window(args(["days": .number(7)]), defaultDays: 30, now: now, calendar: paris)
        #expect(window.days == 7)
        #expect(window.start == at(14))
        #expect(window.end == at(21))
        #expect(HealthRange.days(window, calendar: paris).count == 7)
    }

    @Test func withoutArgumentsTheToolsOwnDefaultApplies() throws {
        let window = try HealthRange.window(args([:]), defaultDays: 14, now: now, calendar: paris)
        #expect(window.days == 14)
        #expect(window.start == at(7))
    }

    @Test func aPeriodOfOneDayIsTheDayItself() throws {
        let window = try HealthRange.window(args(["start": .string("2026-11-18"), "end": .string("2026-11-18")]), defaultDays: 7, now: now, calendar: paris)
        #expect(window.days == 1)
        #expect(window.start == at(18))
        #expect(window.end == at(19))
    }

    @Test func startAloneRunsToToday() throws {
        let window = try HealthRange.window(args(["start": .string("2026-11-16")]), defaultDays: 7, now: now, calendar: paris)
        #expect(window.start == at(16))
        #expect(window.days == 5)
    }

    @Test func endAloneGoesBackTheToolsDefault() throws {
        let window = try HealthRange.window(args(["end": .string("2026-11-10")]), defaultDays: 3, now: now, calendar: paris)
        #expect(window.start == at(8))
        #expect(window.end == at(11))
        #expect(window.days == 3)
    }

    @Test func anEndBeforeTheStartIsRefused() {
        #expect(throws: DeviceToolError.self) {
            try HealthRange.window(args(["start": .string("2026-11-18"), "end": .string("2026-11-02")]), defaultDays: 7, now: now, calendar: paris)
        }
    }

    @Test func aPeriodLongerThanAYearIsCutBack() throws {
        let window = try HealthRange.window(args(["start": .string("2020-01-01")]), defaultDays: 7, now: now, calendar: paris)
        #expect(window.days == HealthRange.maxDays)
        #expect(window.end == at(21))
        #expect(window.shortened)
    }

    @Test func tooManyDaysAreCutBackAndSaidSo() throws {
        let window = try HealthRange.window(args(["days": .number(1_460)]), defaultDays: 90, now: now, calendar: paris)
        #expect(window.days == HealthRange.maxDays)
        #expect(window.shortened)
        guard case let .object(period) = HealthReport.body(BodySnapshot(), window: window, calendar: paris) else { throw DeviceToolError("pas un objet") }
        #expect(period["shortened"] == .bool(true))
    }

    @Test func aPeriodWithinTheCapIsNotShortened() throws {
        #expect(try !HealthRange.window(args(["days": .number(400)]), defaultDays: 90, now: now, calendar: paris).shortened)
        #expect(try !HealthRange.window(args(["start": .string("2026-01-01")]), defaultDays: 90, now: now, calendar: paris).shortened)
    }

    @Test func anImpossibleDateIsRefused() {
        #expect(throws: DeviceToolError.self) {
            try HealthRange.window(args(["start": .string("le 3 du mois dernier")]), defaultDays: 7, now: now, calendar: paris)
        }
    }
}

struct HealthFormatTests {
    @Test func paceReadsAsMinutesPerKilometre() {
        #expect(HealthFormat.pace(secondsPerKm: 278) == "4:38/km")
        #expect(HealthFormat.pace(secondsPerKm: 300) == "5:00/km")
        #expect(HealthFormat.pace(secondsPerKm: 0) == nil)
    }

    @Test func paceComesFromTheDistanceAndTheTime() {
        #expect(HealthFormat.pace(meters: 10_000, seconds: 2780) == "4:38/km")
        #expect(HealthFormat.pace(meters: 0, seconds: 1800) == nil)
    }

    @Test func durationSwitchesToHoursPastSixty() {
        #expect(HealthFormat.duration(seconds: 2_700) == "45 min")
        #expect(HealthFormat.duration(seconds: 4_320) == "1 h 12")
        #expect(HealthFormat.duration(seconds: 0) == "0 min")
    }

    @Test func aMissingDayIsNotAZero() {
        #expect(HealthFormat.mean([8_420, nil, 11_300]) == 9_860)
        #expect(HealthFormat.mean([nil, nil]) == nil)
        #expect(HealthFormat.total([8_420, nil, 11_300]) == 19_720)
        #expect(HealthFormat.total([nil]) == nil)
    }
}

struct HealthSleepTests {
    /// A night of 23:12 → 07:04 as Santé files it: overlapping pieces, several sources, one awake stretch.
    private let night: [SleepPiece] = [
        SleepPiece(start: at(19, 23, 12), end: at(20, 7, 4), stage: .inBed),
        SleepPiece(start: at(19, 23, 25), end: at(20, 0, 40), stage: .core),
        SleepPiece(start: at(20, 0, 40), end: at(20, 1, 55), stage: .deep),
        SleepPiece(start: at(20, 1, 55), end: at(20, 2, 35), stage: .rem),
        SleepPiece(start: at(20, 2, 35), end: at(20, 2, 48), stage: .awake),
        SleepPiece(start: at(20, 2, 48), end: at(20, 6, 50), stage: .core),
    ]

    @Test func aNightBeforeMidnightCountsForTheMorningAfter() {
        let nights = HealthSleep.nights(from: night, calendar: paris)
        #expect(nights.count == 1)
        #expect(nights[0].date == at(20))
        #expect(nights[0].fellAsleep == at(19, 23, 25))
        #expect(nights[0].wokeUp == at(20, 6, 50))
    }

    @Test func phasesAddUpAndTheAwakeStretchIsNotSleep() {
        let n = HealthSleep.nights(from: night, calendar: paris)[0]
        #expect(Int(n.deepSeconds / 60) == 75)
        #expect(Int(n.remSeconds / 60) == 40)
        #expect(Int(n.coreSeconds / 60) == 75 + 242)
        #expect(Int(n.awakeSeconds / 60) == 13)
        #expect(Int(n.inBedSeconds / 60) == 472)
        // The stages run back to back around one 13-minute waking, so the asleep total leaves it out.
        #expect(Int(n.asleepSeconds / 60) == 432)
    }

    @Test func overlappingPiecesFromTwoSourcesAreCountedOnce() {
        let doubled = night + [SleepPiece(start: at(20, 0, 40), end: at(20, 1, 55), stage: .deep)]
        let once = HealthSleep.nights(from: night, calendar: paris)[0]
        #expect(HealthSleep.nights(from: doubled, calendar: paris)[0].deepSeconds == once.deepSeconds)
    }

    @Test func aSourceWithoutPhasesStillGivesATotal() {
        let plain = [SleepPiece(start: at(19, 23, 40), end: at(20, 6, 40), stage: .asleep)]
        let n = HealthSleep.nights(from: plain, calendar: paris)[0]
        #expect(Int(n.asleepSeconds / 60) == 420)
        #expect(n.deepSeconds == 0)
    }

    @Test func anAfternoonNapBelongsToTheNextMorning() {
        let nap = [SleepPiece(start: at(18, 14, 30), end: at(18, 15, 10), stage: .core)]
        #expect(HealthSleep.nights(from: nap, calendar: paris)[0].date == at(19))
    }

    @Test func severalNightsComeBackOldestFirst() {
        let earlier = [SleepPiece(start: at(18, 23, 0), end: at(19, 6, 30), stage: .asleep)]
        let nights = HealthSleep.nights(from: earlier + night, calendar: paris)
        #expect(nights.map(\.date) == [at(19), at(20)])
    }

    @Test func anEmptyPieceIsDropped() {
        let empty = [SleepPiece(start: at(20, 3, 0), end: at(20, 3, 0), stage: .core)]
        #expect(HealthSleep.nights(from: empty, calendar: paris).isEmpty)
    }
}

struct HealthReportTests {
    private let window = HealthWindow(start: at(18), end: at(21), days: 3)

    private var days: [ActivityDay] {
        [
            ActivityDay(date: at(18), steps: 8_420, distanceMeters: 6_310, activeEnergy: 512, restingEnergy: 1_640, exerciseMinutes: 38, standMinutes: 420, flightsClimbed: 9),
            ActivityDay(date: at(19), steps: nil, distanceMeters: nil, activeEnergy: nil, restingEnergy: nil, exerciseMinutes: nil, standMinutes: nil, flightsClimbed: nil),
            ActivityDay(date: at(20), steps: 13_180, distanceMeters: 11_240, activeEnergy: 884, restingEnergy: 1_655, exerciseMinutes: 64, standMinutes: 480, flightsClimbed: 14),
        ]
    }

    @Test func aDayCarriesTheRingsWithKilometresNotMetres() throws {
        guard case let .object(day) = days[0].json(calendar: paris) else { throw DeviceToolError("pas un objet") }
        #expect(day["day"] == .string("2026-11-18"))
        #expect(day["steps"] == .number(8_420))
        #expect(day["distanceKm"] == .number(6.31))
        #expect(day["activeEnergyKcal"] == .number(512))
        #expect(day["exerciseMinutes"] == .number(38))
    }

    @Test func aDayWithoutDataCarriesOnlyItsDate() throws {
        guard case let .object(day) = days[1].json(calendar: paris) else { throw DeviceToolError("pas un objet") }
        #expect(day.keys.sorted() == ["day"])
    }

    @Test func activityAddsUpAndAveragesOverTheDaysThatHaveFigures() throws {
        guard case let .object(out) = HealthReport.activity(days, window: window, calendar: paris),
              case let .object(totals) = out["totals"], case let .object(averages) = out["averages"] else { throw DeviceToolError("pas un objet") }
        #expect(out["from"] == .string("2026-11-18"))
        #expect(out["to"] == .string("2026-11-20"))
        #expect(totals["steps"] == .number(21_600))
        #expect(totals["distanceKm"] == .number(17.6))
        #expect(averages["steps"] == .number(10_800))
        #expect(out["activity"] == .array(days.map { $0.json(calendar: paris) }))
    }

    @Test func theHeartReportCarriesItsAveragesAndVo2Max() throws {
        let heart = [
            HeartDay(date: at(19), restingHeartRate: 52, heartRateVariability: 68, walkingHeartRate: 104, minHeartRate: 46, maxHeartRate: 171, respiratoryRate: 14),
            HeartDay(date: at(20), restingHeartRate: 54, heartRateVariability: 61, walkingHeartRate: 101, minHeartRate: 48, maxHeartRate: 166, respiratoryRate: 15),
        ]
        guard case let .object(out) = HealthReport.heart(heart, vo2Max: 48.3, window: window, calendar: paris),
              case let .object(averages) = out["averages"] else { throw DeviceToolError("pas un objet") }
        #expect(averages["restingBpm"] == .number(53))
        #expect(averages["hrvMs"] == .number(65))
        #expect(out["vo2Max"] == .number(48.3))
    }

    @Test func aSessionCarriesItsPaceComputedFromDistanceAndTime() throws {
        let run = WorkoutSummary(id: "0B7D4C55-9A3E-2D8F-6B1C-7E9012345678", activity: "running", start: at(20, 7, 15), end: at(20, 8, 1),
                                 distanceMeters: 10_050, activeEnergy: 684, averageHeartRate: 158, maxHeartRate: 177, elevationMeters: 112, indoor: nil, source: "Apple Watch d'Alex")
        guard case let .object(out) = run.json(calendar: paris) else { throw DeviceToolError("pas un objet") }
        #expect(out["activity"] == .string("running"))
        #expect(out["distanceKm"] == .number(10.05))
        #expect(out["pace"] == .string("4:35/km"))
        #expect(out["durationMinutes"] == .number(46))
        #expect(out["source"] == .string("Apple Watch d'Alex"))
    }

    @Test func tooManySessionsAreFlaggedTruncated() throws {
        let session = WorkoutSummary(id: "7E901234-5678-4C55-9A3E-2D8F6B1C0B7D", activity: "cycling", start: at(19, 18, 0), end: at(19, 18, 45),
                                     distanceMeters: 21_400, activeEnergy: 520, averageHeartRate: 131, maxHeartRate: 158, elevationMeters: 240, indoor: nil, source: "Apple Watch d'Alex")
        guard case let .object(out) = HealthReport.workouts([session], window: window, truncated: true, calendar: paris),
              case let .object(totals) = out["totals"] else { throw DeviceToolError("pas un objet") }
        #expect(out["truncated"] == .bool(true))
        #expect(totals["distanceKm"] == .number(21.4))
    }

    @Test func theBodySnapshotSaysWhichWayTheWeightWent() throws {
        var body = BodySnapshot()
        body.weightKg = (value: 71.4, date: at(20, 7, 2))
        body.heightCm = (value: 178, date: at(18))
        body.vo2Max = (value: 48.3, date: at(19))
        body.weightAtStartKg = (value: 73.2, date: at(2, 7, 10))
        guard case let .object(out) = body.json(calendar: paris) else { throw DeviceToolError("pas un objet") }
        #expect(out["weightChangeKg"] == .number(-1.8))
        guard case let .object(start) = out["weightAtStartKg"] else { throw DeviceToolError("pas un objet") }
        #expect(start["day"] == .string("2026-11-02"))
        #expect(out["measurements"] == nil)
        #expect(out["bmi"] == .number(22.5))
        guard case let .object(weight) = out["weightKg"] else { throw DeviceToolError("pas un objet") }
        #expect(weight["day"] == .string("2026-11-20"))
    }

    @Test func theBodyReportListsEachWeighingOfThePeriodWithItsDates() throws {
        var body = BodySnapshot()
        body.weightKg = (value: 76.6, date: at(20, 7, 5))
        body.weightAtStartKg = (value: 77.4, date: at(3, 7, 12))
        body.days = HealthBody.days(
            weights: [BodyReading(date: at(3, 7, 12), value: 77.4), BodyReading(date: at(20, 7, 5), value: 76.6)],
            bodyFat: [BodyReading(date: at(20, 7, 5), value: 19.2)],
            leanMass: [BodyReading(date: at(20, 7, 5), value: 61.9)],
            calendar: paris
        )
        let window = HealthWindow(start: at(1), end: at(21), days: 20)
        guard case let .object(out) = HealthReport.body(body, window: window, calendar: paris),
              case let .array(measurements) = out["measurements"] else { throw DeviceToolError("pas un objet") }
        #expect(out["from"] == .string("2026-11-01"))
        #expect(out["to"] == .string("2026-11-20"))
        #expect(out["shortened"] == nil)
        #expect(out["weightChangeKg"] == .number(-0.8))
        #expect(measurements.count == 2)
        guard case let .object(last) = measurements[1] else { throw DeviceToolError("pas un objet") }
        #expect(last["day"] == .string("2026-11-20"))
        #expect(last["bodyFatPercent"] == .number(19.2))
        #expect(last["leanMassKg"] == .number(61.9))
    }

    @Test func theSummaryPutsTodayLastNightAndTheLatestSessionsTogether() throws {
        let nights = [SleepNight(date: at(20), fellAsleep: at(19, 23, 25), wokeUp: at(20, 6, 50), asleepSeconds: 25_920, deepSeconds: 4_500, remSeconds: 2_400, coreSeconds: 19_020, awakeSeconds: 780, inBedSeconds: 28_320)]
        let heart = [HeartDay(date: at(20), restingHeartRate: 54, heartRateVariability: 61, walkingHeartRate: 101, minHeartRate: 48, maxHeartRate: 166, respiratoryRate: 15)]
        let session = WorkoutSummary(id: "2D8F6B1C-7E90-4C55-9A3E-0B7D12345678", activity: "running", start: at(20, 7, 15), end: at(20, 8, 1),
                                     distanceMeters: 10_050, activeEnergy: 684, averageHeartRate: 158, maxHeartRate: 177, elevationMeters: 112, indoor: nil, source: "Apple Watch d'Alex")
        guard case let .object(out) = HealthReport.summary(activity: days, heart: heart, nights: nights, workouts: [session], body: BodySnapshot(), window: window, calendar: paris),
              case let .object(today) = out["today"], case let .object(lastNight) = out["lastNight"] else { throw DeviceToolError("pas un objet") }
        #expect(today["day"] == .string("2026-11-20"))
        #expect(today["steps"] == .number(13_180))
        #expect(lastNight["asleep"] == .string("7 h 12"))
        #expect(out["workoutCount"] == .number(1))
        #expect(out["sleepAverageMinutes"] == .number(432))
    }
}

struct HealthBodyTests {
    @Test func aScalesReadingsMeetOnTheirDayOldestFirst() {
        let days = HealthBody.days(
            weights: [BodyReading(date: at(20, 7, 5), value: 76.6), BodyReading(date: at(12, 7, 40), value: 77.1)],
            bodyFat: [BodyReading(date: at(20, 7, 5), value: 19.2), BodyReading(date: at(12, 7, 40), value: 19.8)],
            leanMass: [BodyReading(date: at(20, 7, 5), value: 61.9)],
            calendar: paris
        )
        #expect(days == [
            BodyDay(date: at(12), weightKg: 77.1, bodyFatPercent: 19.8, leanMassKg: nil),
            BodyDay(date: at(20), weightKg: 76.6, bodyFatPercent: 19.2, leanMassKg: 61.9),
        ])
    }

    @Test func theLastWeighingOfTheDayIsTheOneKept() {
        let days = HealthBody.days(
            weights: [BodyReading(date: at(20, 21, 30), value: 77.5), BodyReading(date: at(20, 7, 5), value: 76.6)],
            bodyFat: [], leanMass: [], calendar: paris
        )
        #expect(days == [BodyDay(date: at(20), weightKg: 77.5)])
    }
}

struct HealthTrendsTests {
    private let now = at(20, 16, 30)

    @Test func byDefaultTheLastFourCalendarYearsCompare() throws {
        let years = try HealthTrends.years(args([:]), now: now, calendar: paris)
        #expect(years.map(\.start) == [at(1, month: 1, year: 2023), at(1, month: 1, year: 2024), at(1, month: 1, year: 2025), at(1, month: 1, year: 2026)])
        #expect(years.map(\.days) == [365, 366, 365, 324])
        #expect(years.last?.end == at(21))
    }

    @Test func aStartInTheMiddleOfAYearCutsTheFirstOne() throws {
        let years = try HealthTrends.years(args(["start": .string("2024-09-01"), "end": .string("2025-03-31")]), now: now, calendar: paris)
        #expect(years.count == 2)
        #expect(years[0].start == at(1, month: 9, year: 2024))
        #expect(years[0].end == at(1, month: 1, year: 2025))
        #expect(years[1].end == at(1, month: 4, year: 2025))
    }

    @Test func anEndAfterTodayStopsToday() throws {
        let years = try HealthTrends.years(args(["start": .string("2026-01-01"), "end": .string("2027-06-30")]), now: now, calendar: paris)
        #expect(years.count == 1)
        #expect(years[0].end == at(21))
    }

    @Test func moreThanSixYearsAreRefusedRatherThanCut() {
        #expect(throws: DeviceToolError.self) { try HealthTrends.years(args(["years": .number(8)]), now: now, calendar: paris) }
        #expect(throws: DeviceToolError.self) { try HealthTrends.years(args(["start": .string("2019-05-01")]), now: now, calendar: paris) }
    }

    @Test func sectionsAndGrainAreChecked() throws {
        #expect(try HealthTrends.sections(args([:])) == Set(HealthSection.allCases))
        #expect(try HealthTrends.sections(args(["sections": .array([.string("sleep"), .string("Body")])])) == [.sleep, .body])
        #expect(throws: DeviceToolError.self) { try HealthTrends.sections(args(["sections": .array([.string("stress")])])) }
        #expect(try HealthTrends.byMonth(args(["by": .string("month")])))
        #expect(try !HealthTrends.byMonth(args([:])))
        #expect(throws: DeviceToolError.self) { try HealthTrends.byMonth(args(["by": .string("week")])) }
    }

    @Test func aYearIsCutIntoItsMonths() {
        let months = HealthTrends.slices(from: at(15, month: 10, year: 2026), to: at(21), by: .month, calendar: paris)
        #expect(months.map(\.start) == [at(15, month: 10, year: 2026), at(1, month: 11, year: 2026)])
        #expect(months.map(\.days) == [17, 20])
    }

    @Test func weightIsComparedOnItsWholeYearNotOneDelta() throws {
        let days = [
            BodyDay(date: at(8, month: 1, year: 2025), weightKg: 74.8, bodyFatPercent: 18.1),
            BodyDay(date: at(14, month: 6, year: 2025), weightKg: 76.0),
            BodyDay(date: at(29, month: 12, year: 2025), weightKg: 77.3, bodyFatPercent: 20.4),
        ]
        guard case let .object(body) = HealthTrends.body(days, calendar: paris),
              case let .object(weight) = body["weightKg"], case let .object(first) = weight["first"] else { throw DeviceToolError("pas un objet") }
        #expect(body["weighings"] == .number(3))
        #expect(weight["average"] == .number(76.03))
        #expect(weight["min"] == .number(74.8))
        #expect(weight["max"] == .number(77.3))
        #expect(weight["change"] == .number(2.5))
        #expect(first["day"] == .string("2025-01-08"))
        guard case let .object(fat) = body["bodyFatPercent"] else { throw DeviceToolError("pas un objet") }
        #expect(fat["readings"] == .number(2))
        #expect(body["leanMassKg"] == nil)
    }

    @Test func aYearWithoutWeighingSaysSoInsteadOfStayingSilent() throws {
        guard case let .object(body) = HealthTrends.body([], calendar: paris) else { throw DeviceToolError("pas un objet") }
        #expect(body["weighings"] == .number(0))
        #expect(body["weightKg"] == nil)
    }

    @Test func bedtimesAroundMidnightAverageToMidnight() throws {
        let nights = [
            SleepNight(date: at(19), fellAsleep: at(18, 23, 30), wokeUp: at(19, 7, 0), asleepSeconds: 7 * 3600, deepSeconds: 3_600, remSeconds: 0, coreSeconds: 0, awakeSeconds: 0, inBedSeconds: 0),
            SleepNight(date: at(20), fellAsleep: at(20, 0, 30), wokeUp: at(20, 6, 0), asleepSeconds: 5 * 3600, deepSeconds: 0, remSeconds: 0, coreSeconds: 0, awakeSeconds: 0, inBedSeconds: 0),
        ]
        guard case let .object(sleep) = HealthTrends.sleep(nights, calendar: paris) else { throw DeviceToolError("pas un objet") }
        #expect(sleep["nights"] == .number(2))
        #expect(sleep["averageBedtime"] == .string("00:00"))
        #expect(sleep["averageWakeTime"] == .string("06:30"))
        #expect(sleep["averageAsleep"] == .string("6 h 00"))
        // A night without phases does not pull the deep-sleep average down.
        #expect(sleep["averageDeepMinutes"] == .number(60))
        #expect(sleep["nightsUnder6h"] == .number(1))
        #expect(sleep["nights7hOrMore"] == .number(1))
    }

    @Test func aNightInBedWithoutSleepIsLeftOutOfTheAverages() throws {
        let nights = [
            SleepNight(date: at(19), fellAsleep: at(18, 23, 30), wokeUp: at(19, 7, 0), asleepSeconds: 7 * 3600, deepSeconds: 0, remSeconds: 0, coreSeconds: 0, awakeSeconds: 0, inBedSeconds: 0),
            SleepNight(date: at(20), fellAsleep: nil, wokeUp: nil, asleepSeconds: 0, deepSeconds: 0, remSeconds: 0, coreSeconds: 0, awakeSeconds: 0, inBedSeconds: 8 * 3600),
        ]
        guard case let .object(sleep) = HealthTrends.sleep(nights, calendar: paris) else { throw DeviceToolError("pas un objet") }
        #expect(sleep["nights"] == .number(1))
        #expect(sleep["nightsWithoutSleepData"] == .number(1))
        #expect(sleep["averageAsleepMinutes"] == .number(420))
        #expect(sleep["nightsUnder6h"] == .number(0))
    }

    @Test func activityGivesDailyAveragesAndExercisePerWeek() throws {
        let days = [
            ActivityDay(date: at(18), steps: 12_400, distanceMeters: 9_100, activeEnergy: 640, restingEnergy: nil, exerciseMinutes: 45, standMinutes: nil, flightsClimbed: nil),
            ActivityDay(date: at(19), steps: nil, distanceMeters: nil, activeEnergy: nil, restingEnergy: nil, exerciseMinutes: nil, standMinutes: nil, flightsClimbed: nil),
            ActivityDay(date: at(20), steps: 6_800, distanceMeters: 5_000, activeEnergy: 380, restingEnergy: nil, exerciseMinutes: 15, standMinutes: nil, flightsClimbed: nil),
        ]
        guard case let .object(activity) = HealthTrends.activity(days), case let .object(perDay) = activity["perDay"] else { throw DeviceToolError("pas un objet") }
        #expect(activity["daysWithData"] == .number(2))
        #expect(perDay["steps"] == .number(9_600))
        #expect(activity["exerciseMinutesPerWeek"] == .number(210))
        #expect(activity["daysWith30MinExercise"] == .number(1))
        #expect(activity["daysOver10000Steps"] == .number(1))
    }

    private func session(_ activity: String, day: Int, minutes: Double, km: Double?) -> WorkoutSummary {
        WorkoutSummary(id: "\(activity)-\(day)", activity: activity, start: at(day, 7, 0), end: at(day, 7, 0).addingTimeInterval(minutes * 60),
                       distanceMeters: km.map { $0 * 1000 }, activeEnergy: nil, averageHeartRate: nil, maxHeartRate: nil, elevationMeters: nil, indoor: nil, source: "Apple Watch d'Alex")
    }

    @Test func workoutsAreSplitByTypeWithPaceOrSpeed() throws {
        let sessions = [
            session("running", day: 2, minutes: 50, km: 10),
            session("running", day: 9, minutes: 100, km: 20),
            session("cycling", day: 5, minutes: 120, km: 60),
            session("strength", day: 6, minutes: 45, km: nil),
        ]
        let window = HealthWindow(start: at(1), end: at(15), days: 14)
        guard case let .object(out) = HealthTrends.workouts(sessions, window: window, byType: true),
              case let .array(types) = out["byType"],
              case let .object(running) = types[0], case let .object(cycling) = types[1] else { throw DeviceToolError("pas un objet") }
        #expect(out["count"] == .number(4))
        #expect(out["perWeek"] == .number(2))
        #expect(out["totalMinutes"] == .number(315))
        #expect(running["activity"] == .string("running"))
        #expect(running["pace"] == .string("5:00/km"))
        #expect(running["longestKm"] == .number(20))
        #expect(cycling["speedKmh"] == .number(30))
        #expect(cycling["pace"] == nil)
        guard case let .object(monthly) = HealthTrends.workouts(sessions, window: window, byType: false) else { throw DeviceToolError("pas un objet") }
        #expect(monthly["byType"] == nil)
    }

    @Test func monthsComeInsideTheirYearAndAPartialYearIsFlagged() throws {
        let year = HealthWindow(start: at(1, month: 10, year: 2026), end: at(21), days: 51)
        var data = HealthPeriodData()
        data.body = [BodyDay(date: at(4, month: 10, year: 2026), weightKg: 77.2), BodyDay(date: at(20), weightKg: 76.6)]
        guard case let .object(out) = HealthTrends.report([(window: year, data: data)], byMonth: true, sections: [.body], calendar: paris),
              case let .array(years) = out["years"], case let .object(first) = years[0],
              case let .array(months) = first["months"], case let .object(october) = months[0], case let .object(november) = months[1] else { throw DeviceToolError("pas un objet") }
        #expect(out["by"] == .string("month"))
        #expect(out["sections"] == .array([.string("body")]))
        #expect(first["period"] == .string("2026"))
        #expect(first["partial"] == .bool(true))
        #expect(first["sleep"] == nil)
        #expect(october["period"] == .string("2026-10"))
        #expect(october["partial"] == nil)
        #expect(november["partial"] == .bool(true))
        guard case let .object(body) = november["body"], case let .object(yearBody) = first["body"] else { throw DeviceToolError("pas un objet") }
        #expect(body["weighings"] == .number(1))
        #expect(body["weightKg"] == .number(76.6))
        guard case let .object(yearWeight) = yearBody["weightKg"] else { throw DeviceToolError("pas un objet") }
        #expect(yearWeight["average"] == .number(76.9))
    }
}
