import SwiftUI

/// ⌘, : one pane per topic in a sidebar, like System Settings. A toolbar of tabs pushed the last ones into its
/// overflow menu, where macOS shows them disabled.
struct MacSettingsView: View {
    @State private var pane = SettingsPane(rawValue: DemoDirector.argument("-demoSettingsTab") ?? "") ?? .general
    @State private var workspace = WorkspaceRouter.shared

    var body: some View {
        NavigationSplitView {
            List(selection: $pane) {
                ForEach(SettingsPane.groups) { group in
                    Section {
                        ForEach(group.panes) { Label($0.title, systemImage: $0.icon).tag($0) }
                    } header: {
                        if let title = group.title { Text(title) }
                    }
                }
            }
            .navigationSplitViewColumnWidth(200)
            .toolbar(removing: .sidebarToggle)
        } detail: {
            NavigationStack { pane.content.navigationTitle(pane.title) }
                .id(pane)
        }
        .frame(minWidth: 760, idealWidth: 800, minHeight: 540, idealHeight: 620)
        .onChange(of: workspace.settingsSection, initial: true) { _, section in
            guard let section else { return }
            workspace.settingsSection = nil
            if let asked = SettingsPane(rawValue: section.rawValue) { pane = asked }
        }
    }
}

private enum SettingsPane: String, CaseIterable, Identifiable {
    case general, notifications, dictation, security, icons, botAccess, speed, connectors, google, calendars, secrets, gateway, tools, computers

    var id: String { rawValue }

    struct Group: Identifiable {
        let title: LocalizedStringKey?
        let panes: [SettingsPane]
        var id: SettingsPane { panes[0] }
    }

    /// The same groups as on the iPhone, with what belongs to this Mac first, like System Settings.
    static var groups: [Group] {
        [
            Group(title: nil, panes: [.general, .notifications, .dictation, .security]),
            Group(title: "Bots", panes: [.icons, .botAccess, .speed]),
            Group(title: "Accounts and services", panes: [.connectors, .google, .calendars, .secrets]),
            Group(title: "Gateway and computers", panes: [.gateway, .tools, .computers]),
        ]
    }

    var title: String {
        switch self {
        case .general: String(localized: "General")
        case .gateway: String(localized: "Gateway")
        case .calendars: String(localized: "Calendars")
        case .icons: String(localized: "Bot Icons")
        case .botAccess: String(localized: "Bot Access")
        case .connectors: String(localized: "Connectors")
        case .google: String(localized: "Google")
        case .secrets: String(localized: "Secrets")
        case .computers: String(localized: "Computers")
        case .security: String(localized: "Security")
        case .notifications: String(localized: "Notifications")
        case .dictation: String(localized: "Dictation")
        case .tools: String(localized: "Tools")
        case .speed: String(localized: "Bot Speed")
        }
    }

    var icon: String {
        switch self {
        case .general: "gearshape"
        case .gateway: "server.rack"
        case .calendars: "calendar"
        case .icons: "face.smiling"
        case .botAccess: "hand.raised"
        case .connectors: "point.3.connected.trianglepath.dotted"
        case .google: "person.crop.circle.badge.checkmark"
        case .secrets: "key"
        case .computers: "laptopcomputer"
        case .security: "lock.shield"
        case .notifications: "bell.badge"
        case .dictation: "mic"
        case .tools: "wrench.and.screwdriver"
        case .speed: "gauge.with.dots.needle.67percent"
        }
    }

    @MainActor @ViewBuilder var content: some View {
        switch self {
        case .general: GeneralSettings()
        case .gateway: GatewaySettings()
        case .calendars: CalendarSettingsView()
        case .icons: BotIconSetView()
        case .botAccess: BotAccessSettingsView()
        case .connectors: ConnectorsView()
        case .google: GoogleAccountsView()
        case .secrets: SecretsView()
        case .computers: ComputersView()
        case .security: Form { SecuritySettingsSection() }.formStyle(.grouped)
        case .notifications: NotificationSettings()
        case .dictation: DictationSettingsView()
        case .tools: MachineToolsView()
        case .speed: BotLatencyView()
        }
    }
}

