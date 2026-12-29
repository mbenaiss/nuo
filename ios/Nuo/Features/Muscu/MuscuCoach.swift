import Foundation
import HealthKit

/// The Coach as the Muscu screen reaches it: its bot (the one with the fitness tool server) and its latest conversation.
@MainActor
enum MuscuCoach {
    static let toolServer = "fitness"

    static func bot(in bots: BotsStore) -> Bot? {
        bots.bots.first { $0.config?.toolServers.contains(toolServer) == true }
    }

    /// Back to the Coach's conversation with nothing written for the user: what they were typing there stays.
    static func show(bots: BotsStore, api: any NuoAPI, router: AppRouter) async {
        guard let coach = bot(in: bots) else { return }
        if case let .chat(open)? = router.path.last, open.botId == coach.id {
            WorkspaceRouter.shared.showsMuscu = false
            WorkspaceRouter.shared.tab = .bots
            return
        }
        await open(nil, send: false, bots: bots, api: api, router: router)
    }

    /// Leaves the Muscu screen for the Coach's conversation, the one already open under it if any: the text waits in
    /// the composer for the user to finish, or goes at once. The run stays saved, and the dumbbell brings it back.
    static func open(_ text: String?, send: Bool, bots: BotsStore, api: any NuoAPI, router: AppRouter) async {
        guard let coach = bot(in: bots) else { return }
        var conversationId: String?
        if case let .chat(open)? = router.path.last, open.botId == coach.id { conversationId = open.conversationId }
        if conversationId == nil { conversationId = try? await api.conversations(botId: coach.id).first?.id }
        var target = ChatTarget(botId: coach.id, conversationId: conversationId)
        if send { target.initialPrompt = text } else { target.initialDraft = text }
        let workspace = WorkspaceRouter.shared
        workspace.showsMuscu = false
        workspace.tab = .bots
        // The chat under the screen is replaced rather than stacked: two live stores on one conversation would both
        // wait for the same tool permission.
        if case let .chat(open)? = router.path.last, open.botId == coach.id {
            router.path[router.path.count - 1] = .chat(target)
        } else {
            router.path.append(.chat(target))
        }
    }
}

/// `nuo://muscu/session/<id>`, `nuo://muscu/use/<name>`, `nuo://muscu/add/<name>` and `nuo://muscu/wod/<id>`, written
/// by the Coach.
@MainActor
enum MuscuLink {
    static func handle(_ parts: [String]) {
        guard let action = parts.first else { return }
        let rest = parts.dropFirst().joined(separator: "/")
        // A link in a chat is untrusted text: a short plain name, or nothing.
        let name = MuscuRun.cleanName(rest)
        let store = MuscuStore.shared
        switch action {
        case "session":
            if let id = Int(rest) { store.show(sessionId: id) }
        case "use":
            if !name.isEmpty { store.useFromCoach(name) }
        case "add":
            if !name.isEmpty { store.addFromCoach(name) }
        case "wod":
            if let id = Int(rest) { MuscuWodStore.shared.show(wodId: id) }
        default:
            break
        }
    }
}

/// The Apple Watch's strength workout that matches a run, read from Santé on the iPhone for the recap only: the
/// figures are shown, never sent to the gateway (docs/health.md).
struct MuscuHealthFigures: Equatable, Sendable {
    var seconds: Int
    var averageHeartRate: Int?
    var maxHeartRate: Int?
    var activeKcal: Int?
}

enum MuscuHealth {
    private static let strength: Set<HKWorkoutActivityType> = [
        .traditionalStrengthTraining, .functionalStrengthTraining, .crossTraining, .highIntensityIntervalTraining,
    ]

    /// The strength workout that overlaps the run the most, or nil (no watch workout, no Santé access).
    static func figures(from start: Date, to end: Date) async -> MuscuHealthFigures? {
        guard HKHealthStore.isHealthDataAvailable(), end > start else { return nil }
        let store = HKHealthStore()
        // The watch is often started a few minutes before the screen, or stopped after it.
        let predicate = HKQuery.predicateForSamples(withStart: start.addingTimeInterval(-1800), end: end.addingTimeInterval(1800), options: [])
        let descriptor = HKSampleQueryDescriptor(predicates: [.workout(predicate)], sortDescriptors: [SortDescriptor(\.startDate)], limit: 20)
        guard let found = try? await descriptor.result(for: store) else { return nil }
        let overlap: (HKWorkout) -> TimeInterval = { min($0.endDate, end).timeIntervalSince(max($0.startDate, start)) }
        guard let workout = found.filter({ strength.contains($0.workoutActivityType) && overlap($0) > 0 }).max(by: { overlap($0) < overlap($1) })
        else { return nil }
        let bpm = HKUnit.count().unitDivided(by: .minute())
        let heart = workout.statistics(for: HKQuantityType(.heartRate))
        let kcal = workout.statistics(for: HKQuantityType(.activeEnergyBurned))?.sumQuantity()?.doubleValue(for: .kilocalorie())
        return MuscuHealthFigures(
            seconds: Int(workout.duration.rounded()),
            averageHeartRate: heart?.averageQuantity().map { Int($0.doubleValue(for: bpm).rounded()) },
            maxHeartRate: heart?.maximumQuantity().map { Int($0.doubleValue(for: bpm).rounded()) },
            activeKcal: kcal.map { Int($0.rounded()) })
    }
}
