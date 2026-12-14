import Foundation

/// One reading Santé recorded during a workout: a heart rate, the metres run since the previous one, a power…
/// A reading at one instant has `end == start`; one over a stretch of time (distance, steps) spreads over it.
struct WorkoutPoint: Equatable, Sendable {
    let start: Date
    let end: Date
    let value: Double

    init(start: Date, end: Date? = nil, value: Double) {
        self.start = start
        self.end = max(end ?? start, start)
        self.value = value
    }

    var seconds: Double { end.timeIntervalSince(start) }
}

/// One fix of the GPS route: only its time and altitude leave Santé, never where the user ran.
struct WorkoutRoutePoint: Equatable, Sendable {
    let time: Date
    let altitude: Double
}

/// A stretch of the workout that the watch marked: a segment, a lap, an activity of a multisport workout, a marker.
struct WorkoutStretch: Equatable, Sendable {
    enum Kind: String, Sendable { case segment, lap, activity, marker }
    let kind: Kind
    let start: Date
    let end: Date
    var name: String?
}

/// One step of the workout as it was planned on the watch (`workout_schedule`, or a custom workout of Fitness).
struct PlannedWorkoutStep: Equatable, Sendable {
    enum Goal: Equatable, Sendable {
        case time(Double)
        case distance(Double)
        case open
    }

    /// warmup, work, recovery or cooldown.
    var purpose: String
    var name: String?
    var goal: Goal
    /// The block of the plan, counted from 1, and the repetition of that block (nil for warm-up and cool-down).
    var block: Int?
    var repetition: Int?

    var goalText: String? {
        switch goal {
        case let .time(seconds): WorkoutDetailFormat.clock(seconds)
        case let .distance(meters): meters >= 1000 ? "\(WorkoutDetailFormat.trimmed(meters / 1000)) km" : "\(Int(meters.rounded())) m"
        case .open: nil
        }
    }
}

/// Everything Santé holds about one workout, read on the iPhone and turned into the bot's answer by `WorkoutDetailReport`.
struct WorkoutDetailData: Sendable {
    var summary: WorkoutSummary
    var heartRate: [WorkoutPoint] = []
    var distance: [WorkoutPoint] = []
    var steps: [WorkoutPoint] = []
    var power: [WorkoutPoint] = []
    var speed: [WorkoutPoint] = []
    /// Pedalling cadence of a ride, in rpm; a run's cadence comes from `steps`.
    var cyclingCadence: [WorkoutPoint] = []
    var strideLength: [WorkoutPoint] = []
    var verticalOscillation: [WorkoutPoint] = []
    var groundContactTime: [WorkoutPoint] = []
    var strokes: [WorkoutPoint] = []
    var activeEnergy: [WorkoutPoint] = []
    var route: [WorkoutRoutePoint] = []
    var pauses: [DateInterval] = []
    var stretches: [WorkoutStretch] = []
    var plan: [PlannedWorkoutStep] = []
    var planName: String?
    /// Workout effort, 1 to 10: the one the user rated, and the one the watch estimated.
    var effort: Double?
    var estimatedEffort: Double?
    /// Beats per minute lost in the minute after the end.
    var heartRateRecovery: Double?
    /// Santé's own totals of the workout, by series name.
    var totals: [String: JSONValue] = [:]
    /// Every metadata field of the workout (weather, METs, lap length, indoor…), as Santé stored it.
    var metadata: [String: JSONValue] = [:]
}

/// The options the bot can pass to `health_workout`.
struct WorkoutDetailOptions: Equatable, Sendable {
    /// Splits every this many metres (1 km by default, 5 km on a ride, 100 m in the water).
    var splitMeters: Double?
    /// Upper bounds of the heart rate zones, in bpm, lowest first.
    var zones: [Double]?
    var maxHeartRate: Double?
    /// Most rows of the timeline.
    var timelineRows = 150

