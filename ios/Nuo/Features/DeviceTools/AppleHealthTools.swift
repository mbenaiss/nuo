#if os(iOS)
import CoreLocation
import Foundation
import HealthKit
@preconcurrency import WorkoutKit

/// The `health_*` tools: the bots read this iPhone's Santé data, in the moment, and nothing is kept outside it
/// (docs/health.md). Read-only: Nuo asks Santé for no right to write. Off the main actor: a year of samples takes
/// seconds to walk through.
final class AppleHealthTools: Sendable {
    private let store = HKHealthStore()
    /// The iPhone's name, as the refusals a bot reads name it; read once, on the main actor.
    private let device: String

    init(device: String) { self.device = device }

    /// Everything Nuo ever asks Santé for. Santé never says which of these the user granted, so a read that comes
    /// back empty means « nothing recorded » or « refused » alike, and the tools say so.
    static var readTypes: Set<HKObjectType> { baseReadTypes.union(detailReadTypes) }

    /// What the tools need to answer at all: whether these were asked is whether the health tools are offered.
    static var baseReadTypes: Set<HKObjectType> {
        var types: Set<HKObjectType> = [HKObjectType.workoutType()]
        let quantities: [HKQuantityTypeIdentifier] = [
            .stepCount, .distanceWalkingRunning, .distanceCycling, .activeEnergyBurned, .basalEnergyBurned,
            .appleExerciseTime, .appleStandTime, .flightsClimbed,
            .heartRate, .restingHeartRate, .heartRateVariabilitySDNN, .walkingHeartRateAverage, .respiratoryRate,
            .vo2Max, .bodyMass, .height, .bodyFatPercentage, .leanBodyMass,
        ]
        for id in quantities {
            if let type = HKQuantityType.quantityType(forIdentifier: id) { types.insert(type) }
        }
        if let sleep = HKCategoryType.categoryType(forIdentifier: .sleepAnalysis) { types.insert(sleep) }
        return types
    }

    /// What only `health_workout` reads: the route, running form, power, cadence, swimming, effort, recovery. Added
    /// after the first versions, so a user who allowed Santé before is asked for these alone from Réglages › Accès
    /// des bots, and the other tools keep working until then.
    static var detailReadTypes: Set<HKObjectType> {
        var types: Set<HKObjectType> = [HKSeriesType.workoutRoute()]
        let quantities: [HKQuantityTypeIdentifier] = [
            .runningSpeed, .runningPower, .runningStrideLength, .runningVerticalOscillation, .runningGroundContactTime,
            .cyclingPower, .cyclingCadence, .cyclingSpeed, .distanceSwimming, .swimmingStrokeCount,
            .heartRateRecoveryOneMinute, .workoutEffortScore, .estimatedWorkoutEffortScore,
        ]
        for id in quantities { types.insert(HKQuantityType(id)) }
        return types
    }

    static var isAvailable: Bool { HKHealthStore.isHealthDataAvailable() }

    /// Santé only tells whether the question has already been put to the user, never what they answered.
    static func wasAsked(store: HKHealthStore = HKHealthStore()) async -> Bool {
        guard isAvailable else { return false }
        let status = try? await store.statusForAuthorizationRequest(toShare: [], read: baseReadTypes)
        return status == .unnecessary
    }

    /// Whether the workout detail's own types were asked too.
    static func detailsAsked(store: HKHealthStore = HKHealthStore()) async -> Bool {
        guard isAvailable else { return false }
        let status = try? await store.statusForAuthorizationRequest(toShare: [], read: readTypes)
        return status == .unnecessary
    }

    static func requestAccess(store: HKHealthStore = HKHealthStore()) async -> Bool {
        guard isAvailable else { return false }
        do {
            try await store.requestAuthorization(toShare: [], read: readTypes)
            return true
        } catch {
            return false
        }
    }

