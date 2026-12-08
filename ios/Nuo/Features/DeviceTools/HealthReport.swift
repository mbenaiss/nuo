import Foundation

/// The period a `health_*` tool reads.
struct HealthWindow: Equatable, Sendable {
    let start: Date
    /// Exclusive: the start of the day after the last one read.
    let end: Date
    let days: Int
    /// The period asked for ran past `HealthRange.maxDays`: only its last days are read.
    var shortened = false
}

/// Turns the `days` / `start` / `end` arguments of the health tools into whole local days.
enum HealthRange {
    static let maxDays = 400

    static func window(_ args: DeviceToolArgs, defaultDays: Int, key: String = "days", now: Date = Date(), calendar: Calendar = .current) throws -> HealthWindow {
        let today = calendar.startOfDay(for: now)
        let startArg = try DeviceToolDate.require(args, "start")
        let endArg = try DeviceToolDate.require(args, "end")
        if startArg == nil, endArg == nil {
            let days = args.int(key, default: defaultDays, range: 1...maxDays)
            let start = calendar.date(byAdding: .day, value: -(days - 1), to: today) ?? today
            var out = window(start: start, lastDay: today, calendar: calendar)
            out.shortened = (args.number(key)?.rounded() ?? 0) > Double(maxDays)
            return out
        }
        let lastDay = calendar.startOfDay(for: endArg?.date ?? now)
        let start = calendar.startOfDay(for: startArg?.date ?? calendar.date(byAdding: .day, value: -(defaultDays - 1), to: lastDay) ?? lastDay)
        guard lastDay >= start else { throw DeviceToolError("end doit être après start.") }
        return window(start: start, lastDay: lastDay, calendar: calendar)
    }

    private static func window(start: Date, lastDay: Date, calendar: Calendar) -> HealthWindow {
        let span = (calendar.dateComponents([.day], from: start, to: lastDay).day ?? 0) + 1
        let days = min(max(span, 1), maxDays)
        let first = days == span ? start : calendar.date(byAdding: .day, value: -(days - 1), to: lastDay) ?? start
        let end = calendar.date(byAdding: .day, value: 1, to: lastDay) ?? lastDay
        return HealthWindow(start: first, end: end, days: days, shortened: days != span)
    }

    /// The local days of the window, oldest first.
    static func days(_ window: HealthWindow, calendar: Calendar = .current) -> [Date] {
        var out: [Date] = []
        var day = window.start
        while day < window.end, out.count < maxDays {
            out.append(day)
            guard let next = calendar.date(byAdding: .day, value: 1, to: day) else { break }
            day = next
        }
        return out
    }
}

/// How health figures reach the bots: numbers rounded the way one reads them, French names for the rest.
enum HealthFormat {
    static func day(_ date: Date, calendar: Calendar = .current) -> String {
        DeviceToolDate.format(date, dayOnly: true, timeZone: calendar.timeZone)
    }

    static func time(_ date: Date, calendar: Calendar = .current) -> String {
        DeviceToolDate.format(date, timeZone: calendar.timeZone)
    }

    /// Minutes and seconds per kilometre, as a runner reads a pace.
    static func pace(secondsPerKm: Double) -> String? {
        guard secondsPerKm.isFinite, secondsPerKm > 0, secondsPerKm < 36_000 else { return nil }
        let total = Int(secondsPerKm.rounded())
        return String(format: "%d:%02d/km", total / 60, total % 60)
    }

    static func pace(meters: Double, seconds: Double) -> String? {
        guard meters > 0, seconds > 0 else { return nil }
        return pace(secondsPerKm: seconds / (meters / 1000))
    }

    static func duration(seconds: Double) -> String? {
        guard seconds.isFinite, seconds >= 0 else { return nil }
        let minutes = Int((seconds / 60).rounded())
        return minutes >= 60 ? "\(minutes / 60) h \(String(format: "%02d", minutes % 60))" : "\(minutes) min"
    }

    static func rounded(_ value: Double?, _ places: Int) -> JSONValue? {
        guard let value, value.isFinite else { return nil }
        return .rounded(value, places)
    }

    /// Averages over the days that have a figure: a missing day is not a zero.
    static func mean(_ values: [Double?]) -> Double? {
        let known = values.compactMap { $0 }
        guard !known.isEmpty else { return nil }
        return known.reduce(0, +) / Double(known.count)
    }

    static func total(_ values: [Double?]) -> Double? {
        let known = values.compactMap { $0 }
        return known.isEmpty ? nil : known.reduce(0, +)
    }
}

/// One day of the rings: what the iPhone and the watch counted.
struct ActivityDay: Equatable, Sendable {
    let date: Date
    var steps: Double?
    var distanceMeters: Double?
    var activeEnergy: Double?
    var restingEnergy: Double?
    var exerciseMinutes: Double?
    var standMinutes: Double?
    var flightsClimbed: Double?

    func json(calendar: Calendar = .current) -> JSONValue {
        .fields([
            "day": .string(HealthFormat.day(date, calendar: calendar)),
            "steps": HealthFormat.rounded(steps, 0),
            "distanceKm": HealthFormat.rounded(distanceMeters.map { $0 / 1000 }, 2),
            "activeEnergyKcal": HealthFormat.rounded(activeEnergy, 0),
            "restingEnergyKcal": HealthFormat.rounded(restingEnergy, 0),
            "exerciseMinutes": HealthFormat.rounded(exerciseMinutes, 0),
            "standMinutes": HealthFormat.rounded(standMinutes, 0),
            "flightsClimbed": HealthFormat.rounded(flightsClimbed, 0),
        ])
    }
}

