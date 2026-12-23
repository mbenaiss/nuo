import SwiftUI

/// `::connect`: the bot needs a service the user has not connected. One button connects it right here (Google's sign-in,
/// the key of a gateway connector, or its own sign-in), then the conversation goes on by itself.
struct ConnectCard: View {
    let payload: ConnectPayload

    @Environment(SessionStore.self) private var session: SessionStore?
    @Environment(\.sendCardPrompt) private var sendPrompt
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @State private var connector: Connector?
    @State private var connected: String?
    @State private var working = false
    @State private var error: String?
    @State private var editing: Connector?
    @State private var editable = true
    /// After the Google client is set up from this card, sign-in follows at once.
    @State private var signInAfterSetup = false

    private var target: ConnectTarget { ConnectTarget(service: payload.service, account: payload.account) }
    private var googleAPI: (any NuoGoogleAPI)? { session?.api as? any NuoGoogleAPI }
    private var connectorsAPI: (any NuoConnectorsAPI)? { session?.api as? any NuoConnectorsAPI }

    private var title: String {
        switch target {
        case let .google(service, _):
            switch service {
            case .gmail: "Gmail"
            case .calendar: String(localized: "Google Calendar")
            case .drive: "Google Drive"
            }
        case let .connector(id): connector?.title ?? id.capitalized
        }
    }

    private var symbol: String {
        switch target {
        case let .google(service, _): service.symbol
        case .connector: connector?.symbol ?? "link"
        }
    }

    private var subtitle: String {
        if let connected { return connected }
        switch target {
        case let .google(_, account?): return String(localized: "Sign in to \(account) again to go on.")
        case .google: return String(localized: "Not connected yet: connect it to go on.")
        case .connector: return connector?.summary ?? String(localized: "Not connected yet: connect it to go on.")
        }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            CardHeader(symbol: symbol, tint: connected == nil ? Color.accent : Color.good, title: title, subtitle: subtitle) {
                if connected != nil {
                    Image(systemName: "checkmark.circle.fill").font(.title3).foregroundStyle(Color.good)
                }
            }
            if let error {
                Text(error).font(.caption).foregroundStyle(Color.bad).fixedSize(horizontal: false, vertical: true)
            }
            if connected == nil {
                Button {
                    Haptics.tap()
                    Task { await connect() }
                } label: {
                    HStack(spacing: Spacing.xs) {
                        if working { ProgressView().controlSize(.small) }
                        ChipButtonLabel(title: buttonTitle, symbol: "link", prominent: true)
                    }
                }
                .buttonStyle(.plain)
                .disabled(working || session == nil)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .card()
        .task { await refresh() }
        .sheet(item: $editing) { connector in
            ConnectorKeysSheet(connector: connector, api: connectorsAPI, editable: editable) { saved in
                editing = nil
                self.connector = saved
                guard saved.connected else { return }
                if saved.isGoogle, signInAfterSetup {
                    signInAfterSetup = false
                    Task { await connect() }
                } else if !saved.isGoogle {
                    done(String(localized: "\(saved.title) is connected."))
                }
            }
        }
    }

    private var buttonTitle: String {
        if case .google(_, _?) = target { return String(localized: "Reconnect") }
        if connector?.signIn?.isExpired == true { return String(localized: "Reconnect") }
        return String(localized: "Connect \(title)")
    }

    /// An earlier answer's card: already connected since, it says so instead of asking again.
    private func refresh() async {
        switch target {
        case let .google(service, account):
            guard let state = try? await googleAPI?.googleAccounts() else { return }
            let ready = state.accounts.first { item in
                item.grantedServices.contains(service) && !item.needsReconnect && (account == nil || item.email == account?.lowercased())
            }
            if let ready { connected = String(localized: "Connected with \(ready.email).") }
        case let .connector(id):
            guard let state = try? await connectorsAPI?.connectors() else { return }
            connector = state.connector(id)
            if connector?.connected == true { connected = String(localized: "Connected.") }
        }
    }

    private func connect() async {
        error = nil
        working = true
        defer { working = false }
        do {
            switch target {
            case let .google(service, account):
                guard let googleAPI else { return }
                let state = try await googleAPI.googleAccounts()
                guard state.configured else {
                    // The gateway has no Google client yet: set it up here, then sign in.
                    guard let google = try await connectorsAPI?.connectors().connector("google") else { return }
                    signInAfterSetup = true
                    editing = google
                    return
                }
                let current = account.flatMap { email in state.accounts.first { $0.email == email.lowercased() } }?.grantedServices ?? []
                let services = GoogleService.allCases.filter { $0 == service || current.contains($0) }
                guard let result = try await GoogleSignIn.run(api: googleAPI, services: services, email: account, session: webAuthenticationSession) else { return }
                guard result.error == nil, result.services.contains(service) else {
                    Haptics.error()
                    error = result.error == nil ? String(localized: "\(title) was not allowed on the Google screen: try again and tick it.") : result.message
                    return
                }
                done(result.message)
            case let .connector(id):
                guard let connectorsAPI else { return }
                // Asked again: its address may have been set since, from this card or elsewhere.
                let state = try await connectorsAPI.connectors()
                connector = state.connector(id)
                editable = state.editable
                guard let connector else {
                    error = String(localized: "This gateway does not know this service: update it.")
                    return
                }
                guard connector.signIn != nil, connector.isSetUp else {
                    editing = connector
                    return
                }
                guard let signedIn = try await ConnectorSignInFlow.run(api: connectorsAPI, id: id, session: webAuthenticationSession) else { return }
                self.connector = signedIn
                done(String(localized: "\(signedIn.title) is connected."))
            }
        } catch {
            Haptics.error()
            self.error = error.localizedDescription
        }
    }

    /// Connected: the card says so and the bot takes the request up again.
    private func done(_ message: String) {
        Haptics.success()
        connected = message
        sendPrompt?.send(String(localized: "\(title) is connected now. Go on with what I asked."))
    }
}
