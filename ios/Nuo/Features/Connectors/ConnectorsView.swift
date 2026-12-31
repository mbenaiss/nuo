import AuthenticationServices
import SwiftUI

/// Réglages › Connecteurs, and the step after pairing: every outside service the bots use, connected from here.
/// Google accounts sign in with one tap and are managed on their rows; this device's calendars have their own page; the
/// other services take a key pasted once, or an address then a sign-in. Nothing is set on the gateway machine itself,
/// beyond installing it.
struct ConnectorsView: View {
    /// Shown right after pairing: a welcome header, and a Done button that closes the sheet.
    var onboarding = false
    var onDone: (() -> Void)?

    @Environment(SessionStore.self) private var session
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @State private var state: ConnectorsState?
    @State private var google: GoogleAccountsState?
    @State private var error: String?
    @State private var notice: String?
    @State private var editing: Connector?
    @State private var connectingGoogle = false
    @State private var reconnecting: GoogleConnectRequest?
    @State private var disconnecting: GoogleAccount?

    private var api: (any NuoConnectorsAPI)? { session.api as? any NuoConnectorsAPI }
    private var googleAPI: (any NuoGoogleAPI)? { session.api as? any NuoGoogleAPI }

    private var googleConnector: Connector? { state?.connector("google") }
    private var services: [Connector] { state?.connectors.filter { !$0.isGoogle } ?? [] }

    var body: some View {
        GroupedList {
            if onboarding {
                Section {
                    VStack(alignment: .leading, spacing: 8) {
                        Text("Connect your services").font(.title2.bold()).foregroundStyle(Color.ink)
                        Text("Your bots read your mails, follow your trips and parcels and transcribe your meetings once these are connected. Skip any of them: Settings › Connectors brings you back here, and a bot asks when it needs one.")
                            .font(.subheadline).foregroundStyle(Color.text2)
                    }
                    .padding(.vertical, 4)
                }
                .cardRows()
            } else {
                Section {} footer: {
                    Text("The accounts and services outside Nuo that your bots use. What they may use on this device itself, like its location, is in Bot Access.")
                }
            }
            if let error {
                Section { Label(error, systemImage: "exclamationmark.triangle.fill").foregroundStyle(Color.bad) }.cardRows()
            }
            if let notice {
                Section { Label(notice, systemImage: "checkmark.circle.fill").foregroundStyle(Color.ink) }.cardRows()
            }
            googleSection
            if !onboarding {
                Section {
                    NavigationLink { CalendarSettingsView() } label: { CalendarsRow() }
                    NavigationLink { BotAccessSettingsView() } label: {
                        ServiceRow(symbol: "hand.raised", title: String(localized: "Bot Access"), summary: String(localized: "What your bots may use here: calendars, location, weather, maps…"))
                    }
                } header: {
                    Text("This device")
                }
                .cardRows()
            }
            if !services.isEmpty {
                Section {
                    ForEach(services) { connector in
                        Button { editing = connector } label: { ConnectorRow(connector: connector) }
                            .buttonStyle(.plain)
                            // Signing in is each profile's own, even where the keys are not theirs to change.
                            .disabled(state?.editable == false && connector.signIn == nil)
                    }
                } header: {
                    Text("Services")
                } footer: {
                    if state?.editable == false {
                        Text("The gateway cannot write its configuration file (~/nuo/config/env): set these keys on the gateway machine.")
                    } else {
                        Text("Each key stays on your gateway, never on this device. Saving one asks for Face ID.")
                    }
                }
                .cardRows()
            }
            #if os(iOS)
            if !onboarding {
                Section {
                    SettingsButton("Browser", icon: "safari") { WorkspaceRouter.shared.showsBrowser = true }
                } header: {
                    Text("Websites")
                } footer: {
                    Text("The gateway's browser: sign in to the sites (LinkedIn…) your agents use. You type your passwords yourself.")
                }
                .cardRows()
            }
            #endif
        }
        .overlay { if state == nil && error == nil { ProgressView() } }
        #if os(iOS)
        .scrollContentBackground(.hidden)
        .background(Color.canvas)
        .navigationBarTitleDisplayMode(.inline)
        #endif
        .navigationTitle("Connectors")
        .toolbar {
            if let onDone {
                ToolbarItem(placement: .confirmationAction) { Button(onboarding ? String(localized: "Done") : String(localized: "Close"), action: onDone) }
            }
        }
        .task { await load() }
        .refreshable { await load() }
        // An address saved without signing in shows too.
        .sheet(item: $editing, onDismiss: { Task { await load() } }) { connector in
            ConnectorKeysSheet(connector: connector, api: api, editable: state?.editable != false) { saved in
                editing = nil
                replace(saved)
                notice = saved.connected ? String(localized: "\(saved.title) is connected.") : nil
                if saved.isGoogle { Task { await load() } }
            }
        }
        .sheet(item: $reconnecting) { request in
            GoogleServicesSheet(request: request) { services in
                reconnecting = nil
                Task { await connectGoogle(services: services, email: request.account?.email) }
            }
        }
        .confirmationDialog(
            disconnecting.map { String(localized: "Disconnect \($0.email)?") } ?? "",
            isPresented: Binding(get: { disconnecting != nil }, set: { if !$0 { disconnecting = nil } }),
            titleVisibility: .visible
        ) {
            Button("Disconnect", role: .destructive) {
                guard let account = disconnecting else { return }
                Task { await disconnectGoogle(account) }
            }
        } message: {
            Text("Nuo revokes its access at Google: your bots will no longer read these emails, files and calendars.")
        }
    }