/// One day of the heart: the figures Santé computes per day, not the raw beats.
struct HeartDay: Equatable, Sendable {
    let date: Date
    var restingHeartRate: Double?
    var heartRateVariability: Double?
    var walkingHeartRate: Double?
    var minHeartRate: Double?
    var maxHeartRate: Double?
    var respiratoryRate: Double?

    func json(calendar: Calendar = .current) -> JSONValue {
        .fields([
            "day": .string(HealthFormat.day(date, calendar: calendar)),
            "restingBpm": HealthFormat.rounded(restingHeartRate, 0),
            "hrvMs": HealthFormat.rounded(heartRateVariability, 0),
            "walkingBpm": HealthFormat.rounded(walkingHeartRate, 0),
            "minBpm": HealthFormat.rounded(minHeartRate, 0),
            "maxBpm": HealthFormat.rounded(maxHeartRate, 0),
            "breathsPerMinute": HealthFormat.rounded(respiratoryRate, 0),
        ])
    }
}

/// A piece of sleep as Santé stores it: one stage, from one source, over one stretch of time.
struct SleepPiece: Equatable, Sendable {
    enum Stage: String, Sendable, CaseIterable {
        case awake, core, deep, rem, asleep, inBed
    }

    let start: Date
    let end: Date
    let stage: Stage

    var seconds: Double { max(0, end.timeIntervalSince(start)) }
}

/// One night, pieces of sleep merged into the figures a bot reads.
struct SleepNight: Equatable, Sendable {
    /// The day the night belongs to: the morning one wakes up.
    let date: Date
    let fellAsleep: Date?
    let wokeUp: Date?
    var asleepSeconds: Double
    var deepSeconds: Double
    var remSeconds: Double
    var coreSeconds: Double
    var awakeSeconds: Double
    var inBedSeconds: Double

    func json(calendar: Calendar = .current) -> JSONValue {
        .fields([
            "day": .string(HealthFormat.day(date, calendar: calendar)),
            "asleep": .str(HealthFormat.duration(seconds: asleepSeconds)),
            "asleepMinutes": HealthFormat.rounded(asleepSeconds / 60, 0),
            "fellAsleep": .str(fellAsleep.map { HealthFormat.time($0, calendar: calendar) }),
            "wokeUp": .str(wokeUp.map { HealthFormat.time($0, calendar: calendar) }),
            "deepMinutes": HealthFormat.rounded(deepSeconds > 0 ? deepSeconds / 60 : nil, 0),
            "remMinutes": HealthFormat.rounded(remSeconds > 0 ? remSeconds / 60 : nil, 0),
            "coreMinutes": HealthFormat.rounded(coreSeconds > 0 ? coreSeconds / 60 : nil, 0),
            "awakeMinutes": HealthFormat.rounded(awakeSeconds > 0 ? awakeSeconds / 60 : nil, 0),
            "inBedMinutes": HealthFormat.rounded(inBedSeconds > 0 ? inBedSeconds / 60 : nil, 0),
        ])
    }
}

/// Builds the nights out of the sleep samples: Santé keeps one sample per stage and per source, so a night arrives
/// as dozens of overlapping pieces that have to be merged before anything is counted.
enum HealthSleep {
    /// A night runs from noon to noon: everything one sleeps before midday counts for that morning.
    static func night(of date: Date, calendar: Calendar = .current) -> Date {
        let hour = calendar.component(.hour, from: date)
        let day = calendar.startOfDay(for: date)
        return hour < 12 ? day : calendar.date(byAdding: .day, value: 1, to: day) ?? day
    }

    static func nights(from pieces: [SleepPiece], calendar: Calendar = .current) -> [SleepNight] {
        let usable = pieces.filter { $0.seconds > 0 }
        let grouped = Dictionary(grouping: usable) { night(of: $0.start, calendar: calendar) }
        return grouped.keys.sorted().map { day in
            let night = grouped[day] ?? []
            let asleep = night.filter { $0.stage != .awake && $0.stage != .inBed }
            let merged = union(asleep)
            var out = SleepNight(
                date: day,
                fellAsleep: merged.first?.lowerBound,
                wokeUp: merged.last?.upperBound,
                asleepSeconds: seconds(merged),
                deepSeconds: seconds(union(night.filter { $0.stage == .deep })),
                remSeconds: seconds(union(night.filter { $0.stage == .rem })),
                coreSeconds: seconds(union(night.filter { $0.stage == .core })),
                awakeSeconds: seconds(union(night.filter { $0.stage == .awake })),
                inBedSeconds: seconds(union(night.filter { $0.stage == .inBed }))
            )
            // A source that only says « asleep » gives no phases: the total still holds.
            if out.deepSeconds + out.remSeconds + out.coreSeconds > out.asleepSeconds { out.asleepSeconds = out.deepSeconds + out.remSeconds + out.coreSeconds }
            return out
        }
    }

