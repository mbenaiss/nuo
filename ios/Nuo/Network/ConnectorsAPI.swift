import Foundation

/// One key of a connector; the gateway only says whether it is set, never its value.
struct ConnectorField: Codable, Identifiable, Hashable, Sendable {
    var key: String
    var label: String
    var help: String?
    var placeholder: String?
    var secret: Bool
    var optional: Bool
    var set: Bool

    var id: String { key }
}

/// An outside service the bots use, from `GET /api/connectors`: Google's client, then services that need a key.
/// Titles and help come from the gateway, in the app's language.
struct Connector: Codable, Identifiable, Hashable, Sendable {
    var id: String
    var symbol: String
    var title: String
    var summary: String
    var keyUrl: String
    var connected: Bool
    var fields: [ConnectorField]
    /// Google only: the address to list on the OAuth client.
    var redirectUri: String?

    var keyLink: URL? { URL(string: keyUrl) }
    var isGoogle: Bool { id == "google" }
}

struct ConnectorsState: Codable, Sendable {
    /// False when the gateway has no env file it can write: the keys are then set on the machine.
    var editable: Bool
    var connectors: [Connector]

    func connector(_ id: String) -> Connector? { connectors.first { $0.id == id } }
}

/// The gateway's outside services; separate from `NuoAPI` so the demo backend opts in here. A change is signed, before
/// it leaves the device, by the Face ID–bound action key over that exact request.
protocol NuoConnectorsAPI: Sendable {
    func connectors() async throws -> ConnectorsState
    /// Sets the fields given; an empty optional field is removed, a field left out keeps its value.
    func saveConnector(id: String, values: [String: String]) async throws -> Connector
    /// Removes every key of the connector.
    func clearConnector(id: String) async throws -> Connector
}

extension NuoClient: NuoConnectorsAPI {
    func connectors() async throws -> ConnectorsState { try await request("GET", "/api/connectors") }

    func saveConnector(id: String, values: [String: String]) async throws -> Connector {
        struct Body: Encodable { let values: [String: String] }
        return try await signed("PUT", "/api/connectors/\(id)", body: Body(values: values), reason: String(localized: "Connect this service"))
    }

    func clearConnector(id: String) async throws -> Connector {
        try await signed("DELETE", "/api/connectors/\(id)", body: Optional<String>.none, reason: String(localized: "Remove this service"))
    }
}

/// What the gateway and the apps call a connector, besides the three Google services of a `::connect` card.
enum ConnectTarget: Equatable, Sendable {
    case google(GoogleService, account: String?)
    case connector(String)

    init(service: String, account: String?) {
        if let google = GoogleService(rawValue: service.lowercased()) {
            self = .google(google, account: account)
        } else {
            self = .connector(service.lowercased())
        }
    }
}

/// Shown once after pairing, per gateway and profile: the services to connect before the first question.
enum ConnectorsOnboarding {
    private static func key(gateway: String, profile: String?) -> String {
        AppIdentity.local(.connectorsOffered) + ".\(gateway).\(profile ?? "-")"
    }

    static func shouldOffer(gateway: String, profile: String?) -> Bool {
        !UserDefaults.standard.bool(forKey: key(gateway: gateway, profile: profile))
    }

    static func markOffered(gateway: String, profile: String?) {
        UserDefaults.standard.set(true, forKey: key(gateway: gateway, profile: profile))
    }
}