    static func parse(_ args: DeviceToolArgs) throws -> WorkoutDetailOptions {
        var out = WorkoutDetailOptions()
        if let km = args.number("split_km") {
            guard km >= 0.05, km <= 100 else { throw DeviceToolError("split_km doit être entre 0,05 et 100.") }
            out.splitMeters = km * 1000
        }
        if let zones = args.numbers("zones"), !zones.isEmpty {
            let sorted = zones.filter { $0 > 40 && $0 < 250 }.sorted()
            guard sorted.count == zones.count, sorted.count <= 9, Set(sorted).count == sorted.count else {
                throw DeviceToolError("zones : les bornes hautes des zones en bpm, entre 40 et 250, de la plus basse à la plus haute, 9 au plus.")
            }
            out.zones = sorted
        }
        if let max = args.number("max_bpm") {
            guard max >= 100, max <= 250 else { throw DeviceToolError("max_bpm doit être entre 100 et 250.") }
            out.maxHeartRate = max
        }
        out.timelineRows = args.int("timeline_rows", default: 150, range: 20...600)
        return out
    }
}

enum WorkoutDetailFormat {
    /// "4:05", "1:02:10": offsets and durations as a runner reads them.
    static func clock(_ seconds: Double) -> String {
        let total = Int(max(0, seconds).rounded())
        let h = total / 3600, m = (total % 3600) / 60, s = total % 60
        return h > 0 ? String(format: "%d:%02d:%02d", h, m, s) : String(format: "%d:%02d", m, s)
    }

    static func trimmed(_ value: Double) -> String {
        value.rounded() == value ? String(Int(value)) : String(format: "%.2f", value).replacingOccurrences(of: #"\.?0+$"#, with: "", options: .regularExpression)
    }
}

/// Sums, means and extremes of a series over a stretch of time.
enum WorkoutSeries {
    /// How much of the reading falls in [from, to): seconds for a reading over time, 1 or 0 for an instant.
    static func weight(_ p: WorkoutPoint, _ from: Date, _ to: Date) -> Double {
        if p.end <= p.start { return p.start >= from && p.start < to ? 1 : 0 }
        let overlap = min(p.end, to).timeIntervalSince(max(p.start, from))
        return max(0, overlap)
    }

    /// The part of the readings that falls in the stretch: metres, steps, kcal.
    static func sum(_ series: [WorkoutPoint], _ from: Date, _ to: Date) -> Double? {
        var total = 0.0
        var any = false
        for p in series where p.end >= from && p.start < to {
            let w = weight(p, from, to)
            guard w > 0 else { continue }
            any = true
            total += p.seconds > 0 ? p.value * w / p.seconds : p.value
        }
        return any ? total : nil
    }

    static func mean(_ series: [WorkoutPoint], _ from: Date, _ to: Date) -> Double? {
        var total = 0.0, weights = 0.0
        for p in series where p.end >= from && p.start < to {
            let w = weight(p, from, to)
            guard w > 0 else { continue }
            total += p.value * w
            weights += w
        }
        return weights > 0 ? total / weights : nil
    }

    static func extreme(_ series: [WorkoutPoint], _ from: Date, _ to: Date, highest: Bool = true) -> WorkoutPoint? {
        let inside = series.filter { weight($0, from, to) > 0 }
        return highest ? inside.max { $0.value < $1.value } : inside.min { $0.value < $1.value }
    }

    /// When the cumulated readings reach each multiple of `every`, from the first reading on.
    static func marks(_ series: [WorkoutPoint], every: Double) -> [Date] {
        guard every > 0 else { return [] }
        var out: [Date] = []
        var total = 0.0
        var next = every
        for p in series.sorted(by: { $0.start < $1.start }) where p.value > 0 {
            while total + p.value >= next {
                let part = (next - total) / p.value
                out.append(p.start.addingTimeInterval(p.seconds * part))
                next += every
            }
            total += p.value
        }
        return out
    }