    @ViewBuilder private var googleSection: some View {
        if let connector = googleConnector {
            Section {
                if connector.connected {
                    ForEach(google?.accounts ?? []) { account in
                        GoogleAccountRow(account: account, onReconnect: { reconnecting = GoogleConnectRequest(account: account) }, onDisconnect: { disconnecting = account })
                    }
                    Button {
                        Task { await connectGoogle(services: GoogleService.allCases, email: nil) }
                    } label: {
                        HStack {
                            Label(google?.accounts.isEmpty == false ? String(localized: "Add a Google account") : String(localized: "Connect Gmail, Calendar and Drive"), systemImage: "plus.circle.fill")
                                .foregroundStyle(Color.accentInk)
                            Spacer()
                            if connectingGoogle { ProgressView().controlSize(.small) }
                        }
                    }
                    .disabled(connectingGoogle)
                } else {
                    Button { editing = connector } label: { ConnectorRow(connector: connector) }
                        .buttonStyle(.plain)
                        .disabled(state?.editable == false)
                }
            } header: {
                Text(verbatim: "Google")
            } footer: {
                Text(google?.accounts.isEmpty == false
                    ? String(localized: "Your bots read and search Gmail, Drive and Calendar, and prepare drafts; they only send an email once you confirm. Tokens stay encrypted on your gateway, specific to this profile.")
                    : connector.connected
                    ? String(localized: "Google asks you to pick the account and to allow Gmail, Calendar and Drive; untick what you keep to yourself. Google may warn that it has not verified the app: it is your own, tap Advanced, then Go to.")
                    : String(localized: "Once, create a Google OAuth client for your gateway (about two minutes), then every account connects in one tap."))
            }
            .cardRows()
        }
    }

    private func disconnectGoogle(_ account: GoogleAccount) async {
        guard let googleAPI else { return }
        do {
            try await googleAPI.disconnectGoogle(email: account.email)
            Haptics.success()
            notice = nil
            google?.accounts.removeAll { $0.email == account.email }
        } catch {
            Haptics.error()
            self.error = error.localizedDescription
        }
    }

    private func load() async {
        guard let api else { return }
        let googleAPI = googleAPI
        do {
            state = try await api.connectors()
            google = try? await googleAPI?.googleAccounts()
            error = nil
        } catch {
            self.error = error.localizedDescription
        }
    }

    private func replace(_ connector: Connector) {
        guard let index = state?.connectors.firstIndex(where: { $0.id == connector.id }) else { return }
        state?.connectors[index] = connector
    }

