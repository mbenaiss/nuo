import XCTest

final class QuietHoursTests: XCTestCase {
    private var paris: Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "Europe/Paris")!
        return calendar
    }

    func testTheGatewayDefaultsAreTenAtNightToHalfPastSeven() {
        XCTAssertEqual(QuietHours.standard.start, "22:00")
        XCTAssertEqual(QuietHours.standard.end, "07:30")
        XCTAssertFalse(QuietHours.standard.enabled)
    }

    func testTimesAreParsedStrictly() {
        XCTAssertEqual(QuietTime.minutes("07:30"), 450)
        XCTAssertEqual(QuietTime.minutes("23:59"), 1439)
        XCTAssertNil(QuietTime.minutes("24:00"))
        XCTAssertNil(QuietTime.minutes("7:30"))
        XCTAssertNil(QuietTime.minutes("07h30"))
    }

    func testAPickerDateRoundTripsToTheWireFormat() {
        let day = Date(timeIntervalSince1970: 1_792_000_000)
        XCTAssertEqual(QuietTime.string(from: QuietTime.date("22:00", on: day, calendar: paris), calendar: paris), "22:00")
        XCTAssertEqual(QuietTime.string(from: QuietTime.date("07:30", on: day, calendar: paris), calendar: paris), "07:30")
    }

    func testAWindowAcrossMidnightCoversTheEveningAndTheMorning() {
        XCTAssertTrue(QuietTime.contains("23:40", start: "22:00", end: "07:30"))
        XCTAssertTrue(QuietTime.contains("03:00", start: "22:00", end: "07:30"))
        XCTAssertFalse(QuietTime.contains("07:30", start: "22:00", end: "07:30"))
        XCTAssertFalse(QuietTime.contains("12:00", start: "22:00", end: "07:30"))
    }

    func testAnEmptyWindowIsRefusedBeforeTheGatewayDoes() {
        var hours = QuietHours.standard
        hours.end = "22:00"
        XCTAssertFalse(hours.isValid)
        hours.end = "08:00"
        XCTAssertTrue(hours.isValid)
    }

    func testTheSettingGoesToTheGatewayWithTheDeviceTimeZone() throws {
        var hours = QuietHours.standard
        hours.enabled = true
        let patch = hours.patch(timezone: TimeZone(identifier: "Europe/Lisbon")!)
        let json = try JSONSerialization.jsonObject(with: JSONEncoder().encode(patch)) as? [String: Any]
        XCTAssertEqual(json?["timezone"] as? String, "Europe/Lisbon")
        XCTAssertEqual(json?["enabled"] as? Bool, true)
        XCTAssertNil(json?["held"])
    }

    func testAnOlderGatewayWithoutAHeldCountStillDecodes() throws {
        let data = Data(#"{"enabled":true,"start":"22:00","end":"07:30","timezone":"Europe/Paris"}"#.utf8)
        XCTAssertNil(try JSONDecoder().decode(QuietHours.self, from: data).held)
    }
}
