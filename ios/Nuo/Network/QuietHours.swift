import Foundation

/// The profile's quiet hours (`GET`/`PUT /api/quiet-hours`): the gateway holds the pushes of background work in
/// that window and sends one digest when it ends.
struct QuietHours: Codable, Equatable, Sendable {
    var enabled: Bool
    /// "HH:mm" in `timezone`.
    var start: String
    var end: String
    var timezone: String
    /// Pushes waiting for the end of the quiet hours; absent from older gateways.
    var held: Int?

    static let standard = QuietHours(enabled: false, start: "22:00", end: "07:30", timezone: "Europe/Paris")

    /// The gateway refuses an empty window.
    var isValid: Bool { start != end && QuietTime.minutes(start) != nil && QuietTime.minutes(end) != nil }

    /// What the app sends: the time zone of this device, so "22:00" means the user's evening.
    func patch(timezone zone: TimeZone = .current) -> QuietHoursPatch {
        QuietHoursPatch(enabled: enabled, start: start, end: end, timezone: zone.identifier)
    }
}

struct QuietHoursPatch: Encodable, Equatable, Sendable {
    var enabled: Bool
    var start: String
    var end: String
    var timezone: String
}

enum QuietTime {
    static func minutes(_ hhmm: String) -> Int? {
        let parts = hhmm.split(separator: ":", omittingEmptySubsequences: false)
        guard parts.count == 2, parts[0].count == 2, parts[1].count == 2,
              let h = Int(parts[0]), let m = Int(parts[1]), (0..<24).contains(h), (0..<60).contains(m) else { return nil }
        return h * 60 + m
    }

    static func string(from date: Date, calendar: Calendar = .current) -> String {
        let c = calendar.dateComponents([.hour, .minute], from: date)
        return String(format: "%02d:%02d", c.hour ?? 0, c.minute ?? 0)
    }

    /// The moment of `hhmm` on the day of `day`, for a time picker; midnight when it does not parse.
    static func date(_ hhmm: String, on day: Date = Date(), calendar: Calendar = .current) -> Date {
        let m = minutes(hhmm) ?? 0
        return calendar.date(bySettingHour: m / 60, minute: m % 60, second: 0, of: day) ?? day
    }

    /// True when `hhmm` falls in the window, which may cross midnight.
    static func contains(_ hhmm: String, start: String, end: String) -> Bool {
        guard let at = minutes(hhmm), let from = minutes(start), let to = minutes(end), from != to else { return false }
        return from < to ? (at >= from && at < to) : (at >= from || at < to)
    }
}