    /// The stretches of time covered by the pieces, overlaps counted once.
    static func union(_ pieces: [SleepPiece]) -> [ClosedRange<Date>] {
        var out: [ClosedRange<Date>] = []
        for piece in pieces.sorted(by: { $0.start < $1.start }) {
            if let last = out.last, piece.start <= last.upperBound {
                out[out.count - 1] = last.lowerBound...max(last.upperBound, piece.end)
            } else {
                out.append(piece.start...piece.end)
            }
        }
        return out
    }

    private static func seconds(_ ranges: [ClosedRange<Date>]) -> Double {
        ranges.reduce(0) { $0 + $1.upperBound.timeIntervalSince($1.lowerBound) }
    }
}

/// A session Santé recorded: a run, a ride, a swim, a session of anything.
struct WorkoutSummary: Equatable, Sendable {
    let id: String
    let activity: String
    let start: Date
    let end: Date
    var distanceMeters: Double?
    var activeEnergy: Double?
    var averageHeartRate: Double?
    var maxHeartRate: Double?
    var elevationMeters: Double?
    var indoor: Bool?
    var source: String?

    var seconds: Double { max(0, end.timeIntervalSince(start)) }

    func json(calendar: Calendar = .current) -> JSONValue {
        .fields([
            "id": .string(id),
            "activity": .string(activity),
            "start": .string(HealthFormat.time(start, calendar: calendar)),
            "duration": .str(HealthFormat.duration(seconds: seconds)),
            "durationMinutes": HealthFormat.rounded(seconds / 60, 0),
            "distanceKm": HealthFormat.rounded(distanceMeters.map { $0 / 1000 }, 2),
            "pace": .str(distanceMeters.flatMap { HealthFormat.pace(meters: $0, seconds: seconds) }),
            "activeEnergyKcal": HealthFormat.rounded(activeEnergy, 0),
            "averageBpm": HealthFormat.rounded(averageHeartRate, 0),
            "maxBpm": HealthFormat.rounded(maxHeartRate, 0),
            "elevationGainM": HealthFormat.rounded(elevationMeters, 0),
            "indoor": indoor == true ? .bool(true) : nil,
            "source": .str(source),
        ])
    }
}

/// One reading of a body measurement, as Santé stores it.
struct BodyReading: Equatable, Sendable {
    let date: Date
    let value: Double
}

/// One day of body measurements: the last reading of each one that day.
struct BodyDay: Equatable, Sendable {
    let date: Date
    var weightKg: Double?
    var bodyFatPercent: Double?
    var leanMassKg: Double?

    func json(calendar: Calendar = .current) -> JSONValue {
        .fields([
            "day": .string(HealthFormat.day(date, calendar: calendar)),
            "weightKg": HealthFormat.rounded(weightKg, 2),
            "bodyFatPercent": HealthFormat.rounded(bodyFatPercent, 1),
            "leanMassKg": HealthFormat.rounded(leanMassKg, 1),
        ])
    }
}

/// Puts a scale's readings together day by day: weight, body fat and lean mass arrive as separate samples.
enum HealthBody {
    static func days(weights: [BodyReading], bodyFat: [BodyReading], leanMass: [BodyReading], calendar: Calendar = .current) -> [BodyDay] {
        var out: [Date: BodyDay] = [:]
        func put(_ readings: [BodyReading], _ set: (inout BodyDay, Double) -> Void) {
            for reading in readings.sorted(by: { $0.date < $1.date }) {
                let day = calendar.startOfDay(for: reading.date)
                var entry = out[day] ?? BodyDay(date: day)
                set(&entry, reading.value)
                out[day] = entry
            }
        }
        put(weights) { $0.weightKg = $1 }
        put(bodyFat) { $0.bodyFatPercent = $1 }
        put(leanMass) { $0.leanMassKg = $1 }
        return out.keys.sorted().compactMap { out[$0] }
    }
}

/// The measurements, each one as of its last reading up to the end of the period.
struct BodySnapshot: Equatable, Sendable {
    var weightKg: (value: Double, date: Date)?
    var heightCm: (value: Double, date: Date)?
    var bodyFatPercent: (value: Double, date: Date)?
    var leanMassKg: (value: Double, date: Date)?
    var vo2Max: (value: Double, date: Date)?
    /// The first weighing of the period, which the change is measured from.
    var weightAtStartKg: (value: Double, date: Date)?
    /// Day by day over the period, oldest first; nil when the answer leaves the history out.
    var days: [BodyDay]?

    static func == (a: BodySnapshot, b: BodySnapshot) -> Bool { a.json() == b.json() }

    func json(calendar: Calendar = .current) -> JSONValue {
        let measure = { (m: (value: Double, date: Date)?, places: Int) -> JSONValue? in
            guard let m else { return nil }
            return .fields(["value": .rounded(m.value, places), "day": .string(HealthFormat.day(m.date, calendar: calendar))])
        }
        let bmi: JSONValue? = {
            guard let weight = weightKg?.value, let height = heightCm?.value, height > 0 else { return nil }
            return .rounded(weight / pow(height / 100, 2), 1)
        }()
        return .fields([
            "weightKg": measure(weightKg, 2),
            "weightAtStartKg": measure(weightAtStartKg, 2),
            "weightChangeKg": HealthFormat.rounded(weightKg.flatMap { w in weightAtStartKg.map { w.value - $0.value } }, 2),
            "heightCm": measure(heightCm, 0),
            "bmi": bmi,
            "bodyFatPercent": measure(bodyFatPercent, 1),
            "leanMassKg": measure(leanMassKg, 1),
            "vo2Max": measure(vo2Max, 1),
            "measurements": days.map { .array($0.map { $0.json(calendar: calendar) }) },
        ])
    }
}

