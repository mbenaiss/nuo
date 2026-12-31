import SwiftUI

#if os(iOS)

enum CalendarMode: String, CaseIterable, Identifiable {
    case list, day, threeDays, week, month
    var id: String { rawValue }

    var label: String {
        switch self {
        case .list: String(localized: "List")
        case .day: String(localized: "Day")
        case .threeDays: String(localized: "3 days")
        case .week: String(localized: "Week")
        case .month: String(localized: "Month")
        }
    }

    var symbol: String {
        switch self {
        case .list: "list.bullet"
        case .day: "calendar.day.timeline.left"
        case .threeDays: "rectangle.split.3x1"
        case .week: "square.grid.4x3.fill"
        case .month: "calendar"
        }
    }
}

/// The Calendar tab: day strip (pull it down for the month), agenda list or time grids, quick add at the bottom.
struct CalendarView: View {
    @Environment(SessionStore.self) private var session
    @Environment(WorkspaceRouter.self) private var workspace
    @Environment(\.scenePhase) private var scenePhase
    @State private var store = CalendarStore.shared
    @State private var bridge = CalendarBridge.shared
    @State private var bookings = BookingStore.shared
    @State private var selectedDay = AgendaCalendar.current.startOfDay(for: Date())
    @State private var mode: CalendarMode = CalendarDemo.mode ?? CalendarMode(rawValue: UserDefaults.standard.string(forKey: AppIdentity.local(.calendarMode)) ?? "") ?? .list
    @State private var monthExpanded = false
    @State private var detail: AgendaItem?
    @State private var editor: EventEditorTarget?
    @State private var path: [CalendarRoute] = []
    /// Bumped to make the list scroll to `selectedDay` (a tap, not a scroll).
    @State private var jump = 0
    /// Height of the quick add field and what is under it, keyboard closed: room kept at the end of the list.
    @State private var listInset: CGFloat = 0
    @State private var keyboardShown = false
    @AppStorage(AppIdentity.local(.calendarAccessDismissed)) private var accessDismissed = false

    enum CalendarRoute: Hashable { case bookings, settings }

