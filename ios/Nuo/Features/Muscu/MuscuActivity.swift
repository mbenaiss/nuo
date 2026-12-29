import ActivityKit
import Foundation

/// The lock screen and Dynamic Island activity of the session in progress: local updates only, the rest counts down
/// by itself (`Text(timerInterval:)`), so a suspended app still shows it right. It goes stale as the rest ends, which
/// swaps the countdown for « Rest over ».
@MainActor
final class MuscuActivity {
    private typealias State = MuscuActivityAttributes.ContentState

    private var activityId: String?
    /// Its name can't change: a session started after a rest from the chat gets an activity of its own.
    private var activityName: String?
    private var lastState: State?

    func update(session: MuscuSession, run: MuscuRun) {
        let state = State(step: run.stepLabel(in: session), restUntil: run.rest?.until, restTotal: run.rest?.total,
                          setsDone: run.setsDone, setsTotal: run.setsTotal(in: session))
        show(state, attributes: MuscuActivityAttributes(sessionName: session.name, startedAt: run.startedAt))
    }

    /// A rest started from the Coach's chat, with no session and so no sets to count.
    func update(freeRest: MuscuFreeRest) {
        let state = State(step: String(localized: "Next set"), restUntil: freeRest.until, restTotal: freeRest.total, setsDone: 0, setsTotal: 0)
        show(state, attributes: MuscuActivityAttributes(sessionName: String(localized: "Gym"),
                                                        startedAt: freeRest.until.addingTimeInterval(-TimeInterval(freeRest.total))))
    }

    private func show(_ state: State, attributes: MuscuActivityAttributes) {
        if let id = activityId, activityName != attributes.sessionName {
            Self.withActivities(where: { $0.id == id }) { await $0.end(nil, dismissalPolicy: .immediate) }
            activityId = nil
            lastState = nil
        }
        guard state != lastState else { return }
        lastState = state
        let content = ActivityContent(state: state, staleDate: state.restUntil)
        // One left by a previous launch (app killed mid-session) is taken back rather than doubled.
        if activityId == nil {
            activityId = Activity<MuscuActivityAttributes>.activities.first {
                $0.activityState == .active && $0.attributes.sessionName == attributes.sessionName
            }?.id
        }
        activityName = attributes.sessionName
        if let id = activityId {
            Self.withActivities(where: { $0.id == id }) { await $0.update(content) }
            return
        }
        let name = attributes.sessionName
        Self.withActivities(where: { $0.attributes.sessionName != name }) { await $0.end(nil, dismissalPolicy: .immediate) }
        guard ActivityAuthorizationInfo().areActivitiesEnabled else { return }
        activityId = try? Activity.request(attributes: attributes, content: content, pushType: nil).id
        // Refused in the background: asked again once the app is on screen.
        if activityId == nil { lastState = nil }
    }

    func end() {
        lastState = nil
        activityId = nil
        activityName = nil
        Self.withActivities(where: { _ in true }) { await $0.end(nil, dismissalPolicy: .immediate) }
    }

    nonisolated private static func withActivities(
        where match: @escaping @Sendable (Activity<MuscuActivityAttributes>) -> Bool,
        _ body: @escaping @Sendable (Activity<MuscuActivityAttributes>) async -> Void
    ) {
        Task.detached {
            for activity in Activity<MuscuActivityAttributes>.activities where match(activity) { await body(activity) }
        }
    }
}
