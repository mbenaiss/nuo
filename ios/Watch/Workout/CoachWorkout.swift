import Foundation
import HealthKit
import WatchKit

/// A workout the watch records itself, so the Coach can be asked mid-session with the heart rate in view.
/// Everything stays on the watch and in Santé: no figure goes into a prompt or to the gateway. Santé syncs the finished
/// workout to the iPhone, where the Coach's existing health tools may read it later, as they read any workout.
@MainActor
@Observable
final class CoachWorkout: NSObject {
    static let shared = CoachWorkout()

    enum Kind: String, CaseIterable, Identifiable {
        case strength, hiit, running, cycling, other

        var id: String { rawValue }

        var title: String {
            switch self {
            case .strength: String(localized: "workout.kind.strength", defaultValue: "Strength")
            case .hiit: String(localized: "workout.kind.hiit", defaultValue: "HIIT")
            case .running: String(localized: "workout.kind.running", defaultValue: "Run")
            case .cycling: String(localized: "workout.kind.cycling", defaultValue: "Ride")
            case .other: String(localized: "workout.kind.other", defaultValue: "Other")
            }
        }

        var symbol: String {
            switch self {
            case .strength: "dumbbell.fill"
            case .hiit: "bolt.heart.fill"
            case .running: "figure.run"
            case .cycling: "figure.outdoor.cycle"
            case .other: "figure.mixed.cardio"
            }
        }

        var activity: HKWorkoutActivityType {
            switch self {
            case .strength: .traditionalStrengthTraining
            case .hiit: .highIntensityIntervalTraining
            case .running: .running
            case .cycling: .cycling
            case .other: .mixedCardio
            }
        }

        var location: HKWorkoutSessionLocationType {
            switch self {
            case .running, .cycling: .outdoor
            default: .indoor
            }
        }
    }

    enum Phase: Equatable {
        case idle, starting, running, paused, ending
    }

    private(set) var phase: Phase = .idle
    private(set) var kind: Kind?
    private(set) var startDate: Date?
    private(set) var heartRate: Double?
    private(set) var activeCalories: Double = 0
    private(set) var failure: String?
    /// The WOD or minute clock counted through, nil for a workout without one.
    private(set) var plan: IntervalPlan?
    /// Rests taken: the set that comes next is one more.
    private(set) var sets = 0
    private(set) var restSeconds: Int

    /// Started by the iPhone's gym session (`HKHealthStore.startWatchApp`): it ends with that session. Kept across a
    /// relaunch, as the session itself is.
    private(set) var fromPhone = UserDefaults.standard.bool(forKey: AppIdentity.local(.watchWorkoutFromPhone)) {
        didSet { defaults.set(fromPhone, forKey: AppIdentity.local(.watchWorkoutFromPhone)) }
    }

    /// Not while starting: Santé's sheet may still refuse, so the picker stays.
    var isActive: Bool { phase != .idle && phase != .starting }

    @ObservationIgnored private let store = HKHealthStore()
    @ObservationIgnored private var session: HKWorkoutSession?
    @ObservationIgnored private var builder: HKLiveWorkoutBuilder?
    @ObservationIgnored private var cues: Task<Void, Never>?
    @ObservationIgnored private var lastStep: String?
    @ObservationIgnored private var lastSecond: Int?
    @ObservationIgnored private let defaults = UserDefaults.standard

    static let restChoices = [60, 90, 120, 180]

    override init() {
        let saved = UserDefaults.standard.integer(forKey: AppIdentity.local(.watchRestSeconds))
        restSeconds = Self.restChoices.contains(saved) ? saved : 90
        super.init()
    }

    static var isAvailable: Bool { HKHealthStore.isHealthDataAvailable() }

    /// The workout itself to write; heart rate and energy to show. Nothing else is asked.
    private static let share: Set<HKSampleType> = [HKQuantityType.workoutType()]
    private static let read: Set<HKObjectType> = [HKQuantityType(.heartRate), HKQuantityType(.activeEnergyBurned)]

    /// Time on the clock, pauses left out.
    func elapsed(at date: Date) -> TimeInterval {
        builder?.elapsedTime(at: date) ?? 0
    }

    func start(_ kind: Kind, plan: IntervalPlan? = nil) async {
        guard phase == .idle else { return }
        phase = .starting
        failure = nil
        do {
            try await store.requestAuthorization(toShare: Self.share, read: Self.read)
            // The sheet returns without error on a refusal; only the write status says so (the read one stays hidden).
            guard store.authorizationStatus(for: HKQuantityType.workoutType()) == .sharingAuthorized else {
                throw HKError(.errorAuthorizationDenied)
            }
            let configuration = HKWorkoutConfiguration()
            configuration.activityType = kind.activity
            configuration.locationType = kind.location
            let session = try HKWorkoutSession(healthStore: store, configuration: configuration)
            let builder = session.associatedWorkoutBuilder()
            builder.dataSource = HKLiveWorkoutDataSource(healthStore: store, workoutConfiguration: configuration)
            attach(session, builder, kind: kind)
            self.plan = plan
            defaults.set(plan.flatMap { try? JSONEncoder().encode($0) }, forKey: AppIdentity.local(.watchWorkoutPlan))
            let now = Date()
            session.startActivity(with: now)
            try await builder.beginCollection(at: now)
            startDate = now
            phase = .running
            startCues()
        } catch {
            session?.end()
            reset()
            failure = String(localized: "The workout didn't start: allow Nuo in Health, then try again.")
        }
    }

    /// The iPhone's gym session started: a strength workout keeps Nuo running wrist down, so its rests show and buzz
    /// on time. One already under way is kept as it is.
    func startForPhone() async {
        guard phase == .idle else { return }
        WatchRouter.shared.pending = .workout
        await start(.strength)
        fromPhone = isActive
    }