    var body: some View {
        NavigationStack(path: $path) {
            VStack(spacing: 0) {
                if mode != .month {
                    CalendarHeader(selectedDay: $selectedDay, expanded: $monthExpanded, weekMode: mode == .week,
                                   showsStrip: mode == .list || mode == .day) { day in
                        selectedDay = day
                        jump += 1
                    }
                    Divider().overlay(Color.line)
                }
                content
            }
            .background(Color.canvas)
            .onGeometryChange(for: CGFloat.self) { $0.safeAreaInsets.bottom } action: { inset in
                if !keyboardShown { listInset = inset }
            }
            .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillShowNotification)) { _ in keyboardShown = true }
            .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillHideNotification)) { _ in keyboardShown = false }
            .dismissesKeyboardOnTouch()
            .navigationTitle(AgendaText.barMonthTitle(selectedDay))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { toolbar }
            .floatingBar {
                EventQuickAddBar { parsed in
                    editor = EventEditorTarget(item: nil, draft: EventDraft(parsed, calendarId: bridge.defaultCalendarId))
                }
                .equatable()
            }
            .navigationDestination(for: CalendarRoute.self) { route in
                switch route {
                case .bookings: BookingHomeView()
                case .settings: CalendarSettingsView()
                }
            }
            .sheet(item: $detail) { item in
                NavigationStack {
                    EventDetailView(uid: item.uid, seed: item) { detail = nil }
                        .navigationBarTitleDisplayMode(.inline)
                        .toolbar { ToolbarItem(placement: .confirmationAction) { Button("OK") { detail = nil } } }
                }
                .presentationDetents([.medium, .large])
                .presentationDragIndicator(.visible)
            }
            .sheet(item: $editor) { target in EventEditorView(target: target) }
            .onChange(of: mode) { _, mode in UserDefaults.standard.set(mode.rawValue, forKey: AppIdentity.local(.calendarMode)) }
        }
        .task {
            store.attach(session.api)
            bookings.attach(session.api)
            if !store.loaded { await store.load() }
            applyDemo()
            if bridge.access == .full { bridge.start() }
        }
        .onChange(of: workspace.focusedAgendaItem) { _, id in openFocused(id) }
        .onChange(of: workspace.showsBookings) { _, show in
            if show { workspace.showsBookings = false; path = [.bookings] }
        }
        .onAppear {
            openFocused(workspace.focusedAgendaItem)
            if workspace.showsBookings { workspace.showsBookings = false; path = [.bookings] }
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .active { store.scheduleRefresh(after: .zero) }
        }
    }

    @ToolbarContentBuilder
    private var toolbar: some ToolbarContent {
        ToolbarItem(placement: .topBarLeading) {
            Button("Today") {
                Haptics.selection()
                withAnimation(.snappy) { selectedDay = AgendaCalendar.current.startOfDay(for: Date()) }
                jump += 1
            }
            .font(.subheadline.weight(.semibold))
            .disabled(AgendaCalendar.current.isDateInToday(selectedDay) && mode != .list)
        }
        ToolbarItemGroup(placement: .topBarTrailing) {
            Menu {
                Picker("Display", selection: $mode) {
                    ForEach(CalendarMode.allCases) { Label($0.label, systemImage: $0.symbol).tag($0) }
                }
                Divider()
                Menu {
                    Toggle("Reminders", isOn: $store.showsReminders)
                    ForEach(store.calendars.filter(\.enabled)) { calendar in
                        Toggle(calendar.title, isOn: Binding(get: { !store.hiddenCalendars.contains(calendar.id) }, set: { _ in store.toggleVisibility(calendar.id) }))
                    }
                } label: { Label("Shown calendars", systemImage: "eye") }
                Button { path = [.settings] } label: { Label("Calendar settings", systemImage: "gearshape") }
            } label: {
                Image(systemName: mode.symbol)
            }
            .accessibilityLabel("Display")
            Button { path = [.bookings] } label: { Image(systemName: "calendar.badge.clock") }
                .accessibilityLabel("Bookings")
        }
    }

    @ViewBuilder
    private var content: some View {
        switch mode {
        case .list:
            AgendaListView(selectedDay: $selectedDay, jump: jump, bottomInset: listInset, showsAccessCard: showsAccessCard,
                           onDismissAccess: { accessDismissed = true }) { item in
                detail = item
            }
            // The list runs under the quick add field, which rides on the keyboard: an inset that moves makes the
            // scroll position realign on the start of a day, so the list jumped each time the keyboard came or went.
            .ignoresSafeArea(edges: .bottom)
        case .day, .threeDays, .week:
            TimeGridView(days: gridDays, selectedUid: detail?.uid, showsHeader: mode != .day, onSelect: { detail = $0 }, onCreate: { start, end in
                editor = EventEditorTarget(item: nil, draft: EventDraft(title: "", start: start, end: end, calendarId: bridge.defaultCalendarId))
            }, onDayTap: mode == .day ? nil : { day in
                selectedDay = day
                mode = .day
            })
            .id(mode)
            .simultaneousGesture(DragGesture(minimumDistance: 40).onEnded { value in
                guard abs(value.translation.width) > abs(value.translation.height) * 2, abs(value.translation.width) > 80 else { return }
                shiftPeriod(value.translation.width < 0 ? 1 : -1)
            })
        case .month:
            MonthAgendaView(selectedDay: $selectedDay, onSelect: { detail = $0 }, onCreate: { day in
                editor = EventEditorTarget(item: nil, draft: EventDraft.blank(on: day, calendarId: bridge.defaultCalendarId))
            })
        }
    }

    private var showsAccessCard: Bool {
        !bridge.isDemo && bridge.access != .full && !accessDismissed
    }

    private var gridDays: [Date] {
        switch mode {
        case .day: [selectedDay]
        case .threeDays: AgendaCalendar.days(from: selectedDay, count: 3)
        default: AgendaCalendar.days(from: AgendaCalendar.startOfWeek(selectedDay), count: 7)
        }
    }

    private func shiftPeriod(_ direction: Int) {
        Haptics.selection()
        let step = mode == .week ? 7 : mode == .threeDays ? 3 : 1
        withAnimation(.snappy) { selectedDay = AgendaCalendar.add(direction * step, to: selectedDay) }
    }

    private func openFocused(_ id: String?) {
        guard let id else { return }
        workspace.focusedAgendaItem = nil
        Task {
            if store.item(id: id) == nil { await store.load() }
            if let item = store.item(id: id) {
                selectedDay = AgendaCalendar.current.startOfDay(for: item.start)
                jump += 1
                detail = item
            }
        }
    }

    private func applyDemo() {
        if let title = CalendarDemo.eventTitle, let item = store.items.first(where: { $0.title == title }) {
            selectedDay = AgendaCalendar.current.startOfDay(for: item.start)
            detail = item
        }
        if CalendarDemo.opensBookings { path = [.bookings] }
        if CalendarDemo.opensSettings { path = [.settings] }
        if CalendarDemo.monthExpanded { monthExpanded = true }
    }
}

/// Week strip with busy dots; pulled down (or its handle tapped) it shows the whole month.
struct CalendarHeader: View {
    @Binding var selectedDay: Date
    @Binding var expanded: Bool
    var weekMode = false
    /// The time grids of several days carry their own day labels.
    var showsStrip = true
    let onPick: (Date) -> Void