/// The tools' answers: days, nights and sessions, with the totals a bot would otherwise compute itself.
enum HealthReport {
    static func period(_ window: HealthWindow, calendar: Calendar = .current) -> KeyValuePairs<String, JSONValue?> {
        [
            "from": .string(HealthFormat.day(window.start, calendar: calendar)),
            "to": .string(HealthFormat.day(calendar.date(byAdding: .day, value: -1, to: window.end) ?? window.start, calendar: calendar)),
            "days": .number(Double(window.days)),
            "shortened": window.shortened ? .bool(true) : nil,
        ]
    }

    static func body(_ body: BodySnapshot, window: HealthWindow, calendar: Calendar = .current) -> JSONValue {
        var out = object(period(window, calendar: calendar))
        if case let .object(fields) = body.json(calendar: calendar) { out.merge(fields) { _, new in new } }
        return .object(out)
    }

    static func activity(_ days: [ActivityDay], window: HealthWindow, calendar: Calendar = .current) -> JSONValue {
        var out = object(period(window, calendar: calendar))
        out["days"] = .number(Double(window.days))
        out["averages"] = .fields([
            "steps": HealthFormat.rounded(HealthFormat.mean(days.map(\.steps)), 0),
            "distanceKm": HealthFormat.rounded(HealthFormat.mean(days.map { $0.distanceMeters.map { $0 / 1000 } }), 2),
            "activeEnergyKcal": HealthFormat.rounded(HealthFormat.mean(days.map(\.activeEnergy)), 0),
            "exerciseMinutes": HealthFormat.rounded(HealthFormat.mean(days.map(\.exerciseMinutes)), 0),
        ])
        out["totals"] = .fields([
            "steps": HealthFormat.rounded(HealthFormat.total(days.map(\.steps)), 0),
            "distanceKm": HealthFormat.rounded(HealthFormat.total(days.map { $0.distanceMeters.map { $0 / 1000 } }), 1),
            "activeEnergyKcal": HealthFormat.rounded(HealthFormat.total(days.map(\.activeEnergy)), 0),
            "exerciseMinutes": HealthFormat.rounded(HealthFormat.total(days.map(\.exerciseMinutes)), 0),
        ])
        out["activity"] = .array(days.map { $0.json(calendar: calendar) })
        return .object(out)
    }

    static func heart(_ days: [HeartDay], vo2Max: Double?, window: HealthWindow, calendar: Calendar = .current) -> JSONValue {
        var out = object(period(window, calendar: calendar))
        out["averages"] = .fields([
            "restingBpm": HealthFormat.rounded(HealthFormat.mean(days.map(\.restingHeartRate)), 0),
            "hrvMs": HealthFormat.rounded(HealthFormat.mean(days.map(\.heartRateVariability)), 0),
            "walkingBpm": HealthFormat.rounded(HealthFormat.mean(days.map(\.walkingHeartRate)), 0),
        ])
        if let vo2Max { out["vo2Max"] = .rounded(vo2Max, 1) }
        out["heart"] = .array(days.map { $0.json(calendar: calendar) })
        return .object(out)
    }

    static func sleep(_ nights: [SleepNight], window: HealthWindow, calendar: Calendar = .current) -> JSONValue {
        var out = object(period(window, calendar: calendar))
        let average = HealthFormat.mean(nights.map { $0.asleepSeconds })
        out["averageAsleep"] = .str(average.flatMap { HealthFormat.duration(seconds: $0) })
        out["averageAsleepMinutes"] = HealthFormat.rounded(average.map { $0 / 60 }, 0)
        out["nights"] = .array(nights.map { $0.json(calendar: calendar) })
        return .object(out)
    }

    static func workouts(_ workouts: [WorkoutSummary], window: HealthWindow, truncated: Bool = false, calendar: Calendar = .current) -> JSONValue {
        var out = object(period(window, calendar: calendar))
        out["count"] = .number(Double(workouts.count))
        if truncated { out["truncated"] = .bool(true) }
        out["totals"] = .fields([
            "minutes": HealthFormat.rounded(HealthFormat.total(workouts.map { $0.seconds / 60 }), 0),
            "distanceKm": HealthFormat.rounded(HealthFormat.total(workouts.map { $0.distanceMeters.map { $0 / 1000 } }), 1),
            "activeEnergyKcal": HealthFormat.rounded(HealthFormat.total(workouts.map(\.activeEnergy)), 0),
        ])
        out["workouts"] = .array(workouts.map { $0.json(calendar: calendar) })
        return .object(out)
    }