    /// When the cumulated readings since `from` reach `amount`.
    static func time(reaching amount: Double, in series: [WorkoutPoint], from: Date) -> Date? {
        guard amount > 0 else { return from }
        var total = 0.0
        for p in series.sorted(by: { $0.start < $1.start }) where p.end > from && p.value > 0 {
            let start = max(p.start, from)
            let value = p.seconds > 0 ? p.value * p.end.timeIntervalSince(start) / p.seconds : p.value
            guard value > 0 else { continue }
            if total + value >= amount {
                let part = (amount - total) / value
                return start.addingTimeInterval(p.end.timeIntervalSince(start) * part)
            }
            total += value
        }
        return nil
    }
}

/// Turns one workout's readings into what the coach reads: splits, blocks, a timeline, zones, the peak.
enum WorkoutDetailReport {
    private enum Effort { case pace, speed, swim, noDistance }

    static func json(_ d: WorkoutDetailData, options: WorkoutDetailOptions = WorkoutDetailOptions(), calendar: Calendar = .current) -> JSONValue {
        let s = d.summary
        let effort = effortKind(s.activity, hasDistance: !d.distance.isEmpty)
        let pauses = d.pauses.filter { $0.end > s.start && $0.start < s.end }.sorted { $0.start < $1.start }
        var out: [String: JSONValue] = [:]
        if case let .object(fields) = s.json(calendar: calendar) { out = fields }
        let paused = pausedSeconds(pauses, s.start, s.end)
        if paused >= 1 {
            out["pausedTime"] = .string(WorkoutDetailFormat.clock(paused))
            out["movingTime"] = .string(WorkoutDetailFormat.clock(s.seconds - paused))
            out["pauses"] = .array(pauses.map { .fields(["at": .string(offset($0.start, s)), "duration": .string(WorkoutDetailFormat.clock($0.duration))]) })
        }
        out["effort"] = HealthFormat.rounded(d.effort, 1)
        out["estimatedEffort"] = HealthFormat.rounded(d.estimatedEffort, 1)
        out["heartRateRecoveryOneMinute"] = HealthFormat.rounded(d.heartRateRecovery, 0)
        let gain = elevation(d.route, s.start, s.end)
        if out["elevationGainM"] == nil { out["elevationGainM"] = HealthFormat.rounded(gain?.gain, 0) }
        out["elevationLossM"] = HealthFormat.rounded(gain?.loss, 0)
        if let alts = altitudeRange(d.route) { out["altitudeM"] = .fields(["min": .rounded(alts.min, 0), "max": .rounded(alts.max, 0)]) }
        out["averages"] = stats(d, s.start, s.end, pauses: pauses, effort: effort, withHeart: false)
        if !d.totals.isEmpty { out["healthTotals"] = .object(d.totals) }
        if !d.metadata.isEmpty { out["metadata"] = .object(d.metadata) }

        let blocks = planned(d, pauses: pauses)
        if !blocks.rows.isEmpty {
            out["plan"] = .fields([
                "name": .str(d.planName),
                "source": .string(blocks.fromWatch ? "watch segments" : "estimated from the plan's time and distance goals"),
                "steps": .array(blocks.rows.map { row -> JSONValue in
                    var fields = object(stats(d, row.start, row.end, pauses: pauses, effort: effort))
                    fields["step"] = .string(row.step.name ?? row.step.purpose)
                    fields["purpose"] = .string(row.step.purpose)
                    if let block = row.step.block { fields["block"] = .number(Double(block)) }
                    if let rep = row.step.repetition { fields["repetition"] = .number(Double(rep)) }
                    if let goal = row.step.goalText { fields["goal"] = .string(goal) }
                    fields["from"] = .string(offset(row.start, s))
                    fields["to"] = .string(offset(row.end, s))
                    return .object(fields)
                }),
                "unmatchedSteps": blocks.unmatched > 0 ? .number(Double(blocks.unmatched)) : nil,
            ])
        }

        let marked = d.stretches.filter { $0.kind != .marker }.sorted { $0.start < $1.start }
        if !marked.isEmpty {
            out["segments"] = .array(marked.prefix(200).map { st -> JSONValue in
                var fields = object(stats(d, st.start, st.end, pauses: pauses, effort: effort))
                fields["kind"] = .string(st.kind.rawValue)
                fields["name"] = .str(st.name)
                fields["from"] = .string(offset(st.start, s))
                fields["to"] = .string(offset(st.end, s))
                return .object(fields)
            })
        }
        let markers = d.stretches.filter { $0.kind == .marker }
        if !markers.isEmpty { out["markers"] = .array(markers.prefix(50).map { .fields(["at": .string(offset($0.start, s)), "name": .str($0.name)]) }) }

        let splitMeters = options.splitMeters ?? defaultSplit(s.activity)
        let splitRows = splits(d, every: splitMeters, pauses: pauses, effort: effort)
        if !splitRows.isEmpty {
            out["splitEveryKm"] = .number(splitMeters / 1000)
            out["splits"] = .array(splitRows)
        }

        if let zones = zones(d.heartRate, options: options, s: s) { out["heartRateZones"] = zones }
        if let peak = WorkoutSeries.extreme(d.heartRate, s.start, s.end.addingTimeInterval(1)) {
            var fields: [String: JSONValue] = ["bpm": .rounded(peak.value, 0), "at": .string(offset(peak.start, s))]
            if let row = blocks.rows.first(where: { peak.start >= $0.start && peak.start < $0.end }) {
                fields["planStep"] = .string([row.step.name ?? row.step.purpose, row.step.repetition.map { "repetition \($0)" }].compactMap { $0 }.joined(separator: ", "))
            }
            if let segment = marked.first(where: { peak.start >= $0.start && peak.start < $0.end }) {
                fields["segment"] = .string(segment.name ?? "\(segment.kind.rawValue) \((marked.firstIndex(of: segment) ?? 0) + 1)")
            }
            if splitMeters > 0 {
                let before = WorkoutSeries.sum(d.distance, s.start, peak.start) ?? 0
                if !d.distance.isEmpty { fields["atKm"] = .rounded(before / 1000, 2) }
            }
            out["peakHeartRate"] = .object(fields)
        }
        if let timeline = timeline(d, rows: options.timelineRows, effort: effort) { out["timeline"] = timeline }
        return .object(out)
    }