    @State private var store = CalendarStore.shared
    @State private var month = Date()
    @State private var weekPosition: Date?
    @ScaledMetric(relativeTo: .callout) private var stripHeight = CalendarMetrics.tickerCellHeight

    private var calendar: Calendar { AgendaCalendar.current }

    private var weeks: [Date] {
        let first = AgendaCalendar.startOfWeek(store.range.start)
        let last = AgendaCalendar.startOfWeek(store.range.end)
        var result: [Date] = []
        var week = first
        while week <= last {
            result.append(week)
            week = AgendaCalendar.add(7, to: week)
        }
        return result
    }

    var body: some View {
        VStack(spacing: 0) {
            if expanded {
                MiniMonthView(month: $month, selected: selectedDay, highlighted: weekMode ? AgendaCalendar.days(from: AgendaCalendar.startOfWeek(selectedDay), count: 7) : []) { day in
                    onPick(day)
                }
                .padding(.horizontal, Spacing.gutter)
                .padding(.top, Spacing.xs)
                .transition(.move(edge: .top).combined(with: .opacity))
            } else if showsStrip {
                strip
            }
            Capsule()
                .fill(Color.text3.opacity(0.5))
                .frame(width: Spacing.xxl + Spacing.xxs, height: Spacing.xxs)
                .padding(.vertical, Spacing.xs - 2)
                .frame(maxWidth: .infinity)
                .contentShape(Rectangle())
                .onTapGesture { toggle() }
                .accessibilityLabel(expanded ? String(localized: "Collapse month") : String(localized: "Show month"))
                .accessibilityAddTraits(.isButton)
        }
        .background(Color.canvas)
        .gesture(DragGesture(minimumDistance: 12).onEnded { value in
            guard abs(value.translation.height) > abs(value.translation.width) else { return }
            if value.translation.height > 24, !expanded { toggle() }
            if value.translation.height < -24, expanded { toggle() }
        })
        .onAppear {
            month = selectedDay
            weekPosition = AgendaCalendar.startOfWeek(selectedDay)
        }
        .onChange(of: selectedDay) { _, day in
            let week = AgendaCalendar.startOfWeek(day)
            if weekPosition != week { withAnimation(.snappy) { weekPosition = week } }
            if !calendar.isDate(day, equalTo: month, toGranularity: .month) { month = day }
        }
        .onChange(of: store.range.start) { _, _ in weekPosition = AgendaCalendar.startOfWeek(selectedDay) }
    }

    private func toggle() {
        Haptics.selection()
        withAnimation(.spring(response: 0.35, dampingFraction: 0.85)) { expanded.toggle() }
    }

    private var strip: some View {
        ScrollView(.horizontal) {
            LazyHStack(spacing: 0) {
                ForEach(weeks, id: \.self) { week in
                    StripWeek(week: week, selectedDay: selection(in: week), today: calendar.startOfDay(for: Date()), onPick: onPick)
                        .equatable()
                        .containerRelativeFrame(.horizontal)
                }
            }
            .scrollTargetLayout()
        }
        .scrollTargetBehavior(.paging)
        .scrollPosition(id: $weekPosition)
        // Earlier weeks loaded while the strip moves would leave it that many weeks off: it starts again at its week.
        .id(store.range.start)
        .scrollIndicators(.hidden)
        .frame(height: stripHeight)
        .padding(.top, Spacing.xxs)
    }

    /// The selected day when that week holds it.
    private func selection(in week: Date) -> Date? {
        AgendaCalendar.startOfWeek(selectedDay) == week ? calendar.startOfDay(for: selectedDay) : nil
    }
}

/// Seven days of the strip. The list under it selects another day each time it scrolls past one: only the week that
/// gains or loses the selection is drawn again.
private struct StripWeek: View, Equatable {
    let week: Date
    let selectedDay: Date?
    let today: Date
    let onPick: (Date) -> Void

    @State private var store = CalendarStore.shared

    nonisolated static func == (lhs: StripWeek, rhs: StripWeek) -> Bool {
        lhs.week == rhs.week && lhs.selectedDay == rhs.selectedDay && lhs.today == rhs.today
    }

    var body: some View {
        HStack(spacing: 0) {
            ForEach(AgendaCalendar.days(from: week, count: 7), id: \.self) { day in
                StripDay(day: day, isToday: day == today, isSelected: day == selectedDay, colors: store.dotColors(on: day), onPick: onPick)
                    .equatable()
            }
        }
        .padding(.horizontal, Spacing.xs)
    }
}

private struct StripDay: View, Equatable {
    let day: Date
    let isToday: Bool
    let isSelected: Bool
    let colors: [Color]
    let onPick: (Date) -> Void

    nonisolated static func == (lhs: StripDay, rhs: StripDay) -> Bool {
        lhs.day == rhs.day && lhs.isToday == rhs.isToday && lhs.isSelected == rhs.isSelected && lhs.colors == rhs.colors
    }

