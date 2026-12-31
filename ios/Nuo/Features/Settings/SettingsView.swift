import SwiftUI

struct SettingsView: View {
    @Environment(SessionStore.self) private var session
    @Environment(PushManager.self) private var push
    @Environment(WorkspaceRouter.self) private var workspace
    @State private var showsTools = MachineToolsDemo.opensScreen
    @State private var showsDictation = DictationDemo.opensSettings
    @State private var showsGoogle = GoogleAccountsDemo.opensScreen
    @State private var showsConnectors = false
    @State private var showsSecrets = SecretsDemo.opensScreen
    @State private var showsIcons = BotIconSetDemo.opensScreen

    var body: some View {
        @Bindable var session = session
        List {
            Section {
                HStack {
                    Text("Your first name")
                    TextField("So Nuo can greet you", text: $session.userName)
                        .multilineTextAlignment(.trailing)
                        .foregroundStyle(Color.text2)
                }
            }
            .listRowBackground(Color.card)

            Section {
                SettingsLink("Bot Icons", icon: "face.smiling") { BotIconSetView() }
                SettingsLink("Bot Access", icon: "hand.raised") { BotAccessSettingsView() }
                SettingsLink("Bot Memory", icon: "brain") { BotMemoriesView() }
                SettingsLink("Scheduled Tasks", icon: "clock.arrow.circlepath") { SchedulesView() }
                SettingsLink("Bot Speed", icon: "gauge.with.dots.needle.67percent") { BotLatencyView() }
            } header: {
                SectionHeader(title: "Bots")
            }
            .listRowBackground(Color.card)

            Section {
                SettingsLink("Connectors", icon: "point.3.connected.trianglepath.dotted") { ConnectorsView() }
                SettingsLink("Google Accounts", icon: "person.crop.circle.badge.checkmark") { GoogleAccountsView() }
                SettingsLink("nav.calendar", icon: "calendar") { CalendarSettingsView() }
                SettingsButton("Browser", icon: "safari") { WorkspaceRouter.shared.showsBrowser = true }
                SettingsLink("Secrets", icon: "key") { SecretsView() }
            } header: {
                SectionHeader(title: "Accounts and services")
            }
            .listRowBackground(Color.card)

            Section {
                Picker(selection: $session.appearance) {
                    ForEach(AppearanceMode.allCases) { Text($0.label).tag($0) }
                } label: {
                    SettingsLabel("Theme", icon: "circle.lefthalf.filled")
                }
                .tint(Color.text2)
                SettingsLink("Notifications", icon: "bell", value: push.enabled ? String(localized: "Enabled") : String(localized: "Disabled")) { NotificationSettingsView() }
                SettingsLink("Dictation", icon: "mic") { DictationSettingsView() }
                SettingsLink("Security", icon: "lock") { SecuritySettingsView() }
            } header: {
                SectionHeader(title: "This device")
            }
            .listRowBackground(Color.card)

            Section {
                SettingsLink("Gateway", icon: "server.rack", value: session.connectionState.label) { GatewaySettingsView() }
                SettingsLink("Machine Tools", icon: "wrench.and.screwdriver") { MachineToolsView() }
                if session.ownsComputers {
                    SettingsLink("Computers", icon: "laptopcomputer") { ComputersView() }
                    SettingsButton("Terminal", icon: "terminal") { WorkspaceRouter.shared.showsTerminal = true }
                    SettingsButton("Code", icon: "chevron.left.forwardslash.chevron.right") { WorkspaceRouter.shared.showCode(nil) }
                }
            } header: {
                SectionHeader(title: "Gateway and computers")
            }
            .listRowBackground(Color.card)

            Section {
                LabeledContent("Nuo", value: appVersion)
                if session.isDemo {
                    LabeledContent("Mode", value: String(localized: "Demo (sample data)"))
                }
            } header: {
                SectionHeader(title: "About")
            }
            .listRowBackground(Color.card)
        }
        .scrollContentBackground(.hidden)
        .background(Color.canvas)
        .dismissesKeyboardOnTouch(scroll: .interactively)
        .navigationTitle("Settings")
        .navigationBarTitleDisplayMode(.inline)
        .navigationDestination(isPresented: $showsTools) { MachineToolsView() }
        .navigationDestination(isPresented: $showsDictation) { DictationSettingsView() }
        .navigationDestination(isPresented: $showsGoogle) { GoogleAccountsView() }
        .navigationDestination(isPresented: $showsConnectors) { ConnectorsView() }
        .navigationDestination(isPresented: $showsSecrets) { SecretsView() }
        .navigationDestination(isPresented: $showsIcons) { BotIconSetView() }
        .onChange(of: workspace.settingsSection, initial: true) { _, section in
            guard let section else { return }
            workspace.settingsSection = nil
            switch section {
            case .google: showsGoogle = true
            case .connectors: showsConnectors = true
            }
        }
        .task {
            await session.refreshProfile()
            await session.refreshHealth()
        }
    }

    private var appVersion: String {
        let info = Bundle.main.infoDictionary
        let version = info?["CFBundleShortVersionString"] as? String ?? "?"
        let build = info?["CFBundleVersion"] as? String ?? "?"
        return "\(version) (\(build))"
    }
}

private struct SettingsLabel: View {
    let title: LocalizedStringKey
    let icon: String