    /// The one-call overview: today and the days behind it, last night, the heart, the latest sessions.
    static func summary(activity: [ActivityDay], heart: [HeartDay], nights: [SleepNight], workouts: [WorkoutSummary],
                        body: BodySnapshot, window: HealthWindow, calendar: Calendar = .current) -> JSONValue {
        var out = object(period(window, calendar: calendar))
        let today = calendar.startOfDay(for: calendar.date(byAdding: .day, value: -1, to: window.end) ?? window.start)
        out["today"] = (activity.first { calendar.isDate($0.date, inSameDayAs: today) } ?? activity.last)?.json(calendar: calendar)
        out["activityAverages"] = .fields([
            "steps": HealthFormat.rounded(HealthFormat.mean(activity.map(\.steps)), 0),
            "distanceKm": HealthFormat.rounded(HealthFormat.mean(activity.map { $0.distanceMeters.map { $0 / 1000 } }), 2),
            "activeEnergyKcal": HealthFormat.rounded(HealthFormat.mean(activity.map(\.activeEnergy)), 0),
            "exerciseMinutes": HealthFormat.rounded(HealthFormat.mean(activity.map(\.exerciseMinutes)), 0),
        ])
        out["lastNight"] = nights.last?.json(calendar: calendar)
        out["sleepAverageMinutes"] = HealthFormat.rounded(HealthFormat.mean(nights.map { $0.asleepSeconds / 60 }), 0)
        out["heartAverages"] = .fields([
            "restingBpm": HealthFormat.rounded(HealthFormat.mean(heart.map(\.restingHeartRate)), 0),
            "hrvMs": HealthFormat.rounded(HealthFormat.mean(heart.map(\.heartRateVariability)), 0),
        ])
        out["lastHeartDay"] = heart.last?.json(calendar: calendar)
        out["body"] = body.json(calendar: calendar)
        out["workoutCount"] = .number(Double(workouts.count))
        out["lastWorkouts"] = .array(workouts.suffix(5).reversed().map { $0.json(calendar: calendar) })
        return .object(out)
    }

    static func object(_ fields: KeyValuePairs<String, JSONValue?>) -> [String: JSONValue] {
        guard case let .object(o) = JSONValue.fields(fields) else { return [:] }
        return o
    }
}

/// The parts of Santé the year-on-year comparison can read; each one left out is not read at all.
enum HealthSection: String, CaseIterable, Sendable {
    case body, activity, heart, sleep, workouts
}

/// Everything read over one stretch of time, for the comparison across years.
struct HealthPeriodData: Sendable {
    var activity: [ActivityDay] = []
    var heart: [HeartDay] = []
    var vo2Max: [BodyReading] = []
    var nights: [SleepNight] = []
    var workouts: [WorkoutSummary] = []
    var body: [BodyDay] = []

    func within(_ window: HealthWindow) -> HealthPeriodData {
        let inside = { (date: Date) in date >= window.start && date < window.end }
        return HealthPeriodData(
            activity: activity.filter { inside($0.date) },
            heart: heart.filter { inside($0.date) },
            vo2Max: vo2Max.filter { inside($0.date) },
            nights: nights.filter { inside($0.date) },
            workouts: workouts.filter { inside($0.start) },
            body: body.filter { inside($0.date) }
        )
    }
}

/// Compares years, or the months inside them, over periods longer than the other tools read. Every figure says
/// what it rests on (days, nights, weighings, sessions), so a partial year is never read as a bad one.
enum HealthTrends {
    static let maxYears = 6
    static let defaultYears = 4

    /// One window per calendar year, the first and the last cut to the period asked for.
    static func years(_ args: DeviceToolArgs, now: Date = Date(), calendar: Calendar = .current) throws -> [HealthWindow] {
        let today = calendar.startOfDay(for: now)
        let startArg = try DeviceToolDate.require(args, "start")
        let endArg = try DeviceToolDate.require(args, "end")
        let lastDay = min(calendar.startOfDay(for: endArg?.date ?? now), today)
        let start: Date
        if let startArg {
            start = calendar.startOfDay(for: startArg.date)
        } else {
            if let asked = args.number("years"), asked.rounded() > Double(maxYears) {
                throw DeviceToolError("\(maxYears) années au plus par appel : découpe la période en plusieurs appels.")
            }
            let count = args.int("years", default: defaultYears, range: 1...maxYears)
            let year = calendar.component(.year, from: lastDay) - count + 1
            start = calendar.date(from: DateComponents(year: year, month: 1, day: 1)) ?? lastDay
        }
        guard lastDay >= start else { throw DeviceToolError("end doit être après start.") }
        let end = calendar.date(byAdding: .day, value: 1, to: lastDay) ?? lastDay
        let out = slices(from: start, to: end, by: .year, calendar: calendar)
        guard out.count <= maxYears else {
            throw DeviceToolError("\(maxYears) années au plus par appel : découpe la période en plusieurs appels.")
        }
        return out
    }

    static func sections(_ args: DeviceToolArgs) throws -> Set<HealthSection> {
        guard let names = args.strings("sections"), !names.isEmpty else { return Set(HealthSection.allCases) }
        var out = Set<HealthSection>()
        for name in names {
            guard let section = HealthSection(rawValue: name.lowercased()) else {
                throw DeviceToolError("Partie inconnue \(name) : body, activity, heart, sleep ou workouts.")
            }
            out.insert(section)
        }
        return out
    }

    static func byMonth(_ args: DeviceToolArgs) throws -> Bool {
        switch args.string("by")?.lowercased() {
        case nil, "year": false
        case "month": true
        case let other?: throw DeviceToolError("by vaut year ou month, pas \(other).")
        }
    }

