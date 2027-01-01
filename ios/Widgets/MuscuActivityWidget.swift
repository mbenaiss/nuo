import ActivityKit
import SwiftUI
import WidgetKit

/// Lock screen, Dynamic Island and the watch's Smart Stack for a session on the Muscu screen: the rest counts down,
/// otherwise the set to do.
struct MuscuSessionActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: MuscuActivityAttributes.self) { context in
            MuscuActivityContent(attributes: context.attributes, state: context.state, isStale: context.isStale)
                // Read from the bench with the phone locked, where iOS can hide every text. Nothing here is private.
                .unredacted()
                .activityBackgroundTint(WPalette.canvas)
                .activitySystemActionForegroundColor(WPalette.ink)
                .widgetURL(MuscuActivityAttributes.link)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Label(context.attributes.sessionName, systemImage: "dumbbell.fill")
                        .font(.caption.weight(.semibold))
                        .lineLimit(1)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    MuscuActivityCountdown(state: context.state, isStale: context.isStale)
                        .font(.system(size: 36, weight: .bold))
                        .minimumScaleFactor(0.5)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    Text(context.state.detail(isStale: context.isStale))
                        .font(.subheadline)
                        .lineLimit(1)
                }
            } compactLeading: {
                Image(systemName: "dumbbell.fill").foregroundStyle(WPalette.accent)
            } compactTrailing: {
                MuscuActivityCountdown(state: context.state, isStale: context.isStale)
                    .frame(maxWidth: 52)
            } minimal: {
                Image(systemName: context.state.isResting(isStale: context.isStale) ? "timer" : "dumbbell.fill").foregroundStyle(WPalette.accent)
            }
            .widgetURL(MuscuActivityAttributes.link)
            .keylineTint(WPalette.accent)
        }
        .supplementalActivityFamilies([.small])
    }
}

private extension MuscuActivityAttributes.ContentState {
    /// A rest that ended while the app was asleep stays in the state: the activity goes stale at that moment.
    func isResting(isStale: Bool) -> Bool { !isStale && (restUntil ?? .distantPast) > .now }

    func title(_ sessionName: String, isStale: Bool) -> String {
        if isResting(isStale: isStale) { return String(localized: "Rest · \(sessionName)") }
        return restUntil == nil ? sessionName : String(localized: "Rest over")
    }

    func detail(isStale: Bool) -> String {
        isResting(isStale: isStale) ? String(localized: "Up next: \(step)") : step
    }
}

/// The rest left, or the sets done when there is no rest.
private struct MuscuActivityCountdown: View {
    let state: MuscuActivityAttributes.ContentState
    let isStale: Bool

    var body: some View {
        let now = Date.now
        if !isStale, let until = state.restUntil, until > now {
            Text(timerInterval: now...until, countsDown: true)
                .monospacedDigit()
                .multilineTextAlignment(.trailing)
                .lineLimit(1)
                .foregroundStyle(WPalette.accent)
        } else if state.setsTotal == 0 {
            // A rest started from the chat, over while the app was asleep: no sets to count.
            Image(systemName: "figure.strengthtraining.traditional")
        } else {
            Text(verbatim: "\(state.setsDone)/\(state.setsTotal)")
                .monospacedDigit()
        }
    }
}

private struct MuscuActivityContent: View {
    @Environment(\.activityFamily) private var family
    let attributes: MuscuActivityAttributes
    let state: MuscuActivityAttributes.ContentState
    let isStale: Bool

    var body: some View {
        if family == .small {
            MuscuActivityWatchView(attributes: attributes, state: state, isStale: isStale)
        } else {
            MuscuActivityLockView(attributes: attributes, state: state, isStale: isStale)
        }
    }
}

/// The Smart Stack of the watch: the countdown first, what comes next under it.
private struct MuscuActivityWatchView: View {
    let attributes: MuscuActivityAttributes
    let state: MuscuActivityAttributes.ContentState
    let isStale: Bool

    var body: some View {
        HStack(spacing: 6) {
            VStack(alignment: .leading, spacing: 1) {
                Text(state.isResting(isStale: isStale) ? String(localized: "Rest") : state.title(attributes.sessionName, isStale: isStale))
                    .font(.headline)
                    .foregroundStyle(WPalette.ink)
                Text(state.step)
                    .font(.caption2)
                    .foregroundStyle(WPalette.text2)
            }
            .lineLimit(2)
            .minimumScaleFactor(0.8)
            Spacer(minLength: 0)
            MuscuActivityCountdown(state: state, isStale: isStale)
                .font(.system(size: 40, weight: .bold))
                .minimumScaleFactor(0.5)
                .foregroundStyle(WPalette.ink)
                .frame(maxWidth: 96, alignment: .trailing)
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 6)
    }
}

private struct MuscuActivityLockView: View {
    let attributes: MuscuActivityAttributes
    let state: MuscuActivityAttributes.ContentState
    let isStale: Bool

    var body: some View {
        let resting = state.isResting(isStale: isStale)
        VStack(spacing: 10) {
            HStack(spacing: 12) {
                // The digits take its room during a rest: they are read from the bench.
                if !resting {
                    Image(systemName: "dumbbell.fill")
                        .font(.title3)
                        .foregroundStyle(WPalette.accent)
                        .frame(width: 40, height: 40)
                        .background(WPalette.chip, in: Circle())
                }
                VStack(alignment: .leading, spacing: 2) {
                    Text(state.title(attributes.sessionName, isStale: isStale))
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(WPalette.ink)
                        .lineLimit(1)
                    Text(state.detail(isStale: isStale))
                        .font(.caption)
                        .foregroundStyle(WPalette.text2)
                        .lineLimit(resting ? 2 : 1)
                    if state.setsTotal > 0 {
                        Text("\(state.setsDone)/\(state.setsTotal) sets")
                            .font(.caption2)
                            .foregroundStyle(WPalette.text3)
                    }
                }
                Spacer(minLength: 8)
                MuscuActivityCountdown(state: state, isStale: isStale)
                    .font(.system(size: resting ? 64 : 34, weight: .bold))
                    .minimumScaleFactor(0.5)
                    .foregroundStyle(WPalette.ink)
                    .frame(maxWidth: resting ? 170 : 110, alignment: .trailing)
            }
            if resting, let until = state.restUntil {
                ProgressView(timerInterval: until.addingTimeInterval(-TimeInterval(max(1, state.restTotal ?? 1)))...until, countsDown: true) {
                    EmptyView()
                } currentValueLabel: {
                    EmptyView()
                }
                .tint(WPalette.accent)
            }
        }
        .padding(16)
    }
}

extension MuscuActivityAttributes {
    static let preview = MuscuActivityAttributes(sessionName: "Upper body", startedAt: .now.addingTimeInterval(-900))
}

#Preview("Rest", as: .content, using: MuscuActivityAttributes.preview) {
    MuscuSessionActivity()
} contentStates: {
    MuscuActivityAttributes.ContentState(step: "Block B · set 2/3", restUntil: .now.addingTimeInterval(62), restTotal: 75, setsDone: 4, setsTotal: 12)
    MuscuActivityAttributes.ContentState(step: "Block B · set 2/3", setsDone: 4, setsTotal: 12)
}
