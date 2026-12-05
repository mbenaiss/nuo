import Foundation

/// `-demo`: quiet hours on for the night, with two task results waiting for the morning summary.
actor DemoQuietHours {
    static let shared = DemoQuietHours()

    private var hours = QuietHours(enabled: true, start: "22:30", end: "07:00", timezone: "Europe/Paris", held: 2)

    func current() -> QuietHours { hours }

    func update(_ patch: QuietHoursPatch) -> QuietHours {
        hours = QuietHours(enabled: patch.enabled, start: patch.start, end: patch.end, timezone: patch.timezone, held: patch.enabled ? hours.held : 0)
        return hours
    }
}

extension DemoBackend: NuoQuietHoursAPI {
    func quietHours() async throws -> QuietHours { await DemoQuietHours.shared.current() }
    func setQuietHours(_ patch: QuietHoursPatch) async throws -> QuietHours { await DemoQuietHours.shared.update(patch) }
}