private struct GeneralSettings: View {
    @Environment(SessionStore.self) private var session

    var body: some View {
        @Bindable var session = session
        Form {
            TextField("Your first name", text: $session.userName, prompt: Text("So Nuo can greet you"))
            Picker("Appearance", selection: $session.appearance) {
                ForEach(AppearanceMode.allCases) { Text($0.label).tag($0) }
            }
            .pickerStyle(.segmented)
            LabeledContent("Version", value: appVersion)
            if session.isDemo {
                LabeledContent("Mode", value: String(localized: "Demo (sample data)"))
            }
        }
        .formStyle(.grouped)
    }

    private var appVersion: String {
        let info = Bundle.main.infoDictionary
        return "\(info?["CFBundleShortVersionString"] as? String ?? "?") (\(info?["CFBundleVersion"] as? String ?? "?"))"
    }
}

private struct GatewaySettings: View {
    @Environment(SessionStore.self) private var session
    @State private var showsUnpair = false

    var body: some View {
        Form {
            Section {
                LabeledContent("Address", value: session.gatewayDisplay)
                if let profile = session.profile {
                    LabeledContent("Profile", value: profile.name)
                }
                LabeledContent("Connection") {
                    HStack(spacing: 6) {
                        Circle().fill(statusColor).frame(width: 8, height: 8)
                        Text(session.connectionState.label)
                    }
                }
                if let version = session.health?.version {
                    LabeledContent("Gateway version", value: version)
                }
            }
            if let agents = session.health?.agents, !agents.isEmpty {
                Section("Agents") {
                    ForEach(agents) { agent in
                        LabeledContent(agent.displayName) {
                            Text(!agent.available ? String(localized: "Unavailable") : agent.authenticated ? String(localized: "Ready") : String(localized: "Sign-in required"))
                                .foregroundStyle(!agent.available ? Color.text3 : agent.authenticated ? Color.good : Color.accentInk)
                        }
                    }
                }
            }
            Section {
                Button(session.isDemo ? LocalizedStringKey("Leave the Demo…") : "Pair Again…", role: .destructive) { showsUnpair = true }
            } footer: {
                Text("To change the address, pair this Mac again with a code generated on the gateway.")
            }
        }
        .formStyle(.grouped)
        .task {
            await session.refreshProfile()
            await session.refreshHealth()
        }
        .confirmationDialog(session.isDemo ? LocalizedStringKey("Leave the demo?") : "Pair again?", isPresented: $showsUnpair) {
            Button(session.isDemo ? LocalizedStringKey("Leave the Demo") : "Forget this gateway", role: .destructive) { session.unpair() }
        } message: {
            Text(session.isDemo ? LocalizedStringKey("You'll go back to the pairing screen to connect your own gateway.") : "This Mac's token will be deleted. You will need a new pairing code.")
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

private struct NotificationSettings: View {
    @Environment(PushManager.self) private var push
    @AppStorage(MeetingPrompts.settingKey) private var suggestMeetings = true

    var body: some View {
        Form {
            Section {
                Toggle("Notifications", isOn: Binding(get: { push.enabled }, set: { value in Task { await push.setEnabled(value) } }))
                if push.authorizationDenied {
                    Text("Allow Nuo notifications in System Settings › Notifications.").font(.callout).foregroundStyle(Color.bad)
                }
                if let error = push.lastError {
                    Text(error).font(.callout).foregroundStyle(.secondary)
                }
            } footer: {
                Text("Replies that arrive while Nuo is in the background, completed scheduled tasks and your reminders. Reply or snooze straight from the notification.")
            }
            QuietHoursSection()
            Section {
                Toggle("Offer to transcribe when a meeting starts", isOn: $suggestMeetings)
            } footer: {
                Text("When a video call from your calendar starts, or when a meeting app uses the microphone, Nuo offers to transcribe. Detection happens on this Mac.")
            }
        }
        .formStyle(.grouped)
    }
}
