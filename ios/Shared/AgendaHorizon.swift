import Foundation

/// How far ahead the « next » widgets and complications look: tomorrow afternoon's meeting is not « next » the day before.
enum AgendaHorizon {
    static let seconds: TimeInterval = 12 * 3600

    /// Started already, or starts within the horizon.
    static func isSoon(start: Date, now: Date) -> Bool {
        start <= now.addingTimeInterval(seconds)
    }

    /// When an item starting at `start` comes into view.
    static func appears(start: Date) -> Date {
        start.addingTimeInterval(-seconds)
    }
}
