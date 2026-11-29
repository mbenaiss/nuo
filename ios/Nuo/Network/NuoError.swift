import Foundation

enum NuoError: LocalizedError, Equatable {
    case invalidURL
    case offline
    case unauthorized
    /// The gateway no longer knows this device (revoked, or paired before device keys).
    case reauthRequired
    /// Face ID / Touch ID was cancelled for a sensitive action.
    case stepUpCancelled
    case notFound
    case server(status: Int, message: String)
    case decoding(String)
    case transport(String)

    var errorDescription: String? {
        switch self {
        case .invalidURL: String(localized: "The gateway address is invalid.")
        case .offline: String(localized: "Gateway unreachable. Check your connection or the address.")
        case .unauthorized: String(localized: "Access denied. The iPhone needs to be paired again.")
        case .reauthRequired: String(localized: "This device needs to be paired again (pairing code + 2FA code).")
        case .stepUpCancelled: String(localized: "Action canceled: the Face ID / passcode confirmation didn't go through.")
        case .notFound: String(localized: "Item not found.")
        case let .server(status, message): message.isEmpty ? String(localized: "Gateway error (\(status)).") : message
        case let .decoding(detail): String(localized: "Unexpected response from the gateway (\(detail)).")
        case let .transport(detail): detail
        }
    }

    /// The gateway answered and refused: retrying the same request gives the same answer, so its message is what to
    /// show, not "unreachable".
    var gatewayAnswered: Bool {
        switch self {
        case .unauthorized, .reauthRequired, .notFound, .server, .decoding: true
        case .invalidURL, .offline, .stepUpCancelled, .transport: false
        }
    }
}
