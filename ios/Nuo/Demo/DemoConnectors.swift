import Foundation

/// The demo's connectors, in memory: Google is set up, dictation and parcels have their key, the trips have none,
/// and Vigie waits for a sign-in. Saving a key only marks it set, signing in opens no page; nothing leaves the device.
actor DemoConnectors {
    static let shared = DemoConnectors()

    private var state: ConnectorsState

    private init() {
        func key(_ key: String, _ label: String, set: Bool, optional: Bool = false, help: String? = nil) -> ConnectorField {
            ConnectorField(key: key, label: label, help: help, placeholder: nil, secret: true, optional: optional, set: set)
        }
        state = ConnectorsState(editable: true, connectors: [
            Connector(
                id: "google", symbol: "envelope.badge", title: String(localized: "Google (Gmail, Calendar, Drive)"),
                summary: String(localized: "Your bots read and search your mails, files and calendars, and prepare drafts."),
                keyUrl: "https://console.cloud.google.com/apis/credentials", connected: true,
                fields: [
                    ConnectorField(key: "GOOGLE_OAUTH_CLIENT_ID", label: String(localized: "Client ID"), placeholder: "1234-abc.apps.googleusercontent.com", secret: false, optional: false, set: true),
                    key("GOOGLE_OAUTH_CLIENT_SECRET", String(localized: "Client secret"), set: true),
                ],
                redirectUri: "https://rdv.example.com/oauth/google/callback"),
            Connector(
                id: "transcription", symbol: "waveform", title: String(localized: "Dictation and meetings (ElevenLabs)"),
                summary: String(localized: "Speech to text on the gateway, for long dictations and meetings."),
                keyUrl: "https://elevenlabs.io/app/settings/api-keys", connected: true,
                fields: [key("NUO_ELEVENLABS_API_KEY", String(localized: "ElevenLabs API key"), set: true)]),
            Connector(
                id: "flights", symbol: "airplane", title: String(localized: "Flight status (AeroDataBox)"),
                summary: String(localized: "Delays, gate and terminal of the flights found in your mails."),
                keyUrl: "https://rapidapi.com/aedbx-aedbx/api/aerodatabox", connected: false,
                fields: [key("NUO_AERODATABOX_KEY", String(localized: "AeroDataBox key"), set: false)]),
            Connector(
                id: "trains", symbol: "tram.fill", title: String(localized: "Train status (SNCF)"),
                summary: String(localized: "Delays and cancellations of the SNCF trains found in your mails. The key is free."),
                keyUrl: "https://numerique.sncf.com/startup/api/token-developpeur/", connected: false,
                fields: [key("NUO_SNCF_API_KEY", String(localized: "SNCF API key"), set: false)]),
            Connector(
                id: "parcels", symbol: "shippingbox", title: String(localized: "Parcels of every carrier"),
                summary: String(localized: "La Poste and Colissimo parcels are followed without a key. Ship24 or 17TRACK add the other carriers."),
                keyUrl: "https://dashboard.ship24.com/integrations/api-keys", connected: true,
                fields: [key("NUO_SHIP24_API_KEY", String(localized: "Ship24 key"), set: true, optional: true), key("NUO_SEVENTEENTRACK_API_KEY", String(localized: "17TRACK key"), set: false, optional: true)]),
            Connector(
                id: "vigie", symbol: "chart.bar.xaxis", title: String(localized: "Vigie (analytics)"),
                summary: String(localized: "Ask your bots for the figures of your sites and apps: visits, funnels, retention, users, dashboards. Read only."),
                keyUrl: "", connected: false,
                fields: [ConnectorField(key: "NUO_VIGIE_URL", label: String(localized: "Address of your Vigie"), placeholder: "https://vigie.example.com", secret: false, optional: false, set: true)],
                redirectUri: "https://rdv.example.com/oauth/mcp/callback", signIn: ConnectorSignIn(state: "signed_out", available: true)),
        ])
    }

    func list() async -> ConnectorsState {
        try? await Task.sleep(for: .milliseconds(120))
        return state
    }

    func save(id: String, values: [String: String]) throws -> Connector {
        guard let index = state.connectors.firstIndex(where: { $0.id == id }) else { throw NuoError.notFound }
        for (key, value) in values {
            guard let field = state.connectors[index].fields.firstIndex(where: { $0.key == key }) else { continue }
            state.connectors[index].fields[field].set = !value.trimmingCharacters(in: .whitespaces).isEmpty
        }
        let fields = state.connectors[index].fields
        guard state.connectors[index].signIn == nil else { return signOut(at: index) }
        let required = fields.filter { !$0.optional }
        state.connectors[index].connected = required.isEmpty ? fields.contains(where: \.set) : required.allSatisfy(\.set)
        return state.connectors[index]
    }

    func clear(id: String) throws -> Connector {
        guard let index = state.connectors.firstIndex(where: { $0.id == id }) else { throw NuoError.notFound }
        for field in state.connectors[index].fields.indices { state.connectors[index].fields[field].set = false }
        return signOut(at: index)
    }

    func startSignIn(id: String) throws -> ConnectorSignInStart {
        guard state.connector(id)?.signIn != nil else { throw NuoError.notFound }
        return ConnectorSignInStart(url: URL(string: "nuo://connector/connected?state=demo&code=demo")!)
    }

    func completeSignIn(id: String) throws -> Connector {
        guard let index = state.connectors.firstIndex(where: { $0.id == id }) else { throw NuoError.notFound }
        state.connectors[index].signIn = ConnectorSignIn(state: "signed_in", available: true, scope: "1024", expiresAt: Date().addingTimeInterval(86400 * 30))
        state.connectors[index].connected = true
        return state.connectors[index]
    }

    func signOut(id: String) throws -> Connector {
        guard let index = state.connectors.firstIndex(where: { $0.id == id }) else { throw NuoError.notFound }
        return signOut(at: index)
    }

    private func signOut(at index: Int) -> Connector {
        if state.connectors[index].signIn != nil {
            state.connectors[index].signIn = ConnectorSignIn(state: "signed_out", available: state.connectors[index].isSetUp)
        }
        state.connectors[index].connected = false
        return state.connectors[index]
    }
}

extension DemoBackend: NuoConnectorsAPI {
    func connectors() async throws -> ConnectorsState { await DemoConnectors.shared.list() }
    func saveConnector(id: String, values: [String: String]) async throws -> Connector { try await DemoConnectors.shared.save(id: id, values: values) }
    func clearConnector(id: String) async throws -> Connector { try await DemoConnectors.shared.clear(id: id) }
    func startConnectorSignIn(id: String) async throws -> ConnectorSignInStart { try await DemoConnectors.shared.startSignIn(id: id) }
    func completeConnectorSignIn(id: String, back: ConnectorSignInBack) async throws -> Connector { try await DemoConnectors.shared.completeSignIn(id: id) }
    func signOutConnector(id: String) async throws -> Connector { try await DemoConnectors.shared.signOut(id: id) }
}
