import AppIntents
import RelevanceKit
import SwiftUI
import WidgetKit

// Smart Stack ranking: each entry says how much it matters at its own date, so the stack brings
// the next meeting, a reminder falling due or a fresh reply to the top by itself.

extension TimelineEntryRelevance {
    init?(_ score: SmartStackRelevance.Score?) {
        guard let score, score.duration > 0 else { return nil }
        self.init(score: score.score, duration: score.duration)
    }
}

extension AgendaEntry {
    var relevance: TimelineEntryRelevance? {
        guard snapshot.status != .signedOut, let next = snapshot.upcoming(at: date, limit: 1).first else { return nil }
        return TimelineEntryRelevance(SmartStackRelevance.agenda(start: next.start, end: next.end, now: date))
    }
}

extension RemindersEntry {
    var relevance: TimelineEntryRelevance? {
        guard snapshot.status != .signedOut else { return nil }
        return TimelineEntryRelevance(SmartStackRelevance.reminders(dueDates: snapshot.today(at: date).compactMap(\.effectiveDate), now: date))
    }
}

extension ReplyEntry {
    var relevance: TimelineEntryRelevance? {
        TimelineEntryRelevance(SmartStackRelevance.lastReply(at: reply?.at, now: date))
    }
}

extension WidgetAgendaSnapshot {
    /// The coming timed events, for the stack to suggest the widget around them even when it isn't in the stack.
    func relevantContexts(now: Date) -> [WidgetRelevanceAttribute<Void>] {
        upcoming(at: now, limit: 6).filter { !$0.allDay }.map { item in
            let start = item.start.addingTimeInterval(-SmartStackRelevance.eventLead)
            return WidgetRelevanceAttribute(context: .date(interval: DateInterval(start: start, end: max(item.end, item.start.addingTimeInterval(60))), kind: .scheduled))
        }
    }
}

extension WidgetRemindersSnapshot {
    func relevantContexts(now: Date) -> [WidgetRelevanceAttribute<Void>] {
        today(at: now).compactMap(\.effectiveDate).filter { $0 > now }.prefix(6).map { due in
            WidgetRelevanceAttribute(context: .date(interval: DateInterval(start: due.addingTimeInterval(-SmartStackRelevance.reminderWindow), end: due.addingTimeInterval(SmartStackRelevance.overdueWindow)), kind: .scheduled))
        }
    }
}

// MARK: - Tick a reminder from the stack

/// The circle of a reminder row in the Smart Stack: done on the gateway with the watch's own token.
struct CompleteWatchReminderIntent: AppIntent {
    static let title: LocalizedStringResource = "Complete reminder"
    static let isDiscoverable = false

    @Parameter(title: "Reminder")
    var reminderId: String

    init() {}

    init(reminderId: String) {
        self.reminderId = reminderId
    }

    func perform() async throws -> some IntentResult {
        RemindersLoader.markDone(reminderId)
        try? await WidgetGateway.watch()?.setReminderDone(id: reminderId, done: true)
        WidgetCenter.shared.reloadTimelines(ofKind: RemindersComplication.kind)
        return .result()
    }
}

/// Up to two of today's reminders. In the Smart Stack the circle ticks one off; on a watch face the whole
/// complication is a single tap target, so the rows stay plain text there.
struct ReminderStackRows: View {
    @Environment(\.showsWidgetContainerBackground) private var inStack
    let items: [ReminderWireItem]
    let now: Date

    var body: some View {
        ForEach(items) { item in
            HStack(spacing: 4) {
                if inStack {
                    Button(intent: CompleteWatchReminderIntent(reminderId: item.id)) {
                        Image(systemName: "circle")
                            .font(.footnote.weight(.semibold))
                            .frame(width: 16, height: 16)
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Complete \(item.title)")
                }
                Text(item.title)
                    .font(.footnote)
                    .foregroundStyle((item.effectiveDate ?? .distantFuture) < now ? .red : .primary)
                    .lineLimit(1)
            }
        }
    }
}