    var body: some View {
        Button {
            Haptics.selection()
            onPick(day)
        } label: {
            VStack(spacing: Spacing.xxs) {
                Text(AgendaText.weekdayLetter(day))
                    .font(.caption2.weight(.semibold))
                    .foregroundStyle(isToday ? Color.accentInk : Color.text3)
                Text(verbatim: "\(AgendaCalendar.current.component(.day, from: day))")
                    .font(.callout.weight(isSelected || isToday ? .bold : .medium).monospacedDigit())
                    .foregroundStyle(isSelected ? Color.onInk : isToday ? Color.accentInk : Color.ink)
                    .frame(width: Spacing.xxl + Spacing.xxs, height: Spacing.xxl + Spacing.xxs)
                    .background(isSelected ? Color.inkFill : Color.clear, in: Circle())
                HStack(spacing: 2) {
                    ForEach(Array(colors.enumerated()), id: \.offset) { _, color in
                        Circle().fill(color).frame(width: CalendarMetrics.busyDot, height: CalendarMetrics.busyDot)
                    }
                }
                .frame(height: CalendarMetrics.busyDot)
            }
            .frame(maxWidth: .infinity)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(AgendaText.dayTitle(day))
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }
}

/// « Mois »: the whole month (on top, or on the left when wide) and the picked day's items beside it.
struct MonthAgendaView: View {
    @Binding var selectedDay: Date
    let onSelect: (AgendaItem) -> Void
    let onCreate: (Date) -> Void

    @State private var store = CalendarStore.shared
    @ScaledMetric(relativeTo: .callout) private var cell = CalendarMetrics.monthGridCell

    /// Today when the month holds it, otherwise its first day.
    static func day(inMonthOf month: Date) -> Date {
        let calendar = AgendaCalendar.current
        if calendar.isDate(Date(), equalTo: month, toGranularity: .month) { return calendar.startOfDay(for: Date()) }
        return AgendaCalendar.startOfMonth(month)
    }

    private var month: Binding<Date> {
        Binding(get: { selectedDay }, set: { selectedDay = Self.day(inMonthOf: $0) })
    }

    var body: some View {
        GeometryReader { proxy in
            // The bottom inset holds the keyboard: opening it must not turn a portrait screen into a wide one.
            if proxy.size.width > proxy.size.height + proxy.safeAreaInsets.bottom {
                HStack(spacing: 0) {
                    ScrollView { grid }
                        .scrollIndicators(.hidden)
                        .frame(width: min(proxy.size.width / 2, CalendarMetrics.monthGridMaxWidth))
                    Divider().overlay(Color.line)
                    dayList
                }
            } else {
                VStack(spacing: 0) {
                    grid
                    Divider().overlay(Color.line)
                    dayList
                }
            }
        }
        .task(id: "\(AgendaCalendar.startOfMonth(selectedDay).timeIntervalSince1970)-\(store.loaded)") {
            await store.ensureLoaded(AgendaCalendar.monthGridInterval(selectedDay))
        }
    }

    private var grid: some View {
        MiniMonthView(month: month, selected: selectedDay, showsTitle: false, cell: min(cell, CalendarMetrics.monthGridCell * 1.3), dayFont: .callout,
                      dot: CalendarMetrics.busyDot, onCreate: onCreate) { day in
            selectedDay = AgendaCalendar.current.startOfDay(for: day)
        }
        .padding(.horizontal, Spacing.gutter)
        .padding(.vertical, Spacing.sm)
        .contentShape(Rectangle())
        .simultaneousGesture(DragGesture(minimumDistance: 24).onEnded { value in
            guard abs(value.translation.width) > abs(value.translation.height) * 2, abs(value.translation.width) > 60 else { return }
            Haptics.selection()
            let next = AgendaCalendar.current.date(byAdding: .month, value: value.translation.width < 0 ? 1 : -1, to: selectedDay) ?? selectedDay
            withAnimation(.snappy) { selectedDay = Self.day(inMonthOf: next) }
        })
    }

    private var dayList: some View {
        ScrollView {
            TimelineView(.periodic(from: .now, by: 60)) { context in
                VStack(alignment: .leading, spacing: Spacing.lg) {
                    if let error = store.error { StaleBanner(message: error) { Task { await store.load() } } }
                    if store.loaded {
                        AgendaDaySection(day: selectedDay, now: context.date, onSelect: onSelect)
                    } else {
                        SkeletonRows(count: 3)
                    }
                }
            }
            .padding(.horizontal, Spacing.gutter)
            .padding(.top, Spacing.sm)
            .padding(.bottom, Spacing.xxl)
        }
        .scrollIndicators(.hidden)
        .refreshable {
            await store.load()
            await CalendarBridge.shared.sync()
        }
    }
}

/// Bottom field: « Dentiste jeudi 14h au 8 rue des Lilas » and return; chips show what was understood.
struct EventQuickAddBar: View, Equatable {
    /// Always the same action: scrolling the list, which renders the page again, leaves the field alone.
    let onDetails: (ParsedEvent) -> Void
    @State private var store = CalendarStore.shared
    @State private var text = ""
    @State private var dictationKey = "event-\(UUID().uuidString)"
    @State private var sending = false
    @State private var failure: String?
    @FocusState private var focused: Bool