    func perform(_ tool: String, _ args: DeviceToolArgs) async throws -> JSONValue {
        guard Self.isAvailable else { throw DeviceToolError("Santé n'existe pas sur \(device).") }
        guard await Self.wasAsked(store: store) else {
            throw DeviceToolError("Nuo n'a pas encore demandé l'accès à Santé sur \(device) : demande à l'utilisateur de l'autoriser dans Nuo, Réglages › Accès des bots.")
        }
        switch tool {
        case "health_summary": return try await summary(args)
        case "health_activity":
            let window = try HealthRange.window(args, defaultDays: 7)
            return HealthReport.activity(try await activity(window), window: window)
        case "health_heart":
            let window = try HealthRange.window(args, defaultDays: 7)
            return HealthReport.heart(try await heart(window), vo2Max: try await latest(.vo2Max, unit: vo2Unit)?.value, window: window)
        case "health_sleep":
            let window = try HealthRange.window(args, defaultDays: 7, key: "nights")
            return HealthReport.sleep(try await sleep(window), window: window)
        case "health_workouts":
            let window = try HealthRange.window(args, defaultDays: 14)
            let max = args.int("max", default: 30, range: 1...200)
            let found = try await workouts(window, activity: args.string("type"))
            return HealthReport.workouts(Array(found.suffix(max)), window: window, truncated: found.count > max)
        case "health_workout":
            return try await workoutDetail(args)
        case "health_body":
            let window = try HealthRange.window(args, defaultDays: 90)
            return HealthReport.body(try await body(window, history: true), window: window)
        case "health_trends":
            let years = try HealthTrends.years(args)
            let sections = try HealthTrends.sections(args)
            let byMonth = try HealthTrends.byMonth(args)
            // Each year is read on its own and all of them at once: the bridge waits 30 s, not one year after another.
            let data = try await withThrowingTaskGroup(of: (Int, HealthPeriodData).self) { group in
                for (index, year) in years.enumerated() {
                    group.addTask { (index, try await self.periodData(year, sections: sections)) }
                }
                var out = [HealthPeriodData](repeating: HealthPeriodData(), count: years.count)
                for try await (index, read) in group { out[index] = read }
                return out
            }
            return HealthTrends.report(Array(zip(years, data)).map { (window: $0.0, data: $0.1) }, byMonth: byMonth, sections: sections)
        default: throw DeviceToolError("Outil inconnu \(tool).")
        }
    }

    private func periodData(_ window: HealthWindow, sections: Set<HealthSection>) async throws -> HealthPeriodData {
        var data = HealthPeriodData()
        if sections.contains(.activity) { data.activity = try await activity(window, restingEnergy: false) }
        if sections.contains(.heart) {
            data.heart = try await heart(window, extremes: false)
            data.vo2Max = try await daily(.vo2Max, vo2Unit, in: window, options: .discreteAverage)
                .map { BodyReading(date: $0.key, value: $0.value) }.sorted { $0.date < $1.date }
        }
        if sections.contains(.sleep) { data.nights = try await sleep(window, limit: nil) }
        if sections.contains(.workouts) { data.workouts = try await workouts(window, activity: nil, limit: nil) }
        if sections.contains(.body) { data.body = try await bodyDays(window) }
        return data
    }

    private func summary(_ args: DeviceToolArgs) async throws -> JSONValue {
        let window = try HealthRange.window(args, defaultDays: 7)
        async let activity = activity(window)
        async let heart = heart(window)
        async let sleep = sleep(window)
        async let workouts = workouts(window, activity: nil)
        return HealthReport.summary(
            activity: try await activity, heart: try await heart, nights: try await sleep,
            workouts: try await workouts, body: try await body(window, history: false), window: window
        )
    }

    // MARK: Days

    private func activity(_ window: HealthWindow, restingEnergy: Bool = true) async throws -> [ActivityDay] {
        async let steps = daily(.stepCount, .count(), in: window, options: .cumulativeSum)
        async let walked = daily(.distanceWalkingRunning, .meter(), in: window, options: .cumulativeSum)
        async let active = daily(.activeEnergyBurned, .kilocalorie(), in: window, options: .cumulativeSum)
        async let resting = daily(.basalEnergyBurned, .kilocalorie(), in: window, options: .cumulativeSum, if: restingEnergy)
        async let exercise = daily(.appleExerciseTime, .minute(), in: window, options: .cumulativeSum)
        async let stand = daily(.appleStandTime, .minute(), in: window, options: .cumulativeSum)
        async let flights = daily(.flightsClimbed, .count(), in: window, options: .cumulativeSum)
        let (s, w, a, r, e, st, f) = (try await steps, try await walked, try await active, try await resting, try await exercise, try await stand, try await flights)
        return HealthRange.days(window).map { day in
            ActivityDay(date: day, steps: s[day], distanceMeters: w[day], activeEnergy: a[day], restingEnergy: r[day],
                        exerciseMinutes: e[day], standMinutes: st[day], flightsClimbed: f[day])
        }
    }