    /// Cuts [start, end) at each new year or month.
    static func slices(from start: Date, to end: Date, by component: Calendar.Component, calendar: Calendar = .current) -> [HealthWindow] {
        var out: [HealthWindow] = []
        var from = start
        while from < end {
            guard let next = calendar.dateInterval(of: component, for: from)?.end, next > from else { break }
            let until = min(next, end)
            out.append(HealthWindow(start: from, end: until, days: dayCount(from, until, calendar: calendar)))
            from = until
        }
        return out
    }

    static func report(_ years: [(window: HealthWindow, data: HealthPeriodData)], byMonth: Bool, sections: Set<HealthSection>,
                       calendar: Calendar = .current) -> JSONValue {
        let periods: [JSONValue] = years.map { year in
            guard case var .object(out) = period(year.data, window: year.window, by: .year, sections: sections, detail: true, calendar: calendar) else { return .null }
            if byMonth {
                out["months"] = .array(slices(from: year.window.start, to: year.window.end, by: .month, calendar: calendar).map { month in
                    period(year.data.within(month), window: month, by: .month, sections: sections, detail: false, calendar: calendar)
                })
            }
            return .object(out)
        }
        var out = HealthReport.object([
            "from": years.first.map { .string(HealthFormat.day($0.window.start, calendar: calendar)) },
            "to": years.last.map { .string(HealthFormat.day(lastDay(of: $0.window, calendar: calendar), calendar: calendar)) },
            "by": .string(byMonth ? "month" : "year"),
        ])
        out["sections"] = .array(HealthSection.allCases.filter(sections.contains).map { .string($0.rawValue) })
        out["years"] = .array(periods)
        return .object(out)
    }

    static func period(_ data: HealthPeriodData, window: HealthWindow, by component: Calendar.Component, sections: Set<HealthSection>,
                       detail: Bool, calendar: Calendar = .current) -> JSONValue {
        let year = calendar.component(.year, from: window.start)
        let label = component == .month ? String(format: "%04d-%02d", year, calendar.component(.month, from: window.start)) : String(year)
        let full = calendar.dateInterval(of: component, for: window.start).map { dayCount($0.start, $0.end, calendar: calendar) } ?? window.days
        var out = HealthReport.object([
            "period": .string(label),
            "from": .string(HealthFormat.day(window.start, calendar: calendar)),
            "to": .string(HealthFormat.day(lastDay(of: window, calendar: calendar), calendar: calendar)),
            "days": .number(Double(window.days)),
            "partial": window.days < full ? .bool(true) : nil,
        ])
        // A month carries only averages and what they rest on: six years of full months would flood the bot.
        if sections.contains(.body) { out["body"] = detail ? body(data.body, calendar: calendar) : compact(body: data.body) }
        if sections.contains(.activity) { out["activity"] = detail ? activity(data.activity) : compact(activity: data.activity) }
        if sections.contains(.heart) { out["heart"] = detail ? heart(data.heart, vo2Max: data.vo2Max, calendar: calendar) : compact(heart: data.heart, vo2Max: data.vo2Max) }
        if sections.contains(.sleep) { out["sleep"] = detail ? sleep(data.nights, calendar: calendar) : compact(sleep: data.nights, calendar: calendar) }
        if sections.contains(.workouts) { out["workouts"] = detail ? workouts(data.workouts, window: window, byType: true) : compact(workouts: data.workouts) }
        return .object(out)
    }

    static func body(_ days: [BodyDay], calendar: Calendar = .current) -> JSONValue {
        let weights = days.compactMap { d in d.weightKg.map { BodyReading(date: d.date, value: $0) } }
        return .fields([
            "weighings": .number(Double(weights.count)),
            "weightKg": series(weights, places: 2, calendar: calendar),
            "bodyFatPercent": series(days.compactMap { d in d.bodyFatPercent.map { BodyReading(date: d.date, value: $0) } }, places: 1, calendar: calendar),
            "leanMassKg": series(days.compactMap { d in d.leanMassKg.map { BodyReading(date: d.date, value: $0) } }, places: 1, calendar: calendar),
        ])
    }

    static func compact(body days: [BodyDay]) -> JSONValue {
        .fields([
            "weighings": .number(Double(days.filter { $0.weightKg != nil }.count)),
            "weightKg": HealthFormat.rounded(HealthFormat.mean(days.map(\.weightKg)), 2),
            "bodyFatPercent": HealthFormat.rounded(HealthFormat.mean(days.map(\.bodyFatPercent)), 1),
            "leanMassKg": HealthFormat.rounded(HealthFormat.mean(days.map(\.leanMassKg)), 1),
        ])
    }

    static func compact(activity days: [ActivityDay]) -> JSONValue {
        .fields([
            "daysWithData": .number(Double(days.filter { $0.steps != nil || $0.activeEnergy != nil || $0.exerciseMinutes != nil }.count)),
            "stepsPerDay": HealthFormat.rounded(HealthFormat.mean(days.map(\.steps)), 0),
            "distanceKmPerDay": HealthFormat.rounded(HealthFormat.mean(days.map { $0.distanceMeters.map { $0 / 1000 } }), 2),
            "activeEnergyKcalPerDay": HealthFormat.rounded(HealthFormat.mean(days.map(\.activeEnergy)), 0),
            "exerciseMinutesPerWeek": HealthFormat.rounded(HealthFormat.mean(days.map(\.exerciseMinutes)).map { $0 * 7 }, 0),
        ])
    }