    private func connectGoogle(services: [GoogleService], email: String?) async {
        guard let googleAPI else { return }
        connectingGoogle = true
        defer { connectingGoogle = false }
        do {
            guard let result = try await GoogleSignIn.run(api: googleAPI, services: services, email: email, session: webAuthenticationSession) else { return }
            if result.error == nil {
                Haptics.success()
                notice = result.message
                error = nil
            } else {
                Haptics.error()
                error = result.message
            }
            google = try? await googleAPI.googleAccounts()
        } catch {
            Haptics.error()
            self.error = error.localizedDescription
        }
    }
}

/// `-demo -demoScreen settings -demoConnectors`, for scripted screenshots.
enum ConnectorsDemo {
    static var opensScreen: Bool {
        let arguments = ProcessInfo.processInfo.arguments
        return arguments.contains("-demo") && arguments.contains("-demoConnectors")
    }
}

private struct ConnectorRow: View {
    let connector: Connector

    var body: some View {
        ServiceRow(symbol: connector.symbol, title: connector.title, summary: connector.summary,
                   connected: connector.connected, expired: connector.signIn?.isExpired == true)
    }
}

/// The calendars this device shares with the gateway: connected once iOS or macOS lets Nuo read them.
private struct CalendarsRow: View {
    @State private var bridge = CalendarBridge.shared

    var body: some View {
        ServiceRow(symbol: "calendar", title: String(localized: "Calendars"),
                   summary: String(localized: "The calendars of this device, iCloud included: which ones Nuo shows and syncs, their color and alerts."),
                   connected: bridge.access == .full || bridge.isDemo)
    }
}

/// Icon, name, what it brings, and whether it is connected, for what connects.
private struct ServiceRow: View {
    let symbol: String
    let title: String
    let summary: String
    var connected: Bool?
    var expired = false

    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: symbol)
                .font(.body.weight(.semibold))
                .foregroundStyle(Color.text2)
                .frame(width: 28)
            VStack(alignment: .leading, spacing: 3) {
                Text(title).foregroundStyle(Color.ink)
                Text(summary).font(.caption).foregroundStyle(Color.text2).lineLimit(2)
            }
            Spacer(minLength: 0)
            if connected == true {
                Badge(text: String(localized: "Connected"), dot: .good)
            } else if expired {
                Text("Reconnect").font(.subheadline.weight(.semibold)).foregroundStyle(Color.bad)
            } else if connected == false {
                Text("Connect").font(.subheadline.weight(.semibold)).foregroundStyle(Color.accentInk)
            }
        }
        .padding(.vertical, 2)
        .contentShape(Rectangle())
    }
}

enum ConnectorSignInFlow {
    /// The service's sign-in page, then the gateway finishes with what came back. Nil when the user closed the page.
    @MainActor static func run(api: any NuoConnectorsAPI, id: String, session: WebAuthenticationSession) async throws -> Connector? {
        let start = try await api.startConnectorSignIn(id: id)
        do {
            // The demo backend answers with the app's own callback: there is no page to open.
            let callback = AppIdentity.isAppScheme(start.url.scheme) ? start.url : try await session.authenticate(using: start.url, callbackURLScheme: "nuo")
            return try await api.completeConnectorSignIn(id: id, back: ConnectorSignInBack(url: callback))
        } catch let failure as ASWebAuthenticationSessionError where failure.code == .canceledLogin {
            return nil
        }
    }
}

/// The keys of one connector: where to get them, a field each, saved together with one Face ID. A service the user signs
/// in to takes its address here, then opens its sign-in page.
struct ConnectorKeysSheet: View {
    let api: (any NuoConnectorsAPI)?
    /// False when the keys are not this device's to change: only the sign-in is offered.
    let editable: Bool
    let onSaved: (Connector) -> Void

    @Environment(\.dismiss) private var dismiss
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @State private var connector: Connector
    @State private var values: [String: String] = [:]
    @State private var saving = false
    @State private var error: String?
    @State private var confirmsRemove = false

    init(connector: Connector, api: (any NuoConnectorsAPI)?, editable: Bool = true, onSaved: @escaping (Connector) -> Void) {
        self.api = api
        self.editable = editable
        self.onSaved = onSaved
        _connector = State(initialValue: connector)
    }