    /// `extremes` reads the day's lowest and highest beat: raw heart rate is Santé's densest series, too heavy for years.
    private func heart(_ window: HealthWindow, extremes: Bool = true) async throws -> [HeartDay] {
        async let resting = daily(.restingHeartRate, beatsPerMinute, in: window, options: .discreteAverage)
        async let hrv = daily(.heartRateVariabilitySDNN, .secondUnit(with: .milli), in: window, options: .discreteAverage)
        async let walking = daily(.walkingHeartRateAverage, beatsPerMinute, in: window, options: .discreteAverage)
        async let low = daily(.heartRate, beatsPerMinute, in: window, options: .discreteMin, if: extremes)
        async let high = daily(.heartRate, beatsPerMinute, in: window, options: .discreteMax, if: extremes)
        async let breaths = daily(.respiratoryRate, beatsPerMinute, in: window, options: .discreteAverage)
        let (r, v, w, lo, hi, b) = (try await resting, try await hrv, try await walking, try await low, try await high, try await breaths)
        return HealthRange.days(window).map { day in
            HeartDay(date: day, restingHeartRate: r[day], heartRateVariability: v[day], walkingHeartRate: w[day],
                     minHeartRate: lo[day], maxHeartRate: hi[day], respiratoryRate: b[day])
        }
    }

    private var beatsPerMinute: HKUnit { HKUnit.count().unitDivided(by: .minute()) }
    private var vo2Unit: HKUnit { HKUnit.literUnit(with: .milli).unitDivided(by: HKUnit.gramUnit(with: .kilo).unitMultiplied(by: .minute())) }

    /// One figure per local day, from Santé's own per-day buckets.
    private func daily(_ id: HKQuantityTypeIdentifier, _ unit: HKUnit, in window: HealthWindow, options: HKStatisticsOptions, if wanted: Bool = true) async throws -> [Date: Double] {
        guard wanted, let type = HKQuantityType.quantityType(forIdentifier: id) else { return [:] }
        let calendar = Calendar.current
        let predicate = HKQuery.predicateForSamples(withStart: window.start, end: window.end, options: .strictStartDate)
        let descriptor = HKStatisticsCollectionQueryDescriptor(
            predicate: HKSamplePredicate.quantitySample(type: type, predicate: predicate),
            options: options,
            anchorDate: window.start,
            intervalComponents: DateComponents(day: 1)
        )
        let collection = try await run { try await descriptor.result(for: self.store) }
        var out: [Date: Double] = [:]
        collection?.enumerateStatistics(from: window.start, to: window.end) { statistics, _ in
            let quantity = switch options {
            case .cumulativeSum: statistics.sumQuantity()
            case .discreteMin: statistics.minimumQuantity()
            case .discreteMax: statistics.maximumQuantity()
            default: statistics.averageQuantity()
            }
            guard let quantity else { return }
            out[calendar.startOfDay(for: statistics.startDate)] = quantity.doubleValue(for: unit)
        }
        return out
    }

    // MARK: Sleep, sessions, measurements

    private func sleep(_ window: HealthWindow, limit: Int? = 2000) async throws -> [SleepNight] {
        guard let type = HKCategoryType.categoryType(forIdentifier: .sleepAnalysis) else { return [] }
        // A night starts the evening before the window's first morning.
        let from = Calendar.current.date(byAdding: .hour, value: -12, to: window.start) ?? window.start
        let predicate = HKQuery.predicateForSamples(withStart: from, end: window.end, options: [])
        let descriptor = HKSampleQueryDescriptor(
            predicates: [.categorySample(type: type, predicate: predicate)],
            sortDescriptors: [SortDescriptor(\.startDate)],
            limit: limit
        )
        let samples = try await run { try await descriptor.result(for: self.store) } ?? []
        let pieces = samples.compactMap { sample -> SleepPiece? in
            guard let stage = Self.stage(sample.value) else { return nil }
            return SleepPiece(start: sample.startDate, end: sample.endDate, stage: stage)
        }
        return HealthSleep.nights(from: pieces).filter { $0.date >= window.start && $0.date < window.end }
    }

    private static func stage(_ value: Int) -> SleepPiece.Stage? {
        switch HKCategoryValueSleepAnalysis(rawValue: value) {
        case .inBed: .inBed
        case .awake: .awake
        case .asleepCore: .core
        case .asleepDeep: .deep
        case .asleepREM: .rem
        case .asleepUnspecified: .asleep
        default: nil
        }
    }

    private func workouts(_ window: HealthWindow, activity type: String?, limit: Int? = 200) async throws -> [WorkoutSummary] {
        let predicate = HKQuery.predicateForSamples(withStart: window.start, end: window.end, options: [])
        let descriptor = HKSampleQueryDescriptor(predicates: [.workout(predicate)], sortDescriptors: [SortDescriptor(\.startDate)], limit: limit)
        let found = try await run { try await descriptor.result(for: self.store) } ?? []
        let wanted = type?.lowercased()
        return found.compactMap { workout in
            if let wanted, !Self.matches(workout.workoutActivityType, wanted) { return nil }
            return summary(workout)
        }
    }

    private static func matches(_ type: HKWorkoutActivityType, _ wanted: String) -> Bool {
        name(type).localizedCaseInsensitiveContains(wanted) || french(type).localizedCaseInsensitiveContains(wanted)
    }