    static func compact(heart days: [HeartDay], vo2Max: [BodyReading]) -> JSONValue {
        .fields([
            "restingBpm": HealthFormat.rounded(HealthFormat.mean(days.map(\.restingHeartRate)), 0),
            "hrvMs": HealthFormat.rounded(HealthFormat.mean(days.map(\.heartRateVariability)), 0),
            "vo2Max": HealthFormat.rounded(HealthFormat.mean(vo2Max.map(\.value)), 1),
        ])
    }

    static func compact(sleep recorded: [SleepNight], calendar: Calendar = .current) -> JSONValue {
        guard case let .object(full) = sleep(recorded, calendar: calendar) else { return .null }
        return .object(full.filter { ["nights", "averageAsleepMinutes", "averageDeepMinutes", "averageRemMinutes", "averageBedtime", "nightsUnder6h"].contains($0.key) })
    }

    static func compact(workouts sessions: [WorkoutSummary]) -> JSONValue {
        .fields([
            "count": .number(Double(sessions.count)),
            "minutes": .rounded(sessions.reduce(0) { $0 + $1.seconds / 60 }, 0),
            "distanceKm": HealthFormat.rounded(HealthFormat.total(sessions.map { $0.distanceMeters.map { $0 / 1000 } }), 1),
        ])
    }

    static func activity(_ days: [ActivityDay]) -> JSONValue {
        let exercise = days.map(\.exerciseMinutes)
        return .fields([
            "daysWithData": .number(Double(days.filter { $0.steps != nil || $0.activeEnergy != nil || $0.exerciseMinutes != nil }.count)),
            "perDay": .fields([
                "steps": HealthFormat.rounded(HealthFormat.mean(days.map(\.steps)), 0),
                "distanceKm": HealthFormat.rounded(HealthFormat.mean(days.map { $0.distanceMeters.map { $0 / 1000 } }), 2),
                "activeEnergyKcal": HealthFormat.rounded(HealthFormat.mean(days.map(\.activeEnergy)), 0),
                "exerciseMinutes": HealthFormat.rounded(HealthFormat.mean(exercise), 0),
                "standMinutes": HealthFormat.rounded(HealthFormat.mean(days.map(\.standMinutes)), 0),
                "flightsClimbed": HealthFormat.rounded(HealthFormat.mean(days.map(\.flightsClimbed)), 0),
            ]),
            "exerciseMinutesPerWeek": HealthFormat.rounded(HealthFormat.mean(exercise).map { $0 * 7 }, 0),
            "daysWith30MinExercise": .number(Double(exercise.filter { ($0 ?? 0) >= 30 }.count)),
            "daysOver10000Steps": .number(Double(days.filter { ($0.steps ?? 0) >= 10_000 }.count)),
            "totals": .fields([
                "steps": HealthFormat.rounded(HealthFormat.total(days.map(\.steps)), 0),
                "distanceKm": HealthFormat.rounded(HealthFormat.total(days.map { $0.distanceMeters.map { $0 / 1000 } }), 0),
                "activeEnergyKcal": HealthFormat.rounded(HealthFormat.total(days.map(\.activeEnergy)), 0),
                "exerciseMinutes": HealthFormat.rounded(HealthFormat.total(exercise), 0),
            ]),
        ])
    }

    static func heart(_ days: [HeartDay], vo2Max: [BodyReading], calendar: Calendar = .current) -> JSONValue {
        .fields([
            "daysWithData": .number(Double(days.filter { $0.restingHeartRate != nil || $0.heartRateVariability != nil }.count)),
            "restingBpm": HealthFormat.rounded(HealthFormat.mean(days.map(\.restingHeartRate)), 0),
            "hrvMs": HealthFormat.rounded(HealthFormat.mean(days.map(\.heartRateVariability)), 0),
            "walkingBpm": HealthFormat.rounded(HealthFormat.mean(days.map(\.walkingHeartRate)), 0),
            "breathsPerMinute": HealthFormat.rounded(HealthFormat.mean(days.map(\.respiratoryRate)), 1),
            "vo2Max": series(vo2Max, places: 1, calendar: calendar),
        ])
    }