    /// The iPhone's session is over (every set done, finished or left): the workout it started ends and is saved.
    func phoneSessionEnded(sentAt: Date) async {
        // A message queued before this workout began is about an earlier session.
        guard fromPhone, isActive, let startDate, sentAt > startDate else { return }
        await end()
    }

    func pause() { session?.pause() }
    func resume() { session?.resume() }

    /// Saves the workout to Santé. Also the way out after a failure, so a session never keeps running unseen.
    func end() async {
        guard let session, let builder, phase != .ending else { return }
        phase = .ending
        if WatchRest.shared.isLocal { WatchRest.shared.dismiss() }
        session.end()
        do {
            try await builder.endCollection(at: .now)
            _ = try await builder.finishWorkout()
        } catch {
            failure = String(localized: "The workout ended but couldn't be saved in Health.")
        }
        reset()
    }

    /// After a crash or a relaunch watchOS keeps the session alive: take it back, or it runs with no button to stop it.
    func recover() async {
        guard phase == .idle, Self.isAvailable, let session = try? await store.recoverActiveWorkoutSession() else { return }
        let builder = session.associatedWorkoutBuilder()
        // The recovered builder comes back without a source: heart rate and energy would stop.
        builder.dataSource = HKLiveWorkoutDataSource(healthStore: store, workoutConfiguration: session.workoutConfiguration)
        let kind = Kind.allCases.first { $0.activity == session.workoutConfiguration.activityType } ?? .other
        attach(session, builder, kind: kind)
        startDate = session.startDate ?? builder.startDate
        plan = defaults.data(forKey: AppIdentity.local(.watchWorkoutPlan)).flatMap { try? JSONDecoder().decode(IntervalPlan.self, from: $0) }
        phase = session.state == .paused ? .paused : .running
        startCues()
    }

    private func attach(_ session: HKWorkoutSession, _ builder: HKLiveWorkoutBuilder, kind: Kind) {
        session.delegate = self
        builder.delegate = self
        self.session = session
        self.builder = builder
        self.kind = kind
        heartRate = nil
        activeCalories = 0
    }

    /// A rest between two sets, counted down on the rest screen; its length is kept for the next one.
    func rest(_ seconds: Int) {
        restSeconds = seconds
        defaults.set(seconds, forKey: AppIdentity.local(.watchRestSeconds))
        sets += 1
        WatchRest.shared.start(seconds: seconds, title: String(localized: "Rest"), next: String(localized: "Set \(sets + 1)"))
    }

    /// Where the plan is now, on the workout's clock.
    func position(at date: Date) -> IntervalPlan.Position? {
        plan?.position(at: elapsed(at: date))
    }

    /// The wrist feels each change and the last three seconds, screen off or not: the workout keeps the app running.
    private func startCues() {
        cues?.cancel()
        lastStep = nil
        lastSecond = nil
        guard plan != nil else { return }
        cues = Task { [weak self] in
            while !Task.isCancelled {
                self?.cue()
                try? await Task.sleep(for: .milliseconds(250))
            }
        }
    }

    private func cue() {
        guard phase == .running, let position = position(at: .now) else { return }
        let device = WKInterfaceDevice.current()
        let step = "\(position.round)-\(position.index)-\(position.isOver)"
        if let lastStep, lastStep != step {
            device.play(position.isOver ? .success : position.step.work ? .start : .stop)
        }
        lastStep = step
        let second = position.isOver ? nil : position.remaining.map { Int($0.rounded(.up)) }
        if let second, (1...3).contains(second), second != lastSecond { device.play(.click) }
        lastSecond = second
    }

    private func reset() {
        cues?.cancel()
        cues = nil
        plan = nil
        sets = 0
        fromPhone = false
        defaults.removeObject(forKey: AppIdentity.local(.watchWorkoutPlan))
        session = nil
        builder = nil
        kind = nil
        startDate = nil
        heartRate = nil
        activeCalories = 0
        phase = .idle
    }

    private func collected(_ statistics: [HKStatistics]) {
        for item in statistics {
            switch item.quantityType {
            case HKQuantityType(.heartRate):
                heartRate = item.mostRecentQuantity()?.doubleValue(for: .count().unitDivided(by: .minute()))
            case HKQuantityType(.activeEnergyBurned):
                activeCalories = item.sumQuantity()?.doubleValue(for: .kilocalorie()) ?? activeCalories
            default:
                break
            }
        }
    }

    private func changed(to state: HKWorkoutSessionState) {
        switch state {
        case .running: if phase != .ending { phase = .running }
        case .paused: if phase != .ending { phase = .paused }
        default: break
        }
    }
}

extension CoachWorkout: HKWorkoutSessionDelegate {
    nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didChangeTo toState: HKWorkoutSessionState,
                                    from fromState: HKWorkoutSessionState, date: Date) {
        Task { @MainActor in self.changed(to: toState) }
    }

    nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didFailWithError error: Error) {
        Task { @MainActor in
            self.failure = error.localizedDescription
            await self.end()
        }
    }
}

extension CoachWorkout: HKLiveWorkoutBuilderDelegate {
    nonisolated func workoutBuilderDidCollectEvent(_ workoutBuilder: HKLiveWorkoutBuilder) {}

    nonisolated func workoutBuilder(_ workoutBuilder: HKLiveWorkoutBuilder, didCollectDataOf collectedTypes: Set<HKSampleType>) {
        let statistics = collectedTypes.compactMap { ($0 as? HKQuantityType).flatMap(workoutBuilder.statistics(for:)) }
        Task { @MainActor in self.collected(statistics) }
    }
}