    private func summary(_ workout: HKWorkout) -> WorkoutSummary {
        let distance = workout.statistics(for: HKQuantityType(.distanceWalkingRunning))?.sumQuantity()
            ?? workout.statistics(for: HKQuantityType(.distanceCycling))?.sumQuantity()
            ?? workout.statistics(for: HKQuantityType(.distanceSwimming))?.sumQuantity()
        let heart = workout.statistics(for: HKQuantityType(.heartRate))
        return WorkoutSummary(
            id: workout.uuid.uuidString,
            activity: Self.name(workout.workoutActivityType),
            start: workout.startDate,
            end: workout.endDate,
            distanceMeters: distance?.doubleValue(for: .meter()),
            activeEnergy: workout.statistics(for: HKQuantityType(.activeEnergyBurned))?.sumQuantity()?.doubleValue(for: .kilocalorie()),
            averageHeartRate: heart?.averageQuantity()?.doubleValue(for: beatsPerMinute),
            maxHeartRate: heart?.maximumQuantity()?.doubleValue(for: beatsPerMinute),
            elevationMeters: (workout.metadata?[HKMetadataKeyElevationAscended] as? HKQuantity)?.doubleValue(for: .meter()),
            indoor: workout.metadata?[HKMetadataKeyIndoorWorkout] as? Bool,
            source: workout.sourceRevision.source.name
        )
    }

    private func body(_ window: HealthWindow, history: Bool) async throws -> BodySnapshot {
        let kg = HKUnit.gramUnit(with: .kilo)
        async let weight = latest(.bodyMass, unit: kg, until: window.end)
        async let height = latest(.height, unit: .meterUnit(with: .centi), until: window.end)
        async let fat = latest(.bodyFatPercentage, unit: .percent(), until: window.end)
        async let lean = latest(.leanBodyMass, unit: kg, until: window.end)
        async let vo2 = latest(.vo2Max, unit: vo2Unit, until: window.end)
        async let earlier = first(.bodyMass, unit: kg, in: window)
        var snapshot = BodySnapshot()
        snapshot.weightKg = try await weight
        // Height is often entered once, after the period asked for: the latest one still gives the BMI.
        if let height = try await height { snapshot.heightCm = height } else { snapshot.heightCm = try await latest(.height, unit: .meterUnit(with: .centi)) }
        if let fat = try await fat { snapshot.bodyFatPercent = (value: fat.value * 100, date: fat.date) }
        snapshot.leanMassKg = try await lean
        snapshot.vo2Max = try await vo2
        snapshot.weightAtStartKg = try await earlier
        if history { snapshot.days = try await bodyDays(window) }
        return snapshot
    }

    private func bodyDays(_ window: HealthWindow) async throws -> [BodyDay] {
        let kg = HKUnit.gramUnit(with: .kilo)
        async let weights = readings(.bodyMass, unit: kg, in: window)
        async let fats = readings(.bodyFatPercentage, unit: .percent(), in: window)
        async let leans = readings(.leanBodyMass, unit: kg, in: window)
        return HealthBody.days(
            weights: try await weights,
            bodyFat: try await fats.map { BodyReading(date: $0.date, value: $0.value * 100) },
            leanMass: try await leans
        )
    }

    /// The last reading before `until`, so a period in the past reads the figures of its own end.
    private func latest(_ id: HKQuantityTypeIdentifier, unit: HKUnit, until: Date? = nil) async throws -> (value: Double, date: Date)? {
        try await one(id, unit: unit, sort: SortDescriptor(\HKQuantitySample.startDate, order: .reverse),
                      predicate: until.map { HKQuery.predicateForSamples(withStart: nil, end: $0, options: []) })
    }

    private func first(_ id: HKQuantityTypeIdentifier, unit: HKUnit, in window: HealthWindow) async throws -> (value: Double, date: Date)? {
        try await one(id, unit: unit, sort: SortDescriptor(\HKQuantitySample.startDate),
                      predicate: HKQuery.predicateForSamples(withStart: window.start, end: window.end, options: []))
    }

    private func readings(_ id: HKQuantityTypeIdentifier, unit: HKUnit, in window: HealthWindow) async throws -> [BodyReading] {
        guard let type = HKQuantityType.quantityType(forIdentifier: id) else { return [] }
        let predicate = HKQuery.predicateForSamples(withStart: window.start, end: window.end, options: [])
        let descriptor = HKSampleQueryDescriptor(predicates: [.quantitySample(type: type, predicate: predicate)],
                                                 sortDescriptors: [SortDescriptor(\HKQuantitySample.startDate)])
        let samples = try await run { try await descriptor.result(for: self.store) } ?? []
        return samples.map { BodyReading(date: $0.startDate, value: $0.quantity.doubleValue(for: unit)) }
    }