    static func sleep(_ recorded: [SleepNight], calendar: Calendar = .current) -> JSONValue {
        // A night of « in bed » alone (the iPhone's bedtime, no watch) would read as no sleep at all.
        let nights = recorded.filter { $0.asleepSeconds > 0 }
        let asleep = HealthFormat.mean(nights.map(\.asleepSeconds))
        let phase = { (seconds: (SleepNight) -> Double) in
            HealthFormat.rounded(HealthFormat.mean(nights.map { seconds($0) > 0 ? seconds($0) / 60 : nil }), 0)
        }
        // Bedtimes straddle midnight: counted from the noon before, so 23:30 and 00:30 average to midnight.
        let bedtime = HealthFormat.mean(nights.map { night in
            night.fellAsleep.flatMap { at in calendar.date(byAdding: .hour, value: -12, to: night.date).map { at.timeIntervalSince($0) / 60 } }
        })
        let wake = HealthFormat.mean(nights.map { night in night.wokeUp.map { $0.timeIntervalSince(night.date) / 60 } })
        return .fields([
            "nights": .number(Double(nights.count)),
            "nightsWithoutSleepData": recorded.count > nights.count ? .number(Double(recorded.count - nights.count)) : nil,
            "averageAsleep": .str(asleep.flatMap { HealthFormat.duration(seconds: $0) }),
            "averageAsleepMinutes": HealthFormat.rounded(asleep.map { $0 / 60 }, 0),
            "averageDeepMinutes": phase(\.deepSeconds),
            "averageRemMinutes": phase(\.remSeconds),
            "averageCoreMinutes": phase(\.coreSeconds),
            "averageAwakeMinutes": phase(\.awakeSeconds),
            "averageBedtime": .str(bedtime.map { clock(minutes: 720 + $0) }),
            "averageWakeTime": .str(wake.map { clock(minutes: $0) }),
            "nightsUnder6h": .number(Double(nights.filter { $0.asleepSeconds < 6 * 3600 }.count)),
            "nights7hOrMore": .number(Double(nights.filter { $0.asleepSeconds >= 7 * 3600 }.count)),
        ])
    }

    static func workouts(_ sessions: [WorkoutSummary], window: HealthWindow, byType: Bool) -> JSONValue {
        let weeks = max(Double(window.days) / 7, 1)
        var types: [JSONValue]?
        if byType {
            let grouped = Dictionary(grouping: sessions, by: \.activity)
            let minutes = grouped.mapValues { list in list.reduce(0.0) { $0 + $1.seconds / 60 } }
            let order = grouped.keys.sorted { a, b in minutes[a] == minutes[b] ? a < b : (minutes[a] ?? 0) > (minutes[b] ?? 0) }
            types = order.map { typeSummary($0, grouped[$0] ?? []) }
        }
        return .fields([
            "count": .number(Double(sessions.count)),
            "perWeek": .rounded(Double(sessions.count) / weeks, 1),
            "totalMinutes": .rounded(sessions.reduce(0) { $0 + $1.seconds / 60 }, 0),
            "totalDistanceKm": HealthFormat.rounded(HealthFormat.total(sessions.map { $0.distanceMeters.map { $0 / 1000 } }), 1),
            "activeEnergyKcal": HealthFormat.rounded(HealthFormat.total(sessions.map(\.activeEnergy)), 0),
            "averageBpm": HealthFormat.rounded(HealthFormat.mean(sessions.map(\.averageHeartRate)), 0),
            "byType": types.map { .array($0) },
        ])
    }

    private static func typeSummary(_ activity: String, _ sessions: [WorkoutSummary]) -> JSONValue {
        let moving = sessions.filter { ($0.distanceMeters ?? 0) > 0 }
        let meters = moving.reduce(0) { $0 + ($1.distanceMeters ?? 0) }
        let seconds = moving.reduce(0) { $0 + $1.seconds }
        let cycling = activity == "cycling"
        return .fields([
            "activity": .string(activity),
            "count": .number(Double(sessions.count)),
            "minutes": .rounded(sessions.reduce(0) { $0 + $1.seconds / 60 }, 0),
            "distanceKm": meters > 0 ? .rounded(meters / 1000, 1) : nil,
            "pace": cycling ? nil : .str(HealthFormat.pace(meters: meters, seconds: seconds)),
            "speedKmh": cycling && seconds > 0 && meters > 0 ? .rounded(meters / 1000 / (seconds / 3600), 1) : nil,
            "longestKm": moving.compactMap(\.distanceMeters).max().map { .rounded($0 / 1000, 2) },
            "averageBpm": HealthFormat.rounded(HealthFormat.mean(sessions.map(\.averageHeartRate)), 0),
        ])
    }

    /// Average, extremes, and the first and last readings with their days: what a comparison needs, not a single delta.
    static func series(_ readings: [BodyReading], places: Int, calendar: Calendar = .current) -> JSONValue? {
        let sorted = readings.sorted { $0.date < $1.date }
        guard let first = sorted.first, let last = sorted.last, let mean = HealthFormat.mean(sorted.map(\.value)) else { return nil }
        let dated = { (r: BodyReading) in JSONValue.fields(["value": .rounded(r.value, places), "day": .string(HealthFormat.day(r.date, calendar: calendar))]) }
        return .fields([
            "average": .rounded(mean, places),
            "min": sorted.map(\.value).min().map { .rounded($0, places) },
            "max": sorted.map(\.value).max().map { .rounded($0, places) },
            "first": dated(first),
            "last": dated(last),
            "change": .rounded(last.value - first.value, places),
            "readings": .number(Double(sorted.count)),
        ])
    }

    static func clock(minutes: Double) -> String {
        let m = (Int(minutes.rounded()) % 1440 + 1440) % 1440
        return String(format: "%02d:%02d", m / 60, m % 60)
    }

    private static func dayCount(_ start: Date, _ end: Date, calendar: Calendar) -> Int {
        max(1, calendar.dateComponents([.day], from: calendar.startOfDay(for: start), to: calendar.startOfDay(for: end)).day ?? 1)
    }

    private static func lastDay(of window: HealthWindow, calendar: Calendar) -> Date {
        calendar.date(byAdding: .day, value: -1, to: window.end) ?? window.start
    }
}