    nonisolated static func == (lhs: EventQuickAddBar, rhs: EventQuickAddBar) -> Bool { true }

    /// Nil for an empty field, which has nothing to read: the parser runs a few dozen patterns.
    private var parsed: ParsedEvent? { trimmed.isEmpty ? nil : EventParser.parse(text, calendars: store.calendars) }
    private var trimmed: String { text.trimmingCharacters(in: .whitespacesAndNewlines) }
    private func calendar(for parsed: ParsedEvent) -> CalendarInfo? {
        guard !parsed.needsGoogle else { return nil }
        return store.calendar(id: parsed.calendarId ?? CalendarBridge.shared.defaultCalendarId)
    }

    var body: some View {
        let parsed = self.parsed
        VStack(alignment: .leading, spacing: Spacing.xxs) {
            if let parsed {
                ParsedEventPreview(parsed: parsed, calendar: calendar(for: parsed))
                    .padding(.top, Spacing.xs - 2)
                    .padding(.horizontal, Spacing.xxs)
                    .transition(.move(edge: .bottom).combined(with: .opacity))
            }
            if let failure {
                Text(failure).font(.caption).foregroundStyle(Color.bad).padding(.horizontal, Spacing.xs)
            }
            HStack(spacing: Spacing.sm - 2) {
                Image(systemName: "plus.circle.fill")
                    .font(.title2)
                    .foregroundStyle(Color.accentInk)
                    .padding(.leading, Spacing.xs - 2)
                TextField("New event… (in French) “Déj jeudi 13h”", text: $text, prompt: Text("New event… (in French) “Déj jeudi 13h”").foregroundStyle(Color.text3))
                    .font(.body)
                    .focused($focused)
                    .submitLabel(.done)
                    .onSubmit(submit)
                    .frame(minHeight: 44)
                if trimmed.isEmpty || DictationController.shared.isActive(dictationKey) {
                    DictationButton(key: dictationKey, text: $text, size: 36, compact: true)
                }
                if let parsed {
                    Button {
                        Haptics.tap()
                        onDetails(parsed)
                        text = ""
                    } label: {
                        Image(systemName: "slider.horizontal.3")
                            .font(.body.weight(.medium))
                            .foregroundStyle(Color.text2)
                            .frame(width: 36, height: 36)
                    }
                    .accessibilityLabel("Details")
                    RoundIconButton(symbol: sending ? "hourglass" : "arrow.up", size: 40, label: String(localized: "Add"), action: submit)
                        .disabled(sending)
                        .transition(.scale.combined(with: .opacity))
                }
            }
        }
        .padding(.horizontal, Spacing.xs)
        .padding(.vertical, Spacing.xs - 2)
        .glassSurface(radius: Radius.xl, dense: true)
        .padding(.horizontal, Spacing.gutter)
        .padding(.bottom, Spacing.xs)
        .animation(.spring(response: 0.34, dampingFraction: 0.82), value: trimmed.isEmpty)
        .animation(.snappy(duration: 0.2), value: parsed)
        .task { if let draft = CalendarDemo.quickAddDraft { text = draft } }
    }

    private func submit() {
        // The return key on an empty field only puts the keyboard away.
        guard let result = parsed else { return Keyboard.dismiss() }
        guard !sending else { return }
        sending = true
        failure = nil
        Task {
            do {
                try await CalendarBridge.shared.create(EventDraft(result, calendarId: CalendarBridge.shared.defaultCalendarId))
                text = ""
            } catch {
                Haptics.error()
                failure = error.localizedDescription
            }
            sending = false
        }
    }
}
#endif

/// Days of the agenda as cards, « Maintenant » marker in today's, endless both ways (pages load near the edges).
struct AgendaListView: View {
    @Binding var selectedDay: Date
    let jump: Int
    /// What covers the bottom of the list, when it runs under it.
    var bottomInset: CGFloat = 0
    var showsAccessCard = false
    var onDismissAccess: () -> Void = {}
    let onSelect: (AgendaItem) -> Void

