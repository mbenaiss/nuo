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

/// Nested to run in turn with the test that changes the time zone.
extension AgendaCalendarTests {
    struct Past {
        private let today = AgendaCalendar.current.startOfDay(for: Date(timeIntervalSince1970: 1_798_758_000))

        private func day(_ offset: Int) -> Date { AgendaCalendar.add(offset, to: today) }

        @Test func opensAWeekBackButNeverBeforeWhatIsLoaded() {
            #expect(AgendaPast.floor(below: day(0).addingTimeInterval(50_400), loadedFrom: day(-30)) == day(-7))
            #expect(AgendaPast.floor(below: day(-27), loadedFrom: day(-30)) == day(-30))
            // A jump past what is loaded: the days that come with it go below its own.
            #expect(AgendaPast.floor(below: day(-60), loadedFrom: day(-30)) == day(-60))
        }

        @Test func growsUntilAllThatIsLoadedIsShown() {
            #expect(AgendaPast.next(day(-7), loadedFrom: day(-30)) == day(-28))
            #expect(AgendaPast.next(day(-28), loadedFrom: day(-30)) == day(-30))
            #expect(AgendaPast.next(day(-30), loadedFrom: day(-30)) == nil)
            #expect(AgendaPast.next(day(-60), loadedFrom: day(-30)) == nil)
            #expect(AgendaPast.next(day(-30), loadedFrom: day(-120)) == day(-51))
        }

        @Test func runsShortWithinTwoWeeksOfTheTop() {
            #expect(AgendaPast.runsShort(top: day(-15), floor: day(-28)))
            #expect(!AgendaPast.runsShort(top: day(-14), floor: day(-28)))
        }

        @Test func scrollsToADayShownOrComingSoon() {
            #expect(AgendaPast.isNear(day(1), top: day(0), floor: day(-28)))
            #expect(AgendaPast.isNear(day(-28), top: day(90), floor: day(-28)))
            #expect(!AgendaPast.isNear(day(-29), top: day(0), floor: day(-28)))
            #expect(!AgendaPast.isNear(day(28), top: day(0), floor: day(-28)))
        }

        /// Scrolling to an anchor lines up the same fraction of the line and of the view.
        @Test func anchorBringsALineBackWhereItStood() throws {
            for top in [-31.0, 0, 8] as [CGFloat] {
                let anchor = try #require(AgendaPast.anchor(top: top, height: 64, viewHeight: 700))
                #expect(abs(700 * anchor.y - 64 * anchor.y - top) < 0.001)
            }
            #expect(AgendaPast.anchor(top: -20, height: 700, viewHeight: 700) == nil)
            #expect(AgendaPast.anchor(top: 3_700, height: 32, viewHeight: 680) == nil)
            #expect(AgendaPast.anchor(top: -32, height: 32, viewHeight: 680) == nil)
        }
    }
}
