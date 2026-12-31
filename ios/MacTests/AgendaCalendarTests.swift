import Foundation
import Testing

@Suite(.serialized)
struct AgendaCalendarTests {
    @Test func weeksStartOnMonday() throws {
        // Thursday, December 31.
        let day = try #require(AgendaCalendar.current.date(from: DateComponents(year: 2026, month: 12, day: 31, hour: 15)))
        let week = AgendaCalendar.current.dateComponents([.year, .month, .day, .hour], from: AgendaCalendar.startOfWeek(day))
        #expect(week == DateComponents(year: 2026, month: 12, day: 28, hour: 0))
    }

    /// The calendar is kept between calls: a trip to another time zone must not leave the agenda on the old days.
    @Test func followsTheTimeZone() throws {
        let home = NSTimeZone.default
        defer { NSTimeZone.default = home }
        for name in ["Europe/Paris", "Asia/Tokyo", "Europe/Paris"] {
            let zone = try #require(TimeZone(identifier: name))
            NSTimeZone.default = zone
            #expect(AgendaCalendar.current.timeZone.secondsFromGMT() == zone.secondsFromGMT())
            #expect(AgendaCalendar.current.firstWeekday == 2)
        }
    }

    @Test func listsBusyDaysOfTheRangeAndTheDaysAskedFor() throws {
        let first = AgendaCalendar.current.startOfDay(for: Date(timeIntervalSince1970: 1_798_700_000))
        func day(_ offset: Int) -> Date { AgendaCalendar.add(offset, to: first) }
        let range = DateInterval(start: day(0), end: day(10))
        let listed = AgendaCalendar.listed([day(-1), day(1), day(4), day(12)], in: range, including: [day(4).addingTimeInterval(3_600), day(2), day(20)])
        #expect(listed == [day(1), day(2), day(4), day(20)])
    }

    @Test func cutsTheDaysIntoLines() {
        let friday = Date(timeIntervalSince1970: 1_798_758_000), saturday = friday.addingTimeInterval(86_400)
        let lines = AgendaLine.lines(of: [friday, saturday]) { $0 == friday ? ["dentist", "dinner"] : [] }
        #expect(lines.map(\.content) == [.title, .item(0, of: 2), .item(1, of: 2), .title, .nothing])
        #expect(lines.map(\.closesDay) == [false, false, true, false, true])
        #expect(lines[3].id == .title(saturday))
        #expect(Set(lines.map(\.id)).count == lines.count)
    }
}