    @State private var store = CalendarStore.shared
    @State private var position = ScrollPosition(idType: AgendaLine.ID.self)
    /// Runs while the list is sent to a day.
    @State private var landing: Task<Void, Never>?
    /// First day rendered. Scrolling to a day makes the lazy stack size every line above it, so the past
    /// is revealed a page at a time instead of all at once. Only a list at rest gets a page: added while it moves,
    /// the lines above throw it weeks away.
    @State private var floor: Date?
    @State private var settled = false
    @State private var isIdle = true
    /// The line on top while a page of the past is about to go above it: where it stands is read just before.
    @State private var held: AgendaLine.ID?

    private func floor(below day: Date) -> Date {
        AgendaPast.floor(below: day, loadedFrom: store.range.start)
    }

    var body: some View {
        let all = store.agendaDays(including: [Date(), selectedDay])
        let start = floor ?? floor(below: min(selectedDay, Date()))
        let firstShown = all.firstIndex { $0 >= start } ?? all.count
        AgendaDays(days: Array(all[firstShown...]), held: held, bottomInset: bottomInset, showsAccessCard: showsAccessCard,
                   position: $position, onDismissAccess: onDismissAccess, onIdle: { isIdle = $0; revealPast() }, onHeld: reveal,
                   onLastDay: { day in Task { await store.extend(toward: day) } }, onSelect: onSelect)
            .equatable()
            .onAppear {
                if floor == nil { floor = floor(below: min(selectedDay, Date())) }
                scroll(to: selectedDay, animated: false)
            }
            // Lazy rows above the target only get their real height once laid out: aim again when the data lands.
            .onChange(of: store.loaded) { _, _ in scroll(to: selectedDay, animated: false) }
            .task {
                try? await Task.sleep(for: .milliseconds(300))
                scroll(to: selectedDay, animated: false)
                try? await Task.sleep(for: .milliseconds(500))
                settled = true
                revealPast()
            }
            .onChange(of: store.range.start) { _, _ in revealPast() }
            .onChange(of: jump) { _, _ in jumpTo(selectedDay) }
            .onChange(of: position.viewID(type: AgendaLine.ID.self)?.day) { _, day in
                guard let day, landing == nil else { return }
                if !AgendaCalendar.current.isDate(day, inSameDayAs: selectedDay) { selectedDay = day }
            }
    }

    /// Gets the next page of the past ready once the list rests near its top.
    private func revealPast() {
        guard settled, store.loaded, isIdle, landing == nil, held == nil, let floor, let top = position.viewID(type: AgendaLine.ID.self),
              AgendaPast.runsShort(top: top.day, floor: floor) else { return }
        if AgendaPast.next(floor, loadedFrom: store.range.start) != nil {
            held = top
        } else {
            Task { await store.extend(toward: floor) }
        }
    }

    /// Adds the page above the line on top, which stays where it stands.
    private func reveal(above line: AgendaLine.ID, at anchor: UnitPoint?) {
        guard held == line else { return }
        var still = Transaction()
        still.disablesAnimations = true
        withTransaction(still) {
            held = nil
            guard let anchor, isIdle, landing == nil, let floor, let next = AgendaPast.next(floor, loadedFrom: store.range.start) else { return }
            self.floor = next
            position.scrollTo(id: line, anchor: anchor)
        }
    }

    /// A nearby day scrolls there; a far one becomes the top of the list (a week above it), so the jump never
    /// sizes the weeks in between.
    private func jumpTo(_ day: Date) {
        if let floor, AgendaPast.isNear(day, top: position.viewID(type: AgendaLine.ID.self)?.day ?? floor, floor: floor) {
            return scroll(to: day, animated: true)
        }
        floor = floor(below: day)
        scroll(to: day, animated: false)
    }

    private func scroll(to day: Date, animated: Bool) {
        let target = AgendaLine.ID.title(AgendaCalendar.current.startOfDay(for: day))
        if animated {
            withAnimation(.snappy) { position.scrollTo(id: target, anchor: .topLeading) }
        } else {
            position.scrollTo(id: target, anchor: .topLeading)
        }
        landing?.cancel()
        landing = Task {
            try? await Task.sleep(for: .milliseconds(450))
            guard !Task.isCancelled else { return }
            landing = nil
            revealPast()
        }
    }
}

/// The list itself. Scrolling past a day changes the selected day, hence the strip and the title around it, not what
/// is listed: without the comparison every day on screen was laid out again each time.
private struct AgendaDays: View, Equatable {
    let days: [Date]
    let held: AgendaLine.ID?
    let bottomInset: CGFloat
    let showsAccessCard: Bool
    let position: Binding<ScrollPosition>
    let onDismissAccess: () -> Void
    let onIdle: (Bool) -> Void
    /// Where the held line stands, as the anchor that brings it back there. Nil when it cannot be held.
    let onHeld: (AgendaLine.ID, UnitPoint?) -> Void
    let onLastDay: (Date) -> Void
    let onSelect: (AgendaItem) -> Void