    private func one(_ id: HKQuantityTypeIdentifier, unit: HKUnit, sort: SortDescriptor<HKQuantitySample>, predicate: NSPredicate?) async throws -> (value: Double, date: Date)? {
        guard let type = HKQuantityType.quantityType(forIdentifier: id) else { return nil }
        let descriptor = HKSampleQueryDescriptor(predicates: [.quantitySample(type: type, predicate: predicate)], sortDescriptors: [sort], limit: 1)
        guard let sample = (try await run { try await descriptor.result(for: self.store) })?.first else { return nil }
        return (value: sample.quantity.doubleValue(for: unit), date: sample.startDate)
    }

    /// Santé refuses a type the user never granted with an error of its own: that reads as « nothing recorded ».
    private func run<T>(_ query: () async throws -> T) async throws -> T? {
        do {
            return try await query()
        } catch let error as HKError {
            switch error.code {
            case .errorAuthorizationDenied, .errorAuthorizationNotDetermined, .errorNoData: return nil
            case .errorDatabaseInaccessible:
                throw DeviceToolError("Santé est verrouillé sur \(device) : les données ne sont lisibles que quand l'iPhone est déverrouillé.")
            default: throw DeviceToolError("Santé n'a pas répondu : \(error.localizedDescription)")
            }
        }
    }

    // MARK: One workout in detail

    /// `health_workout`: every series Santé recorded during one workout, its route's altitude, its events and the
    /// plan the watch followed, for the coach to read block by block and kilometre by kilometre (docs/health.md).
    private func workoutDetail(_ args: DeviceToolArgs) async throws -> JSONValue {
        let options = try WorkoutDetailOptions.parse(args)
        let workout = try await findWorkout(args)
        async let heart = series(.heartRate, beatsPerMinute, workout)
        async let walked = series(.distanceWalkingRunning, .meter(), workout)
        async let cycled = series(.distanceCycling, .meter(), workout)
        async let swum = series(.distanceSwimming, .meter(), workout)
        async let steps = series(.stepCount, .count(), workout)
        async let energy = series(.activeEnergyBurned, .kilocalorie(), workout)
        async let runPower = series(.runningPower, .watt(), workout)
        async let bikePower = series(.cyclingPower, .watt(), workout)
        async let runSpeed = series(.runningSpeed, HKUnit.meter().unitDivided(by: .second()), workout)
        async let cadence = series(.cyclingCadence, HKUnit.count().unitDivided(by: .minute()), workout)
        async let strideRead = series(.runningStrideLength, .meter(), workout)
        async let oscillation = series(.runningVerticalOscillation, .meterUnit(with: .centi), workout)
        async let contact = series(.runningGroundContactTime, .secondUnit(with: .milli), workout)
        async let strokes = series(.swimmingStrokeCount, .count(), workout)
        async let routeRead = route(workout)
        async let planRead = plan(workout)
        async let effortRead = effort(workout)
        async let recoveryRead = recovery(workout)

        var data = WorkoutDetailData(summary: summary(workout))
        data.heartRate = try await heart
        let distances = [try await walked, try await cycled, try await swum]
        data.distance = distances.max { total($0) < total($1) } ?? []
        data.steps = try await steps
        data.activeEnergy = try await energy
        let powers = [try await runPower, try await bikePower]
        data.power = powers.max { $0.count < $1.count } ?? []
        data.speed = try await runSpeed
        data.cyclingCadence = try await cadence
        data.strideLength = try await strideRead
        data.verticalOscillation = try await oscillation
        data.groundContactTime = try await contact
        data.strokes = try await strokes
        data.route = try await routeRead
        let planned = await planRead
        data.planName = planned.name
        data.plan = planned.steps
        let scores = try await effortRead
        data.effort = scores.rated
        data.estimatedEffort = scores.estimated
        data.heartRateRecovery = try await recoveryRead
        data.pauses = Self.pauses(workout)
        data.stretches = Self.stretches(workout)
        data.totals = Self.totals(workout)
        data.metadata = Self.metadata(workout.metadata)

        var out = WorkoutDetailReport.json(data, options: options)
        if !(await Self.detailsAsked(store: store)), case var .object(fields) = out {
            fields["note"] = .string("Nuo n'a pas encore demandé à Santé le parcours, la puissance, la foulée, la cadence de pédalage, la natation, l'effort et la récupération : l'utilisateur peut les autoriser dans Nuo, Réglages › Accès des bots, Santé.")
            out = .object(fields)
        }
        return out
    }

    private func total(_ series: [WorkoutPoint]) -> Double { series.reduce(0) { $0 + $1.value } }

