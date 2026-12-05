import XCTest

final class AgendaHorizonTests: XCTestCase {
    private let calendar = Calendar(identifier: .gregorian)

    private func date(_ day: Int, _ hour: Int, _ minute: Int = 0) -> Date {
        calendar.date(from: DateComponents(timeZone: TimeZone(identifier: "Europe/Paris"), year: 2026, month: 12, day: day, hour: hour, minute: minute))!
    }

    func testTomorrowAfternoonsDentistIsNotNextTheEveningBefore() {
        let dentist = date(6, 16)
        XCTAssertFalse(AgendaHorizon.isSoon(start: dentist, now: date(5, 20)))
        XCTAssertFalse(AgendaHorizon.isSoon(start: dentist, now: date(6, 3, 59)))
    }

    func testTheDentistBecomesNextTwelveHoursBefore() {
        let dentist = date(6, 16)
        XCTAssertTrue(AgendaHorizon.isSoon(start: dentist, now: date(6, 4)))
        XCTAssertTrue(AgendaHorizon.isSoon(start: dentist, now: date(6, 15, 45)))
    }

    func testAMeetingAlreadyUnderwayStaysSoon() {
        XCTAssertTrue(AgendaHorizon.isSoon(start: date(5, 9, 30), now: date(5, 10)))
    }

    func testTheWidgetRedrawsWhenTheDentistComesIntoView() {
        XCTAssertEqual(AgendaHorizon.appears(start: date(6, 16)), date(6, 4))
    }
}
