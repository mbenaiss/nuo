import Foundation

protocol NuoQuietHoursAPI: Sendable {
    func quietHours() async throws -> QuietHours
    func setQuietHours(_ patch: QuietHoursPatch) async throws -> QuietHours
}

extension NuoClient: NuoQuietHoursAPI {
    func quietHours() async throws -> QuietHours { try await request("GET", "/api/quiet-hours") }

    func setQuietHours(_ patch: QuietHoursPatch) async throws -> QuietHours {
        try await request("PUT", "/api/quiet-hours", body: patch)
    }
}