    /// The workout of `id`, or the latest one (of `type`).
    private func findWorkout(_ args: DeviceToolArgs) async throws -> HKWorkout {
        if let id = args.string("id") {
            guard let uuid = UUID(uuidString: id) else { throw DeviceToolError("id invalide « \(id) » : prends l'id que donne health_workouts.") }
            let descriptor = HKSampleQueryDescriptor(predicates: [.workout(HKQuery.predicateForObject(with: uuid))], sortDescriptors: [], limit: 1)
            guard let found = (try await run { try await descriptor.result(for: self.store) })?.first else {
                throw DeviceToolError("Aucun entraînement \(id) dans Santé sur \(device).")
            }
            return found
        }
        let wanted = args.string("type")?.lowercased()
        let descriptor = HKSampleQueryDescriptor(predicates: [.workout(nil)], sortDescriptors: [SortDescriptor(\HKWorkout.startDate, order: .reverse)], limit: wanted == nil ? 1 : 200)
        let found = try await run { try await descriptor.result(for: self.store) } ?? []
        guard let workout = found.first(where: { wanted == nil || Self.matches($0.workoutActivityType, wanted ?? "") }) else {
            throw DeviceToolError(wanted.map { "Aucun entraînement de type \($0) dans Santé sur \(device)." } ?? "Aucun entraînement dans Santé sur \(device).")
        }
        return workout
    }

    /// Every reading of one type during the workout, series unrolled. When several apps or devices recorded the same
    /// thing (the iPhone's steps and the watch's), only the workout's own source is kept, or else the fullest one, so
    /// nothing counts twice.
    private func series(_ id: HKQuantityTypeIdentifier, _ unit: HKUnit, _ workout: HKWorkout) async throws -> [WorkoutPoint] {
        let predicate = HKQuery.predicateForSamples(withStart: workout.startDate, end: workout.endDate, options: [])
        let descriptor = HKQuantitySeriesSampleQueryDescriptor(
            predicate: .quantitySample(type: HKQuantityType(id), predicate: predicate),
            options: [.orderByQuantitySampleStartDate, .includeSample]
        )
        let own = workout.sourceRevision.source.bundleIdentifier
        let read: [(source: String, point: WorkoutPoint)] = try await run {
            var out: [(source: String, point: WorkoutPoint)] = []
            for try await entry in descriptor.results(for: self.store) {
                let point = WorkoutPoint(start: entry.dateInterval.start, end: entry.dateInterval.end, value: entry.quantity.doubleValue(for: unit))
                out.append((entry.sample?.sourceRevision.source.bundleIdentifier ?? "", point))
                if out.count >= 60_000 { break }
            }
            return out
        } ?? []
        let bySource = Dictionary(grouping: read, by: { $0.source })
        let kept = bySource[own] ?? bySource.values.max { $0.count < $1.count } ?? []
        return kept.map { $0.point }
    }

    /// The route's altitudes, with their times: the coordinates stay in Santé.
    private func route(_ workout: HKWorkout) async throws -> [WorkoutRoutePoint] {
        let descriptor = HKSampleQueryDescriptor(predicates: [.workoutRoute(HKQuery.predicateForObjects(from: workout))], sortDescriptors: [])
        let routes = try await run { try await descriptor.result(for: self.store) } ?? []
        var out: [WorkoutRoutePoint] = []
        for route in routes {
            let query = HKWorkoutRouteQueryDescriptor(route)
            let points: [WorkoutRoutePoint] = try await run {
                var points: [WorkoutRoutePoint] = []
                for try await location in query.results(for: self.store) where location.verticalAccuracy >= 0 {
                    points.append(WorkoutRoutePoint(time: location.timestamp, altitude: location.altitude))
                }
                return points
            } ?? []
            out += points
        }
        return out.sorted { $0.time < $1.time }
    }

    /// The custom workout the watch guided, step by step, repetitions unrolled.
    private func plan(_ workout: HKWorkout) async -> (name: String?, steps: [PlannedWorkoutStep]) {
        guard let plan = try? await workout.workoutPlan, case let .custom(custom) = plan.workout else { return (nil, []) }
        var steps: [PlannedWorkoutStep] = []
        if let warmup = custom.warmup { steps.append(Self.planned(warmup, purpose: "warmup")) }
        for (index, block) in custom.blocks.enumerated() {
            for repetition in 0..<max(block.iterations, 1) {
                for interval in block.steps {
                    var step = Self.planned(interval.step, purpose: interval.purpose == .recovery ? "recovery" : "work")
                    step.block = index + 1
                    step.repetition = repetition + 1
                    steps.append(step)
                }
            }
        }
        if let cooldown = custom.cooldown { steps.append(Self.planned(cooldown, purpose: "cooldown")) }
        return (custom.displayName, steps)
    }