    @State private var store = CalendarStore.shared

    nonisolated static func == (lhs: AgendaDays, rhs: AgendaDays) -> Bool {
        lhs.days == rhs.days && lhs.held == rhs.held && lhs.bottomInset == rhs.bottomInset
            && lhs.showsAccessCard == rhs.showsAccessCard
    }

    var body: some View {
        let lines = AgendaLine.lines(of: days) { AgendaDay(day: $0).items.map(\.uid) }
        TimelineView(.periodic(from: .now, by: 60)) { context in
            ScrollView {
                // No spacing: the lines of a day touch, and each day keeps the gap under its last one.
                LazyVStack(alignment: .leading, spacing: 0) {
                    Group {
                        if showsAccessCard {
                            CalendarAccessCard()
                                .overlay(alignment: .topTrailing) {
                                    Button(action: onDismissAccess) {
                                        Image(systemName: "xmark").font(.caption.weight(.bold)).foregroundStyle(Color.text3).padding(Spacing.sm)
                                    }
                                    .accessibilityLabel("Hide")
                                }
                        }
                        if let error = store.error {
                            StaleBanner(message: error) { Task { await store.load() } }
                        }
                        if !store.loaded {
                            SkeletonRows(count: 5)
                        }
                    }
                    .padding(.horizontal, Spacing.gutter)
                    .padding(.bottom, Spacing.lg)
                    ForEach(lines) { line in
                        // The margins belong to each line: around the stack, aligning a day's leading edge shifts the list.
                        AgendaLineView(line: line, now: context.date, onSelect: onSelect)
                            .padding(.horizontal, Spacing.gutter)
                            .padding(.bottom, line.closesDay && line.id != lines.last?.id ? Spacing.lg : 0)
                            .background {
                                if line.id == held {
                                    Color.clear.onGeometryChange(for: UnitPoint?.self) { AgendaPast.anchor(of: $0) } action: { anchor in
                                        onHeld(line.id, anchor)
                                    }
                                }
                            }
                            .id(line.id)
                            .onAppear {
                                if line.id == lines.last?.id { onLastDay(line.day) }
                            }
                    }
                }
                .scrollTargetLayout()
                .padding(.top, Spacing.sm)
                .padding(.bottom, Spacing.xxl + bottomInset)
            }
            .scrollPosition(position, anchor: .topLeading)
            .onScrollPhaseChange { _, phase in onIdle(phase == .idle) }
            .scrollIndicators(.hidden)
            .refreshable {
                await store.load()
                await CalendarBridge.shared.sync()
            }
        }
    }
}

/// A line of the list. The card of a day is cut into its lines, which touch.
private struct AgendaLineView: View {
    let line: AgendaLine
    let now: Date
    let onSelect: (AgendaItem) -> Void

    var body: some View {
        switch line.content {
        case .title:
            AgendaDayTitle(day: line.day).padding(.bottom, Spacing.xs)
        case .nothing:
            AgendaNothingCard(isToday: AgendaCalendar.current.isDateInToday(line.day))
        case let .item(index, count):
            let top = index == 0, bottom = index == count - 1
            AgendaDayItem(day: AgendaDay(day: line.day), index: index, now: now, onSelect: onSelect)
                .padding(.top, top ? Spacing.xxs : 0)
                .padding(.bottom, bottom ? Spacing.xxs : 0)
                .background(Color.card, in: UnevenRoundedRectangle(
                    topLeadingRadius: top ? Radius.lg : 0, bottomLeadingRadius: bottom ? Radius.lg : 0,
                    bottomTrailingRadius: bottom ? Radius.lg : 0, topTrailingRadius: top ? Radius.lg : 0, style: .continuous))
        }
    }
}

/// What a day shows.
@MainActor
private struct AgendaDay {
    let isToday: Bool
    let items: [AgendaItem]

    init(day: Date) {
        isToday = AgendaCalendar.current.isDateInToday(day)
        items = isToday && CalendarDemo.emptyToday ? [] : CalendarStore.shared.items(on: day)
    }

    /// Where « Maintenant » goes: before that item, or after the last one. Only today has one.
    func nowIndex(_ now: Date) -> Int? {
        isToday ? items.firstIndex { !$0.allDay && $0.start > now } ?? items.count : nil
    }
}

/// One day of the agenda by itself: its title, then a card of its items with the « Maintenant » marker today.
struct AgendaDaySection: View {
    let day: Date
    let now: Date
    let onSelect: (AgendaItem) -> Void