    // MARK: Pieces

    private static func effortKind(_ activity: String, hasDistance: Bool) -> Effort {
        guard hasDistance else { return .noDistance }
        switch activity {
        case "running", "walking", "hiking": return .pace
        case "swimming": return .swim
        default: return .speed
        }
    }

    private static func defaultSplit(_ activity: String) -> Double {
        switch activity {
        case "cycling": 5000
        case "swimming": 100
        default: 1000
        }
    }

    private static func object(_ value: JSONValue) -> [String: JSONValue] {
        if case let .object(o) = value { return o }
        return [:]
    }

    private static func offset(_ date: Date, _ s: WorkoutSummary) -> String {
        WorkoutDetailFormat.clock(date.timeIntervalSince(s.start))
    }

    static func pausedSeconds(_ pauses: [DateInterval], _ from: Date, _ to: Date) -> Double {
        pauses.reduce(0) { $0 + max(0, min($1.end, to).timeIntervalSince(max($1.start, from))) }
    }

    /// Moving time, pace or speed, heart, power, cadence and running form over a stretch.
    private static func stats(_ d: WorkoutDetailData, _ from: Date, _ to: Date, pauses: [DateInterval], effort: Effort, withHeart: Bool = true) -> JSONValue {
        let moving = max(0, to.timeIntervalSince(from) - pausedSeconds(pauses, from, to))
        let meters = WorkoutSeries.sum(d.distance, from, to)
        let steps = WorkoutSeries.sum(d.steps, from, to)
        let ups = elevation(d.route, from, to)
        var pace: JSONValue?
        var speed: JSONValue?
        if let meters, meters > 0, moving > 0 {
            switch effort {
            case .pace: pace = .str(HealthFormat.pace(meters: meters, seconds: moving))
            case .swim: pace = .str(swimPace(meters: meters, seconds: moving))
            case .speed: speed = .rounded(meters / moving * 3.6, 1)
            case .noDistance: break
            }
        }
        return .fields([
            "duration": .string(WorkoutDetailFormat.clock(moving)),
            "distanceM": meters.map { .rounded($0, 0) },
            "pace": pace,
            "speedKmh": speed,
            "averageBpm": withHeart ? HealthFormat.rounded(WorkoutSeries.mean(d.heartRate, from, to), 0) : nil,
            "maxBpm": withHeart ? HealthFormat.rounded(WorkoutSeries.extreme(d.heartRate, from, to)?.value, 0) : nil,
            "minBpm": withHeart ? HealthFormat.rounded(WorkoutSeries.extreme(d.heartRate, from, to, highest: false)?.value, 0) : nil,
            "powerW": HealthFormat.rounded(WorkoutSeries.mean(d.power, from, to), 0),
            "maxPowerW": HealthFormat.rounded(WorkoutSeries.extreme(d.power, from, to)?.value, 0),
            "cadenceSpm": steps.flatMap { moving > 0 ? HealthFormat.rounded($0 / moving * 60, 0) : nil },
            "cadenceRpm": HealthFormat.rounded(WorkoutSeries.mean(d.cyclingCadence, from, to), 0),
            "strideM": HealthFormat.rounded(WorkoutSeries.mean(d.strideLength, from, to), 2),
            "verticalOscillationCm": HealthFormat.rounded(WorkoutSeries.mean(d.verticalOscillation, from, to), 1),
            "groundContactMs": HealthFormat.rounded(WorkoutSeries.mean(d.groundContactTime, from, to), 0),
            "strokes": HealthFormat.rounded(WorkoutSeries.sum(d.strokes, from, to), 0),
            "activeEnergyKcal": withHeart ? HealthFormat.rounded(WorkoutSeries.sum(d.activeEnergy, from, to), 0) : nil,
            "elevationGainM": ups.map { .rounded($0.gain, 0) },
            "elevationLossM": ups.map { .rounded($0.loss, 0) },
        ])
    }