    private static func planned(_ step: WorkoutKit.WorkoutStep, purpose: String) -> PlannedWorkoutStep {
        let goal: PlannedWorkoutStep.Goal = switch step.goal {
        case let .time(value, unit): .time(Measurement(value: value, unit: unit).converted(to: .seconds).value)
        case let .distance(value, unit): .distance(Measurement(value: value, unit: unit).converted(to: .meters).value)
        default: .open
        }
        return PlannedWorkoutStep(purpose: purpose, name: step.displayName, goal: goal)
    }

    /// The effort the user rated after the workout (1 to 10), and the watch's estimate.
    private func effort(_ workout: HKWorkout) async throws -> (rated: Double?, estimated: Double?) {
        let predicate = HKQuery.predicateForWorkoutEffortSamplesRelated(workout: workout, activity: nil)
        func latest(_ id: HKQuantityTypeIdentifier) async throws -> Double? {
            let descriptor = HKSampleQueryDescriptor(predicates: [.quantitySample(type: HKQuantityType(id), predicate: predicate)],
                                                     sortDescriptors: [SortDescriptor(\HKQuantitySample.startDate, order: .reverse)], limit: 1)
            return (try await run { try await descriptor.result(for: self.store) })?.first?.quantity.doubleValue(for: .appleEffortScore())
        }
        return (try await latest(.workoutEffortScore), try await latest(.estimatedWorkoutEffortScore))
    }

    /// The beats lost in the minute after the end, as the watch measured it.
    private func recovery(_ workout: HKWorkout) async throws -> Double? {
        let predicate = HKQuery.predicateForSamples(withStart: workout.endDate.addingTimeInterval(-120), end: workout.endDate.addingTimeInterval(900), options: [])
        let descriptor = HKSampleQueryDescriptor(predicates: [.quantitySample(type: HKQuantityType(.heartRateRecoveryOneMinute), predicate: predicate)],
                                                 sortDescriptors: [SortDescriptor(\HKQuantitySample.startDate)], limit: 1)
        return (try await run { try await descriptor.result(for: self.store) })?.first?.quantity.doubleValue(for: beatsPerMinute)
    }

    /// The user's pauses and the watch's auto-pauses: a pause left open runs to the end.
    private static func pauses(_ workout: HKWorkout) -> [DateInterval] {
        var out: [DateInterval] = []
        var manual: Date?
        var motion: Date?
        for event in (workout.workoutEvents ?? []).sorted(by: { $0.dateInterval.start < $1.dateInterval.start }) {
            let at = event.dateInterval.start
            switch event.type {
            case .pause: if manual == nil { manual = at }
            case .motionPaused: if motion == nil { motion = at }
            case .resume:
                if let start = manual, at > start { out.append(DateInterval(start: start, end: at)) }
                manual = nil
            case .motionResumed:
                if let start = motion, at > start { out.append(DateInterval(start: start, end: at)) }
                motion = nil
            default: break
            }
        }
        for start in [manual, motion].compactMap({ $0 }) where workout.endDate > start {
            out.append(DateInterval(start: start, end: workout.endDate))
        }
        // A manual pause and an auto-pause can overlap: merged, so no second counts twice.
        var merged: [DateInterval] = []
        for pause in out.sorted(by: { $0.start < $1.start }) {
            if let last = merged.last, pause.start <= last.end {
                merged[merged.count - 1] = DateInterval(start: last.start, end: max(last.end, pause.end))
            } else {
                merged.append(pause)
            }
        }
        return merged
    }

    /// Segments, laps and markers the watch recorded, and the activities of a multisport workout.
    private static func stretches(_ workout: HKWorkout) -> [WorkoutStretch] {
        var out: [WorkoutStretch] = []
        for event in workout.workoutEvents ?? [] {
            let kind: WorkoutStretch.Kind? = switch event.type {
            case .segment: .segment
            case .lap: .lap
            case .marker: .marker
            default: nil
            }
            guard let kind else { continue }
            out.append(WorkoutStretch(kind: kind, start: event.dateInterval.start, end: event.dateInterval.end))
        }
        let activities = workout.workoutActivities
        if activities.count > 1 {
            for activity in activities {
                out.append(WorkoutStretch(kind: .activity, start: activity.startDate, end: activity.endDate ?? workout.endDate,
                                          name: name(activity.workoutConfiguration.activityType)))
            }
        }
        return out.sorted { $0.start < $1.start }
    }

