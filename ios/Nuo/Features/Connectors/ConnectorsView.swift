import SwiftUI

/// Réglages › Connecteurs, and the step after pairing: every outside service the bots use, connected from here.
/// Google accounts sign in with one tap; the other services take a key pasted once. Nothing is set on the gateway
/// machine itself, beyond installing it.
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
            }
            if let error {
                Section { Label(error, systemImage: "exclamationmark.triangle.fill").foregroundStyle(Color.bad) }.cardRows()
            }
            if let notice {
                Section { Label(notice, systemImage: "checkmark.circle.fill").foregroundStyle(Color.ink) }.cardRows()
            }
            googleSection
            if !services.isEmpty {
                Section {
                    ForEach(services) { connector in
                        Button { editing = connector } label: { ConnectorRow(connector: connector) }
                            .buttonStyle(.plain)
                            .disabled(state?.editable == false)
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
        .sheet(item: $editing) { connector in
            ConnectorKeysSheet(connector: connector, api: api) { saved in
                editing = nil
                replace(saved)
                notice = saved.connected ? String(localized: "\(saved.title) is connected.") : nil
                if saved.isGoogle { Task { await load() } }
            }
        }
    }

    @ViewBuilder private var googleSection: some View {
        if let connector = googleConnector {
            Section {
                if connector.connected {
                    ForEach(google?.accounts ?? []) { account in
                        HStack(spacing: 10) {
                            Image(systemName: account.needsReconnect ? "exclamationmark.circle.fill" : "checkmark.circle.fill")
                                .foregroundStyle(account.needsReconnect ? Color.bad : Color.good)
                            Text(account.email).foregroundStyle(Color.ink).lineLimit(1).truncationMode(.middle)
                            Spacer(minLength: 0)
                            Text(account.grantedServices.map(\.label).formatted(.list(type: .and))).font(.caption).foregroundStyle(Color.text2).lineLimit(1)
                        }
                    }
                    Button {
                        Task { await connectGoogle() }
                    } label: {
                        HStack {
                            Label(google?.accounts.isEmpty == false ? String(localized: "Add a Google account") : String(localized: "Connect Gmail, Calendar and Drive"), systemImage: "plus.circle.fill")
                                .foregroundStyle(Color.accent)
                            Spacer()
                            if connectingGoogle { ProgressView().controlSize(.small) }
                        }
                    }
                    .disabled(connectingGoogle)
                    if google?.accounts.isEmpty == false {
                        NavigationLink("Manage Google accounts") { GoogleAccountsView() }
                    }
                } else {
                    Button { editing = connector } label: { ConnectorRow(connector: connector) }
                        .buttonStyle(.plain)
                        .disabled(state?.editable == false)
                }
            } header: {
                Text(verbatim: "Google")
            } footer: {
                Text(connector.connected
                    ? String(localized: "Google asks you to pick the account and to allow Gmail, Calendar and Drive; untick what you keep to yourself. Google may warn that it has not verified the app: it is your own, tap Advanced, then Go to.")
                    : String(localized: "Once, create a Google OAuth client for your gateway (about two minutes), then every account connects in one tap."))
            }
            .cardRows()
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

    private func connectGoogle() async {
        guard let googleAPI else { return }
        connectingGoogle = true
        defer { connectingGoogle = false }
        do {
            guard let result = try await GoogleSignIn.run(api: googleAPI, services: GoogleService.allCases, email: nil, session: webAuthenticationSession) else { return }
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

/// Icon, name, what it brings, and whether it is connected.
private struct ConnectorRow: View {
    let connector: Connector

    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: connector.symbol)
                .font(.body.weight(.semibold))
                .foregroundStyle(Color.accentInk)
                .frame(width: 34, height: 34)
                .background(Color.accentSoft, in: RoundedRectangle(cornerRadius: 9, style: .continuous))
            VStack(alignment: .leading, spacing: 3) {
                Text(connector.title).foregroundStyle(Color.ink)
                Text(connector.summary).font(.caption).foregroundStyle(Color.text2).lineLimit(2)
            }
            Spacer(minLength: 0)
            if connector.connected {
                Badge(text: String(localized: "Connected"), dot: .good)
            } else {
                Text("Connect").font(.subheadline.weight(.semibold)).foregroundStyle(Color.accent)
            }
        }
        .padding(.vertical, 2)
        .contentShape(Rectangle())
    }
}

/// The keys of one connector: where to get them, a field each, saved together with one Face ID.
struct ConnectorKeysSheet: View {
    let connector: Connector
    let api: (any NuoConnectorsAPI)?
    let onSaved: (Connector) -> Void

    @Environment(\.dismiss) private var dismiss
    @State private var values: [String: String] = [:]
    @State private var saving = false
    @State private var error: String?
    @State private var confirmsRemove = false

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
                ForEach(connector.fields) { field in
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
                if let error {
                    Section { Label(error, systemImage: "exclamationmark.triangle.fill").foregroundStyle(Color.bad) }.cardRows()
                }
                if connector.connected {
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
            .navigationTitle(connector.title)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    if saving {
                        ProgressView()
                    } else {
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
            if let uri = connector.redirectUri {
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
            onSaved(saved)
        } catch NuoError.stepUpCancelled {
            return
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