    private static func swimPace(meters: Double, seconds: Double) -> String? {
        guard meters > 0, seconds > 0 else { return nil }
        let per100 = Int((seconds / (meters / 100)).rounded())
        return String(format: "%d:%02d/100m", per100 / 60, per100 % 60)
    }

    /// Climbed and descended metres, ignoring the GPS's jitter under 2 m.
    static func elevation(_ route: [WorkoutRoutePoint], _ from: Date, _ to: Date) -> (gain: Double, loss: Double)? {
        let points = route.filter { $0.time >= from && $0.time < to }
        guard var anchor = points.first?.altitude, points.count > 1 else { return nil }
        var gain = 0.0, loss = 0.0
        for p in points.dropFirst() {
            let delta = p.altitude - anchor
            if delta >= 2 { gain += delta; anchor = p.altitude } else if delta <= -2 { loss -= delta; anchor = p.altitude }
        }
        return (gain, loss)
    }

    private static func altitudeRange(_ route: [WorkoutRoutePoint]) -> (min: Double, max: Double)? {
        guard let lo = route.map(\.altitude).min(), let hi = route.map(\.altitude).max() else { return nil }
        return (lo, hi)
    }

    private static func splits(_ d: WorkoutDetailData, every: Double, pauses: [DateInterval], effort: Effort) -> [JSONValue] {
        guard every > 0, !d.distance.isEmpty else { return [] }
        let s = d.summary
        let marks = WorkoutSeries.marks(d.distance, every: every).filter { $0 <= s.end }.prefix(500)
        var rows: [JSONValue] = []
        var from = s.start
        for (index, mark) in marks.enumerated() {
            var fields = object(stats(d, from, mark, pauses: pauses, effort: effort))
            fields["split"] = .number(Double(index + 1))
            fields["at"] = .string(offset(mark, s))
            rows.append(.object(fields))
            from = mark
        }
        let rest = WorkoutSeries.sum(d.distance, from, s.end.addingTimeInterval(1)) ?? 0
        if rest >= min(50, every / 4) {
            var fields = object(stats(d, from, s.end, pauses: pauses, effort: effort))
            fields["split"] = .number(Double(marks.count + 1))
            fields["partial"] = .bool(true)
            rows.append(.object(fields))
        }
        return rows
    }