    /// Santé's own totals and averages for the workout, in the units a coach reads.
    private static func totals(_ workout: HKWorkout) -> [String: JSONValue] {
        let bpm = HKUnit.count().unitDivided(by: .minute())
        let units: [HKQuantityTypeIdentifier: (name: String, unit: HKUnit, places: Int)] = [
            .heartRate: ("heartRateBpm", bpm, 0),
            .distanceWalkingRunning: ("distanceM", .meter(), 0),
            .distanceCycling: ("distanceM", .meter(), 0),
            .distanceSwimming: ("distanceM", .meter(), 0),
            .activeEnergyBurned: ("activeEnergyKcal", .kilocalorie(), 0),
            .basalEnergyBurned: ("restingEnergyKcal", .kilocalorie(), 0),
            .stepCount: ("steps", .count(), 0),
            .runningPower: ("powerW", .watt(), 0),
            .cyclingPower: ("powerW", .watt(), 0),
            .runningSpeed: ("speedKmh", HKUnit.meterUnit(with: .kilo).unitDivided(by: .hour()), 1),
            .cyclingSpeed: ("speedKmh", HKUnit.meterUnit(with: .kilo).unitDivided(by: .hour()), 1),
            .cyclingCadence: ("cadenceRpm", bpm, 0),
            .runningStrideLength: ("strideM", .meter(), 2),
            .runningVerticalOscillation: ("verticalOscillationCm", .meterUnit(with: .centi), 1),
            .runningGroundContactTime: ("groundContactMs", .secondUnit(with: .milli), 0),
            .swimmingStrokeCount: ("strokes", .count(), 0),
            .flightsClimbed: ("flightsClimbed", .count(), 0),
        ]
        var out: [String: JSONValue] = [:]
        for (type, statistics) in workout.allStatistics {
            guard let known = units[HKQuantityTypeIdentifier(rawValue: type.identifier)] else { continue }
            let value = { (q: HKQuantity?) in HealthFormat.rounded(q?.doubleValue(for: known.unit), known.places) }
            out[known.name] = .fields([
                "total": value(statistics.sumQuantity()),
                "average": value(statistics.averageQuantity()),
                "min": value(statistics.minimumQuantity()),
                "max": value(statistics.maximumQuantity()),
            ])
        }
        return out
    }

    /// Every metadata field of the workout, Santé's "HK" prefix dropped: weather, METs, lap length, indoor…
    static func metadata(_ metadata: [String: Any]?) -> [String: JSONValue] {
        var out: [String: JSONValue] = [:]
        for (key, value) in metadata ?? [:] where !key.hasPrefix("_") {
            let name = key.hasPrefix("HK") ? String(key.dropFirst(2)) : key
            switch value {
            case let quantity as HKQuantity: out[name] = .string(quantity.description)
            case let number as NSNumber:
                out[name] = CFGetTypeID(number) == CFBooleanGetTypeID() ? .bool(number.boolValue) : .number(number.doubleValue)
            case let text as String: out[name] = .string(text)
            case let date as Date: out[name] = .string(HealthFormat.time(date))
            default: continue
            }
        }
        return out
    }

    // MARK: Names

    static func name(_ type: HKWorkoutActivityType) -> String {
        switch type {
        case .running: "running"
        case .walking: "walking"
        case .cycling: "cycling"
        case .swimming: "swimming"
        case .hiking: "hiking"
        case .traditionalStrengthTraining, .functionalStrengthTraining: "strength"
        case .highIntensityIntervalTraining: "hiit"
        case .yoga: "yoga"
        case .rowing: "rowing"
        case .elliptical: "elliptical"
        case .stairClimbing, .stairs: "stairs"
        case .soccer: "soccer"
        case .tennis: "tennis"
        case .basketball: "basketball"
        case .boxing, .kickboxing: "boxing"
        case .dance, .cardioDance: "dance"
        case .pilates: "pilates"
        case .climbing: "climbing"
        case .skatingSports: "skating"
        case .downhillSkiing, .crossCountrySkiing, .snowSports: "skiing"
        case .coreTraining: "core"
        case .flexibility, .cooldown: "stretching"
        case .mindAndBody: "breathing"
        default: "other"
        }
    }

    static func french(_ type: HKWorkoutActivityType) -> String {
        switch name(type) {
        case "running": "course"
        case "walking": "marche"
        case "cycling": "vélo"
        case "swimming": "natation"
        case "hiking": "randonnée"
        case "strength": "musculation"
        case "rowing": "rameur"
        case "elliptical": "elliptique"
        case "stairs": "escaliers"
        case "soccer": "football"
        case "basketball": "basket"
        case "boxing": "boxe"
        case "dance": "danse"
        case "climbing": "escalade"
        case "skating": "patinage"
        case "skiing": "ski"
        case "stretching": "étirements"
        case "breathing": "respiration"
        case "core": "gainage"
        default: name(type)
        }
    }
}
#endif
