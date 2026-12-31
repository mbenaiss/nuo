import SwiftUI

/// Today beside a conversation: its hours, then the reminders left. Tasks and events are what most conversations are
/// about, so they stay in sight without leaving the chat.
struct DayPanel: View {
    @Environment(SessionStore.self) private var session
    @Environment(MacNavigator.self) private var navigator
    @State private var store = CalendarStore.shared
    @State private var reminders = RemindersStore.shared
    @State private var editor: EventEditorTarget?
    @State private var shown: AgendaItem?

    var body: some View {
        TimelineView(.everyMinute) { context in
            let day = AgendaCalendar.current.startOfDay(for: context.date)
            VStack(alignment: .leading, spacing: 0) {
                header(day)
                TimeGridView(days: [day], hourHeight: CalendarMetrics.compactHourHeight, showsHeader: false,
                             onSelect: { shown = $0 }, onCreate: create)
                    .id(day)
                Divider()
                todayReminders
            }
            .task(id: "\(day.timeIntervalSince1970)-\(store.loaded)") {
                await store.ensureLoaded(DateInterval(start: day, end: AgendaCalendar.add(1, to: day)))
            }
        }
        .background(Color.page)
        .task(id: navigator.refreshTick) {
            store.attach(session.api)
            if !store.loaded { await store.load() }
        }
        .sheet(item: $editor) { EventEditorView(target: $0) }
        .sheet(item: $shown) { item in
            EventDetailView(uid: item.uid, seed: item) { shown = nil }
                .frame(width: 420, height: 560)
                .safeAreaInset(edge: .bottom) {
                    HStack {
                        Spacer()
                        Button("Close") { shown = nil }.keyboardShortcut(.cancelAction)
                    }
                    .padding(Spacing.md)
                }
        }
    }

    private func header(_ day: Date) -> some View {
        HStack(alignment: .firstTextBaseline) {
            Button { openCalendar(day) } label: {
                Text(AgendaText.capitalized(day.formatted(Date.FormatStyle(locale: ValueFormat.locale).weekday(.wide).day().month(.wide))))
                    .font(.title3.bold())
                    .foregroundStyle(Color.ink)
                    .lineLimit(1)
            }
            .buttonStyle(.plain)
            .help("Open the calendar")
            Spacer()
            Button {
                editor = EventEditorTarget(item: nil, draft: EventDraft.blank(on: day, calendarId: CalendarBridge.shared.defaultCalendarId))
            } label: {
                Image(systemName: "plus").font(.body.weight(.medium)).frame(width: 28, height: 28).contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .foregroundStyle(Color.text2)
            .help("New Event")
            .accessibilityLabel("New Event")
        }
        .padding(.horizontal, Spacing.md)
        .padding(.top, Spacing.md)
        .padding(.bottom, Spacing.sm)
    }

    private var todayReminders: some View {
        let items = reminders.items(in: .today)
        return VStack(alignment: .leading, spacing: Spacing.sm) {
            Button { navigator.sidebar = .reminders(.today) } label: {
                Text("Reminders").font(.headline).foregroundStyle(Color.ink)
            }
            .buttonStyle(.plain)
            if items.isEmpty {
                Text("Nothing for today.").font(.callout).foregroundStyle(Color.text2)
            }
            ScrollView {
                VStack(alignment: .leading, spacing: Spacing.sm) {
                    ForEach(items) { reminder in row(reminder) }
                }
            }
            .scrollBounceBehavior(.basedOnSize)
            .frame(maxHeight: min(CGFloat(items.count) * 34, 200))
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(Spacing.md)
    }

    private func row(_ reminder: Reminder) -> some View {
        let late = !reminder.isDone && (reminder.effectiveDate.map { $0 < Date() } ?? false)
        return HStack(alignment: .firstTextBaseline, spacing: Spacing.sm) {
            MacReminderCheckbox(checked: reminder.isDone, priority: reminder.priority) { reminders.toggleDone(reminder) }
                .alignmentGuide(.firstTextBaseline) { $0[VerticalAlignment.center] + 5 }
            Text(reminder.title).font(.callout).foregroundStyle(reminder.isDone ? Color.text3 : Color.ink).lineLimit(1)
            Spacer(minLength: Spacing.xs)
            if let date = reminder.effectiveDate {
                Text(ReminderStyle.dateLabel(date, segment: AgendaCalendar.current.isDateInToday(date) ? .today : .overdue))
                    .font(.caption.monospacedDigit())
                    .foregroundStyle(late ? Color.accentInk : Color.text2)
                    .lineLimit(1)
            }
        }
    }

    private func create(_ start: Date, _ end: Date) {
        editor = EventEditorTarget(item: nil, draft: EventDraft(title: "", start: start, end: end, calendarId: CalendarBridge.shared.defaultCalendarId))
    }

    private func openCalendar(_ day: Date) {
        navigator.calendarDate = day
        navigator.sidebar = .calendar
    }
}