    struct PlannedRow: Equatable {
        let step: PlannedWorkoutStep
        let start: Date
        let end: Date
    }

    /// The plan's steps laid on the workout: on the watch's segments when there is one per step, otherwise by walking
    /// the time and distance goals on the moving clock, which stops at the first open step that is not the last one.
    static func planned(_ d: WorkoutDetailData, pauses: [DateInterval]) -> (rows: [PlannedRow], fromWatch: Bool, unmatched: Int) {
        let s = d.summary
        guard !d.plan.isEmpty else { return ([], false, 0) }
        let segments = d.stretches.filter { $0.kind == .segment }.sorted { $0.start < $1.start }
        if segments.count == d.plan.count {
            return (zip(d.plan, segments).map { PlannedRow(step: $0, start: $1.start, end: $1.end) }, true, 0)
        }
        var rows: [PlannedRow] = []
        var cursor = s.start
        for (index, step) in d.plan.enumerated() {
            let end: Date?
            switch step.goal {
            case let .time(seconds): end = advance(cursor, by: seconds, pauses: pauses)
            case let .distance(meters): end = WorkoutSeries.time(reaching: meters, in: d.distance, from: cursor)
            case .open: end = index == d.plan.count - 1 ? s.end : nil
            }
            guard let end, end > cursor else { break }
            let clamped = min(end, s.end)
            rows.append(PlannedRow(step: step, start: cursor, end: clamped))
            cursor = clamped
            if clamped >= s.end { break }
        }
        return (rows, false, d.plan.count - rows.count)
    }

    /// `seconds` of moving time after `from`: a pause holds the step's clock.
    static func advance(_ from: Date, by seconds: Double, pauses: [DateInterval]) -> Date {
        var cursor = from
        var left = seconds
        for pause in pauses.sorted(by: { $0.start < $1.start }) where pause.end > cursor {
            let start = max(pause.start, cursor)
            let run = start.timeIntervalSince(cursor)
            if run >= left { break }
            left -= run
            cursor = pause.end
        }
        return cursor.addingTimeInterval(left)
    }