    /// What the user typed; a field left empty keeps the key the gateway has.
    private var typed: [String: String] {
        values.compactMapValues { value in
            let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines)
            return trimmed.isEmpty ? nil : trimmed
        }
    }

    private var canSave: Bool {
        guard !typed.isEmpty else { return false }
        return connector.fields.allSatisfy { $0.optional || $0.set || typed[$0.key] != nil }
    }

    var body: some View {
        NavigationStack {
            GroupedList {
                Section {
                    Text(connector.summary).font(.subheadline).foregroundStyle(Color.text2)
                    if let link = connector.keyLink {
                        Link(destination: link) {
                            Label(connector.isGoogle ? String(localized: "Open Google Cloud credentials") : String(localized: "Get a key"), systemImage: "arrow.up.right.square")
                        }
                    }
                }
                .cardRows()
                if connector.isGoogle { googleSteps }
                if let signIn = connector.signIn { signInSection(signIn) }
                ForEach(editable ? connector.fields : []) { field in
                    Section {
                        Group {
                            if field.secret {
                                SecureField(field.set ? String(localized: "Set: type to replace") : (field.placeholder ?? field.label), text: binding(field.key))
                            } else {
                                TextField(field.set ? String(localized: "Set: type to replace") : (field.placeholder ?? field.label), text: binding(field.key))
                            }
                        }
                        .plainIdentifierInput()
                        .font(.body.monospaced())
                    } header: {
                        HStack {
                            Text(field.label)
                            if field.optional { Text("optional").foregroundStyle(Color.text3) }
                            Spacer()
                            if field.set { Image(systemName: "checkmark.circle.fill").foregroundStyle(Color.good).accessibilityLabel("Set") }
                        }
                    } footer: {
                        if let help = field.help { Text(help) }
                    }
                    .cardRows()
                }
                if connector.signIn != nil, !connector.connected, let uri = connector.redirectUri {
                    Section {
                        redirectRow(uri)
                    } header: {
                        Text("Address to allow")
                    } footer: {
                        Text("If the sign-in is refused, allow this address in the service's settings, character for character.")
                    }
                    .cardRows()
                }
                if let error {
                    Section { Label(error, systemImage: "exclamationmark.triangle.fill").foregroundStyle(Color.bad) }.cardRows()
                }
                if editable, connector.connected || (connector.signIn != nil && connector.isSetUp) {
                    Section {
                        Button(role: .destructive) { confirmsRemove = true } label: {
                            Label("Remove This Service", systemImage: "minus.circle")
                        }
                    }
                    .cardRows()
                }
            }
            #if os(iOS)
            .scrollContentBackground(.hidden)
            .background(Color.canvas)
            .navigationBarTitleDisplayMode(.inline)
            #endif
            .dismissesKeyboardOnTouch(scroll: .interactively)
            .navigationTitle(connector.title)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() }.tint(Color.ink) }
                ToolbarItem(placement: .confirmationAction) {
                    if saving {
                        ProgressView()
                    } else if editable {
                        Button("Save") { Task { await save() } }.disabled(!canSave)
                    }
                }
            }
            .confirmationDialog(String(localized: "Remove \(connector.title)?"), isPresented: $confirmsRemove, titleVisibility: .visible) {
                Button("Remove", role: .destructive) { Task { await remove() } }
            } message: {
                Text("The gateway forgets its keys: the bots stop using this service.")
            }
        }
        #if os(iOS)
        .presentationDetents([.large])
        #else
        .frame(minWidth: 480, minHeight: 460)
        #endif
    }

    /// Once the service has its address: whether this profile is signed in, to what, until when.
    @ViewBuilder private func signInSection(_ signIn: ConnectorSignIn) -> some View {
        if connector.isSetUp {
            Section {
                if connector.connected {
                    if let scope = signIn.scope { LabeledContent("Project", value: scope) }
                    if let end = signIn.expiresAt { LabeledContent("Access until", value: end.formatted(date: .long, time: .omitted)) }
                }
                Button { Task { await self.signIn() } } label: {
                    Label(connector.connected || signIn.isExpired ? String(localized: "Sign In Again") : String(localized: "Sign In"), systemImage: "person.crop.circle.badge.checkmark")
                        .foregroundStyle(Color.accentInk)
                }
                .disabled(saving)
                if connector.connected {
                    Button(role: .destructive) { Task { await signOut() } } label: {
                        Label("Sign Out", systemImage: "rectangle.portrait.and.arrow.right")
                    }
                    .disabled(saving)
                }
            } footer: {
                if signIn.isExpired {
                    Text("Your access ended: your bots read this service again once you sign in.")
                } else {
                    Text("The service opens its own sign-in page. Each profile signs in for itself, and the access stays on your gateway, never on this device.")
                }
            }
            .cardRows()
        } else if !editable {
            Section { Text("This service has no address yet: the owner of the gateway gives it here.").foregroundStyle(Color.text2) }.cardRows()
        }
    }

    private func redirectRow(_ uri: String) -> some View {
        HStack {
            Text(uri).font(.footnote.monospaced()).foregroundStyle(Color.ink).lineLimit(2).textSelection(.enabled)
            Spacer(minLength: 8)
            Button {
                PlatformPasteboard.copy(uri)
                Haptics.success()
            } label: {
                Image(systemName: "doc.on.doc")
            }
            .buttonStyle(.borderless)
            .accessibilityLabel("Copy the redirect URI")
        }
    }

    /// Google's client in four steps, with the redirect address to copy.
    @ViewBuilder private var googleSteps: some View {
        Section {
            VStack(alignment: .leading, spacing: 6) {
                Text("1. Create a project, then APIs & Services › Enable the Gmail, Google Calendar and Google Drive APIs.")
                Text("2. OAuth consent screen: External, add your address as a test user.")
                Text("3. Credentials › Create credentials › OAuth client ID › Web application, with the redirect URI below.")
                Text("4. Paste the client ID and secret here.")
            }
            .font(.footnote)
            .foregroundStyle(Color.text2)
            if let uri = connector.redirectUri { redirectRow(uri) }
        } header: {
            Text("Set up once")
        } footer: {
            if connector.redirectUri == nil {
                Text("The gateway has no public booking address yet: enter the redirect URI you list on the client.")
            }
        }
        .cardRows()
    }

    private func binding(_ key: String) -> Binding<String> {
        Binding(get: { values[key] ?? "" }, set: { values[key] = $0 })
    }

    private func save() async {
        guard let api, canSave else { return }
        saving = true
        defer { saving = false }
        do {
            let saved = try await api.saveConnector(id: connector.id, values: typed)
            Haptics.success()
            guard saved.signIn != nil, saved.isSetUp, !saved.connected else { return onSaved(saved) }
            // The address was only half of it: its sign-in page opens at once.
            connector = saved
            values = [:]
            await signIn()
        } catch NuoError.stepUpCancelled {
            return
        } catch {
            Haptics.error()
            self.error = error.localizedDescription
        }
    }

    private func signIn() async {
        guard let api else { return }
        saving = true
        defer { saving = false }
        error = nil
        do {
            guard let signedIn = try await ConnectorSignInFlow.run(api: api, id: connector.id, session: webAuthenticationSession) else { return }
            Haptics.success()
            onSaved(signedIn)
        } catch {
            Haptics.error()
            self.error = error.localizedDescription
        }
    }

    private func signOut() async {
        guard let api else { return }
        saving = true
        defer { saving = false }
        error = nil
        do {
            connector = try await api.signOutConnector(id: connector.id)
            Haptics.success()
        } catch {
            Haptics.error()
            self.error = error.localizedDescription
        }
    }

    private func remove() async {
        guard let api else { return }
        saving = true
        defer { saving = false }
        do {
            let cleared = try await api.clearConnector(id: connector.id)
            Haptics.success()
            onSaved(cleared)
        } catch NuoError.stepUpCancelled {
            return
        } catch {
            Haptics.error()
            self.error = error.localizedDescription
        }
    }
}

private extension View {
    /// Settings rows sit on cards on iPhone; the Mac's grouped form draws its own.
    @ViewBuilder func cardRows() -> some View {
        #if os(iOS)
        listRowBackground(Color.card)
        #else
        self
        #endif
    }
}