    init(_ title: LocalizedStringKey, icon: String) {
        self.title = title
        self.icon = icon
    }

    var body: some View {
        Label {
            Text(title).foregroundStyle(Color.ink)
        } icon: {
            Image(systemName: icon).foregroundStyle(Color.text2)
        }
    }
}

private struct SettingsLink<Destination: View>: View {
    let title: LocalizedStringKey
    let icon: String
    let value: String?
    @ViewBuilder let destination: () -> Destination

    init(_ title: LocalizedStringKey, icon: String, value: String? = nil, @ViewBuilder destination: @escaping () -> Destination) {
        self.title = title
        self.icon = icon
        self.value = value
        self.destination = destination
    }

    var body: some View {
        NavigationLink(destination: destination) {
            HStack {
                SettingsLabel(title, icon: icon)
                Spacer()
                if let value { Text(value).foregroundStyle(Color.text2).lineLimit(1) }
            }
        }
    }
}

/// Opens over the app rather than inside Settings.
private struct SettingsButton: View {
    let title: LocalizedStringKey
    let icon: String
    let action: () -> Void

    init(_ title: LocalizedStringKey, icon: String, action: @escaping () -> Void) {
        self.title = title
        self.icon = icon
        self.action = action
    }

    var body: some View {
        Button(action: action) {
            HStack {
                SettingsLabel(title, icon: icon)
                Spacer()
                Image(systemName: "arrow.up.forward").font(.footnote.weight(.semibold)).foregroundStyle(Color.text3)
            }
        }
    }
}

private struct GatewaySettingsView: View {
    @Environment(SessionStore.self) private var session
    @State private var showsUnpair = false

    var body: some View {
        List {
            Section {
                LabeledContent("Address") {
                    Text(session.gatewayDisplay).foregroundStyle(Color.text2).lineLimit(1)
                }
                if let profile = session.profile {
                    LabeledContent("Profile") {
                        Text(profile.name).foregroundStyle(Color.text2).lineLimit(1)
                    }
                }
                LabeledContent("Connection") {
                    HStack(spacing: 6) {
                        Circle().fill(statusColor).frame(width: 8, height: 8)
                        Text(session.connectionState.label).foregroundStyle(Color.text2)
                    }
                }
                if let version = session.health?.version {
                    LabeledContent("Version", value: version)
                }
            }
            .listRowBackground(Color.card)

            if let agents = session.health?.agents, !agents.isEmpty {
                Section {
                    ForEach(agents) { agent in
                        LabeledContent(agent.displayName) {
                            Text(!agent.available ? String(localized: "Unavailable") : agent.authenticated ? String(localized: "Ready") : String(localized: "Sign-in required"))
                                .foregroundStyle(!agent.available ? Color.text3 : agent.authenticated ? Color.good : Color.accentInk)
                        }
                    }
                } header: {
                    SectionHeader(title: "Agents")
                }
                .listRowBackground(Color.card)
            }

            Section {
                Button(session.isDemo ? LocalizedStringKey("Leave the Demo") : "Pair Again", role: .destructive) { showsUnpair = true }
            } footer: {
                Text("To change the address, pair the iPhone again with a code generated on the gateway host.")
            }
            .listRowBackground(Color.card)
        }
        .scrollContentBackground(.hidden)
        .background(Color.canvas)
        .navigationTitle("Gateway")
        .navigationBarTitleDisplayMode(.inline)
        .task {
            await session.refreshProfile()
            await session.refreshHealth()
        }
        .confirmationDialog(session.isDemo ? LocalizedStringKey("Leave the demo?") : "Pair again?", isPresented: $showsUnpair, titleVisibility: .visible) {
            Button(session.isDemo ? LocalizedStringKey("Leave the Demo") : "Forget This Gateway", role: .destructive) { session.unpair() }
        } message: {
            Text(session.isDemo ? LocalizedStringKey("You'll go back to the pairing screen to connect your own gateway.") : "This iPhone's token will be deleted. You'll need a new pairing code.")
        }
    }

    private var statusColor: Color {
        switch session.connectionState {
        case .connected: .good
        case .connecting: Color.accentInk
        case .waiting, .idle: .bad
        }
    }
}

private struct NotificationSettingsView: View {
    @Environment(PushManager.self) private var push

    var body: some View {
        List {
            Section {
                Toggle("Notifications", isOn: Binding(get: { push.enabled }, set: { value in Task { await push.setEnabled(value) } }))
                    .tint(Color.accent)
                if push.authorizationDenied {
                    Text("Allow Nuo notifications in iOS Settings.").font(.footnote).foregroundStyle(Color.bad)
                }
                if let error = push.lastError {
                    Text(error).font(.footnote).foregroundStyle(Color.text2)
                }
            } footer: {
                Text("Your bots can let you know when a long task is done.")
            }
            .listRowBackground(Color.card)

            QuietHoursSection()
                .listRowBackground(Color.card)
        }
        .scrollContentBackground(.hidden)
        .background(Color.canvas)
        .navigationTitle("Notifications")
        .navigationBarTitleDisplayMode(.inline)
    }
}

private struct SecuritySettingsView: View {
    var body: some View {
        List { SecuritySettingsSection() }
            .scrollContentBackground(.hidden)
            .background(Color.canvas)
            .navigationTitle("Security")
            .navigationBarTitleDisplayMode(.inline)
    }
}
