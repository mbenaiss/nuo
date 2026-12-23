import Foundation

/// The sign-in of a connector the user signs in to (Vigie), for this profile alone. Google has its own, with accounts.
struct ConnectorSignIn: Codable, Hashable, Sendable {
    /// `signed_out`, `signed_in` or `expired`; kept raw so a state added later on the gateway does not break decoding.
    var state: String
    /// False when nobody can sign in yet: no address, or no public address for the gateway.
    var available: Bool
    /// What the sign-in opens, when the service says: Vigie's project.
    var scope: String?
    var expiresAt: Date?

    var isExpired: Bool { state == "expired" }
}

struct ConnectorSignInStart: Codable, Sendable {
    var url: URL
    var expiresAt: Date?
}

/// What the service sent the browser back with, in `nuo://connector/connected?…`. The app decides nothing from it: the
/// gateway only accepts it from the device that started the sign-in.
struct ConnectorSignInBack: Codable, Equatable, Sendable {
    var state: String?
    var code: String?
    var iss: String?
    var error: String?

    init(url: URL) {
        let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
        func value(_ name: String) -> String? { items.first { $0.name == name }?.value }
        state = value("state")
        code = value("code")
        iss = value("iss")
        error = value("error")
    }
}