    /// Time per zone: the bot's bounds, 5 zones from max_bpm (60, 70, 80, 90 %), or 10 bpm bands.
    private static func zones(_ heart: [WorkoutPoint], options: WorkoutDetailOptions, s: WorkoutSummary) -> JSONValue? {
        let readings = heart.filter { $0.start >= s.start && $0.start <= s.end }.sorted { $0.start < $1.start }
        guard readings.count > 1 else { return nil }
        let bounds: [Double]
        let basis: String
        if let zones = options.zones {
            bounds = zones; basis = "bounds given"
        } else if let max = options.maxHeartRate {
            bounds = [0.6, 0.7, 0.8, 0.9].map { ($0 * max).rounded() }; basis = "60/70/80/90 % of \(Int(max)) bpm"
        } else {
            let lo = (readings.map(\.value).min() ?? 100) / 10
            let hi = (readings.map(\.value).max() ?? 200) / 10
            bounds = stride(from: (lo.rounded(.down) + 1) * 10, through: hi.rounded(.down) * 10, by: 10).map { $0 }
            basis = "10 bpm bands"
        }
        var seconds = [Double](repeating: 0, count: bounds.count + 1)
        for (i, r) in readings.enumerated() {
            let next = i + 1 < readings.count ? readings[i + 1].start : s.end
            let span = min(max(0, next.timeIntervalSince(r.start)), 15)
            let zone = bounds.firstIndex { r.value < $0 } ?? bounds.count
            seconds[zone] += span
        }
        let rows: [JSONValue] = seconds.enumerated().compactMap { i, t in
            let low = i == 0 ? nil : bounds[i - 1]
            let high = i < bounds.count ? bounds[i] : nil
            if t < 1 && options.zones == nil && options.maxHeartRate == nil { return nil }
            let range = switch (low, high) {
            case (nil, let h?): "<\(Int(h))"
            case (let l?, nil): "≥\(Int(l))"
            case let (l?, h?): "\(Int(l))-\(Int(h) - 1)"
            default: "all"
            }
            return .fields(["zone": .number(Double(i + 1)), "bpm": .string(range), "time": .string(WorkoutDetailFormat.clock(t))])
        }
        return .fields(["basis": .string(basis), "zones": .array(rows)])
    }

    /// The whole workout in equal slices: offset, heart rate, pace or speed, power, altitude.
    private static func timeline(_ d: WorkoutDetailData, rows: Int, effort: Effort) -> JSONValue? {
        let s = d.summary
        guard s.seconds > 0, !d.heartRate.isEmpty || !d.distance.isEmpty || !d.power.isEmpty else { return nil }
        let raw = s.seconds / Double(max(rows, 1))
        let step = max(15, (raw / 15).rounded(.up) * 15)
        var columns = ["t", "avgBpm", "maxBpm"]
        let hasPace = !d.distance.isEmpty && effort != .noDistance
        if hasPace { columns.append(effort == .speed ? "kmh" : "pace") }
        if !d.power.isEmpty { columns.append("powerW") }
        if !d.route.isEmpty { columns.append("altM") }
        var out: [JSONValue] = []
        var from = s.start
        while from < s.end {
            let to = min(from.addingTimeInterval(step), s.end)
            var row: [JSONValue] = [.string(offset(from, s))]
            row.append(HealthFormat.rounded(WorkoutSeries.mean(d.heartRate, from, to), 0) ?? .null)
            row.append(HealthFormat.rounded(WorkoutSeries.extreme(d.heartRate, from, to)?.value, 0) ?? .null)
            if hasPace {
                let moving = to.timeIntervalSince(from) - pausedSeconds(d.pauses, from, to)
                let meters = WorkoutSeries.sum(d.distance, from, to) ?? 0
                switch effort {
                case .speed: row.append(moving > 0 && meters > 0 ? .rounded(meters / moving * 3.6, 1) : .null)
                case .swim: row.append(JSONValue.str(swimPace(meters: meters, seconds: moving)) ?? .null)
                default: row.append(JSONValue.str(HealthFormat.pace(meters: meters, seconds: moving)) ?? .null)
                }
            }
            if !d.power.isEmpty { row.append(HealthFormat.rounded(WorkoutSeries.mean(d.power, from, to), 0) ?? .null) }
            if !d.route.isEmpty {
                let alts = d.route.filter { $0.time >= from && $0.time < to }.map(\.altitude)
                row.append(alts.isEmpty ? .null : .rounded(alts.reduce(0, +) / Double(alts.count), 0))
            }
            out.append(.array(row))
            from = to
        }
        return .fields(["everySeconds": .number(step), "columns": .array(columns.map { .string($0) }), "rows": .array(out)])
    }
}