    var body: some View {
        let shown = AgendaDay(day: day)
        VStack(alignment: .leading, spacing: Spacing.xs) {
            AgendaDayTitle(day: day)
            if shown.items.isEmpty {
                AgendaNothingCard(isToday: shown.isToday)
            } else {
                VStack(spacing: 0) {
                    ForEach(Array(shown.items.enumerated()), id: \.element.uid) { index, _ in
                        AgendaDayItem(day: shown, index: index, now: now, onSelect: onSelect)
                    }
                }
                .padding(.vertical, Spacing.xxs)
                .groupCard()
            }
        }
    }
}

private struct AgendaDayTitle: View {
    let day: Date

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: Spacing.xs) {
            Text(AgendaText.dayTitle(day))
                .font(.title3.bold())
                .foregroundStyle(AgendaCalendar.current.isDateInToday(day) ? Color.accentInk : Color.ink)
            if let subtitle = AgendaText.daySubtitle(day) {
                Text(subtitle).font(.subheadline).foregroundStyle(Color.text3)
            }
            Spacer()
        }
        .accessibilityAddTraits(.isHeader)
    }
}

private struct AgendaNothingCard: View {
    let isToday: Bool

    var body: some View {
        HStack(spacing: Spacing.sm) {
            if isToday { MascotView(state: .sleep, size: MascotMetrics.inline) }
            Text(isToday ? String(localized: "Nothing planned today.") : String(localized: "Nothing planned."))
                .font(.subheadline).foregroundStyle(Color.text3)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, CardMetrics.padding)
        .padding(.vertical, isToday ? CardMetrics.compactPadding : CardMetrics.padding)
        .groupCard()
    }
}

/// An item of a day, with what separates it from the next one.
private struct AgendaDayItem: View {
    let day: AgendaDay
    let index: Int
    let now: Date
    let onSelect: (AgendaItem) -> Void

    var body: some View {
        let nowIndex = day.nowIndex(now)
        // An item that just left the day may be asked for once more before its line goes.
        if day.items.indices.contains(index) {
            let item = day.items[index]
            VStack(spacing: 0) {
                if index == nowIndex, index > 0 { NowMarker(now: now) }
                Button { onSelect(item) } label: {
                    AgendaRow(item: item, now: now) { CalendarStore.shared.toggleReminder(item) }
                        .padding(.horizontal, CardMetrics.rowInset)
                        .padding(.vertical, Spacing.xs)
                }
                .buttonStyle(.plain)
                if index < day.items.count - 1 {
                    if index + 1 != nowIndex {
                        Divider().overlay(Color.line).padding(.leading, CardMetrics.rowInset + CalendarMetrics.timeLabelWidth + Spacing.sm)
                    }
                } else if nowIndex == day.items.count {
                    NowMarker(now: now)
                }
            }
        }
    }
}

/// « Maintenant » line between today's past and coming items.
struct NowMarker: View {
    let now: Date

    var body: some View {
        HStack(spacing: Spacing.xs) {
            Text(AgendaText.time(now))
                .font(.caption2.weight(.bold).monospacedDigit())
                .foregroundStyle(Color.onAccent)
                .padding(.horizontal, Spacing.xs - 2)
                .padding(.vertical, 2)
                .background(Color.accent, in: Capsule())
            Rectangle().fill(Color.accent).frame(height: CalendarMetrics.nowLineWidth)
        }
        .padding(.horizontal, CardMetrics.rowInset)
        .padding(.vertical, Spacing.xxs)
        .accessibilityLabel("Now, \(AgendaText.time(now))")
    }
}

enum CalendarDemo {
    private static let arguments = ProcessInfo.processInfo.arguments

    private static func argument(_ name: String) -> String? {
        guard arguments.contains("-demo"), let index = arguments.firstIndex(of: name), index + 1 < arguments.count else { return nil }
        return arguments[index + 1]
    }

    private static func flag(_ name: String) -> Bool {
        arguments.contains("-demo") && arguments.contains(name)
    }

    #if os(iOS)
    /// `-demoCalendarMode list|day|threeDays|week|month`.
    static var mode: CalendarMode? { argument("-demoCalendarMode").flatMap(CalendarMode.init(rawValue:)) }
    #endif
    /// `-demoEvent "Déjeuner d'équipe"` opens that event's detail.
    static var eventTitle: String? { argument("-demoEvent") }
    /// `-demoEventDraft "…"` pre-fills the quick add field.
    static var quickAddDraft: String? { argument("-demoEventDraft") }
    /// `-demoBookings` opens « Rendez-vous » (with `-demoBooking editor|new|share|proposal` for a sheet).
    static var opensBookings: Bool { flag("-demoBookings") || argument("-demoBooking") != nil }
    static var opensSettings: Bool { flag("-demoCalendarSettings") }
    static var monthExpanded: Bool { flag("-demoMonth") }
    /// `-demoEmptyToday` shows today with nothing planned, for the empty-day state.
    static var emptyToday: Bool { flag("-demoEmptyToday") }
}
