import Foundation
import SwiftUI
import Synchronization

/// Week starts on Monday whatever the region.
enum AgendaCalendar {
    /// Setting a calendar's first day or locale makes a new one, and a page of the agenda asks for it hundreds of
    /// times: it is made again only once the device's own calendar, time zone or language changed.
    static var current: Calendar {
        let device = Calendar.current, locale = Locale.current
        return made.withLock { made in
            if let made, made.device == device, made.locale == locale { return made.calendar }
            var calendar = device
            calendar.firstWeekday = 2
            calendar.locale = locale
            made = Made(device: device, locale: locale, calendar: calendar)
            return calendar
        }
    }

    private struct Made {
        let device: Calendar
        let locale: Locale
        let calendar: Calendar
    }

    private static let made = Mutex<Made?>(nil)

    static func startOfWeek(_ date: Date) -> Date {
        let calendar = current
        return calendar.dateInterval(of: .weekOfYear, for: date)?.start ?? calendar.startOfDay(for: date)
    }

    static func startOfMonth(_ date: Date) -> Date {
        current.dateInterval(of: .month, for: date)?.start ?? current.startOfDay(for: date)
    }

    static func days(from start: Date, count: Int) -> [Date] {
        let calendar = current
        let first = calendar.startOfDay(for: start)
        return (0..<count).compactMap { calendar.date(byAdding: .day, value: $0, to: first) }
    }

    static func add(_ days: Int, to date: Date) -> Date {
        current.date(byAdding: .day, value: days, to: date) ?? date
    }

    /// Six rows of seven days covering the month of `date`, Monday first.
    static func monthGrid(_ date: Date) -> [Date] {
        days(from: startOfWeek(startOfMonth(date)), count: 42)
    }

    /// The span `monthGrid` shows, leading and trailing days included.
    static func monthGridInterval(_ date: Date) -> DateInterval {
        let first = startOfWeek(startOfMonth(date))
        return DateInterval(start: first, end: add(42, to: first))
    }

    /// Minutes since midnight, for placing an event in a time grid.
    static func minutes(_ date: Date) -> Double {
        let parts = current.dateComponents([.hour, .minute], from: date)
        return Double((parts.hour ?? 0) * 60 + (parts.minute ?? 0))
    }

    /// `busy` cut to the loaded range, with the days of `extra` added, whatever they hold.
    static func listed(_ busy: [Date], in range: DateInterval, including extra: [Date]) -> [Date] {
        var days = busy.filter { range.contains($0) }
        for day in extra.map({ current.startOfDay(for: $0) }) {
            let index = days.firstIndex { $0 >= day } ?? days.count
            if index == days.count || days[index] != day { days.insert(day, at: index) }
        }
        return days
    }
}

/// A line of the agenda list: the title of a day, one of its items, or the card of a day with none. The list makes a
/// line when it comes on screen: with whole days, a busy one took longer to lay out than a frame lasts.
struct AgendaLine: Identifiable, Hashable, Sendable {
    struct ID: Hashable, Sendable {
        let day: Date
        /// Nil for the title.
        let part: String?

        static func title(_ day: Date) -> ID { ID(day: day, part: nil) }
    }

    enum Content: Hashable, Sendable {
        case title
        case nothing
        /// The place of the item among those of its day.
        case item(Int, of: Int)
    }

    let id: ID
    let content: Content

    var day: Date { id.day }
    /// The line that closes its day, with the gap to the next one under it.
    var closesDay: Bool {
        switch content {
        case .title: false
        case .nothing: true
        case let .item(index, count): index == count - 1
        }
    }

    static func lines(of days: [Date], uids: (Date) -> [String]) -> [AgendaLine] {
        days.flatMap { day -> [AgendaLine] in
            let title = AgendaLine(id: .title(day), content: .title)
            let items = uids(day)
            guard !items.isEmpty else { return [title, AgendaLine(id: ID(day: day, part: ""), content: .nothing)] }
            return [title] + items.enumerated().map { index, uid in AgendaLine(id: ID(day: day, part: uid), content: .item(index, of: items.count)) }
        }
    }
}

/// How far back the agenda list goes. Its past grows by pages, always before the reader gets to its top.
enum AgendaPast {
    /// Shown above the day the list opens on.
    static let days = 7
    static let page = 21
    /// Less than this above the line on top, and the next page is due.
    static let reserve = 14

    /// First day to show for a list that opens on `day`. Never before what is loaded: the days a later load brings
    /// there would come in above the reader.
    static func floor(below day: Date, loadedFrom: Date) -> Date {
        let day = AgendaCalendar.current.startOfDay(for: day)
        return max(AgendaCalendar.add(-days, to: day), min(loadedFrom, day))
    }

    static func runsShort(top: Date, floor: Date) -> Bool {
        top < AgendaCalendar.add(reserve, to: floor)
    }

    /// First day to show with one more page. Nil when all that is loaded is shown already.
    static func next(_ floor: Date, loadedFrom: Date) -> Date? {
        let next = max(AgendaCalendar.add(-page, to: floor), loadedFrom)
        return next < floor ? next : nil
    }

    /// Whether the list can scroll from the line on top to `day`: it is shown, and few lines are left to size on the way.
    static func isNear(_ day: Date, top: Date, floor: Date) -> Bool {
        day >= floor && day < AgendaCalendar.add(days + page, to: top)
    }

    /// The anchor that scrolls a line of `height` back to `top`, from the top of a view of `viewHeight`: negative
    /// when the line starts above it. Nil when no anchor can, the line being as tall as the view, and when the line is out
    /// of sight: a list still on its way to a line gives it as the one on top already.
    static func anchor(top: CGFloat, height: CGFloat, viewHeight: CGFloat) -> UnitPoint? {
        let room = viewHeight - height
        return room > 0 && top > -height && top < viewHeight ? UnitPoint(x: 0, y: top / room) : nil
    }

    static func anchor(of line: GeometryProxy) -> UnitPoint? {
        guard let view = line.bounds(of: .scrollView) else { return nil }
        return anchor(top: -view.minY, height: line.size.height, viewHeight: view.height)
    }
}
