import SwiftUI
#if canImport(UIKit)
import UIKit
#endif

/// Réglages › Accès des bots: which of this device's calendars, position, weather, maps, Santé data, workout scheduling
/// and car the bots may use. Which calendars Nuo shows and syncs is set in Réglages › Connecteurs.
struct BotAccessSettingsView: View {
    @State private var center = DeviceToolsCenter.shared
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.openURL) private var openURL

    var body: some View {
        Form {
            Section {} footer: {
                Text("What your bots may use on this device. Each device has its own switches. Your online accounts, like Google, are in Connectors.")
            }

            Section {
                ForEach(groups) { group in
                    row(group)
                }
            } footer: {
                Text("Your bots ask \(PlatformDevice.name) for this information when they need it, even when Nuo is closed. The iPhone always answers first; an open Mac takes over only if the iPhone does not answer. Nothing is stored on the gateway: your health data stays on the iPhone and only leaves in the answer to the bot that asks for it.")
            }
            .listRowBackground(Color.card)

            #if os(macOS)
            SharedFoldersSection()
            #endif

            if let activity = center.lastActivity {
                Section {
                    LabeledContent("Last request") {
                        Text("\(activity.tool) · \(activity.at.formatted(date: .omitted, time: .shortened))")
                    }
                    if let error = activity.error {
                        Text(error).font(.footnote).foregroundStyle(Color.text3)
                    }
                }
                .listRowBackground(Color.card)
            }
        }
        .formStyle(.grouped)
        .scrollContentBackground(.hidden)
        .background(Color.canvas)
        .navigationTitle("Bot access")
        .onChange(of: scenePhase) { _, phase in
            if phase == .active { refresh() }
        }
        .onAppear(perform: refresh)
    }

    /// The gym row only means something to someone the Coach prepares sessions for.
    private var groups: [DeviceToolGroup] {
        DeviceToolGroup.available.filter { group in
            #if os(iOS)
            if group == .gym { return !MuscuStore.shared.sessions.isEmpty }
            #endif
            return true
        }
    }

    private func refresh() {
        center.permissionsChanged()
    }

    @ViewBuilder
    private func row(_ group: DeviceToolGroup) -> some View {
        let _ = center.revision
        VStack(alignment: .leading, spacing: 6) {
            Toggle(isOn: Binding(get: { center.isEnabled(group) }, set: { center.setEnabled(group, $0) })) {
                Label {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(group.title)
                        Text(group.detail).font(.footnote).foregroundStyle(Color.text3)
                    }
                } icon: {
                    Image(systemName: group.symbol).foregroundStyle(Color.ink)
                }
            }
            if center.isEnabled(group), let status = status(group) {
                HStack {
                    Text(status.text).font(.footnote).foregroundStyle(Color.text3)
                    Spacer()
                    if let action = status.action {
                        Button(action) { authorize(group) }
                            .buttonStyle(.bordered)
                            .controlSize(.small)
                    }
                }
            }
        }
    }

    private struct Status {
        let text: String
        let action: String?
    }

    private func status(_ group: DeviceToolGroup) -> Status? {
        let locator = DeviceLocator.shared
        switch group {
        case .folders, .nfc, .gym:
            return nil
        case .health:
            if center.isAuthorized(.health), !center.healthDetailsAsked {
                return Status(text: String(localized: "Allow the workout details too: route, power, running form, effort."), action: String(localized: "Allow"))
            }
            return center.isAuthorized(.health)
                ? Status(text: String(localized: "Choose the shared data in Settings › Privacy › Health."), action: String(localized: "Open Settings"))
                : Status(text: String(localized: "Health not authorized yet: you choose each piece of shared data."), action: String(localized: "Allow"))
        case .car:
            #if os(iOS)
            if center.bluetoothDenied { return Status(text: String(localized: "Bluetooth denied."), action: String(localized: "Open Settings")) }
            if !center.isAuthorized(.car) { return Status(text: String(localized: "Bluetooth not authorized yet."), action: String(localized: "Allow")) }
            if let name = center.carAdapterName { return Status(text: String(localized: "Adapter: \(name)"), action: String(localized: "Forget")) }
            return Status(text: String(localized: "No adapter yet: in the car, adapter plugged in and ignition on, ask a bot to read it with Nuo open."), action: nil)
            #else
            return nil
            #endif
        case .workouts:
            return center.isAuthorized(.workouts) ? nil : Status(text: String(localized: "Scheduling workouts not authorized yet."), action: String(localized: "Allow"))
        case .calendars:
            let bridge = CalendarBridge.shared
            switch bridge.access {
            case _ where bridge.isDemo, .full: return nil
            case .denied: return Status(text: String(localized: "Calendar access denied"), action: String(localized: "Open Settings"))
            case .notDetermined, .writeOnly: return Status(text: String(localized: "Calendars not authorized yet."), action: String(localized: "Allow"))
            }
        case .weather, .maps:
            return locator.isAuthorized ? nil : Status(text: String(localized: "“Here” needs your location; other places work without it."), action: String(localized: "Allow"))
        case .location:
            if locator.isDenied { return Status(text: String(localized: "Location denied."), action: String(localized: "Open Settings")) }
            if !locator.isAuthorized { return Status(text: String(localized: "Location not authorized yet."), action: String(localized: "Allow")) }
            #if os(iOS)
            if !locator.isAlways { return Status(text: String(localized: "Choose “Always” to answer when Nuo is closed."), action: String(localized: "Always")) }
            #endif
            return nil
        }
    }

    private func authorize(_ group: DeviceToolGroup) {
        switch group {
        case .health where center.isAuthorized(.health) && center.healthDetailsAsked:
            openHealthSettings()
        case .health, .workouts:
            Task { await center.requestAccess(group) }
            return
        case .car:
            #if os(iOS)
            if center.bluetoothDenied { openSystemSettings() }
            else if center.isAuthorized(.car) { center.forgetCarAdapter() }
            else {
                Task { await center.requestAccess(.car) }
                return
            }
            #else
            break
            #endif
        case .calendars:
            if CalendarBridge.shared.access == .denied {
                openSystemSettings(macPane: "Privacy_Calendars")
            } else {
                Task {
                    _ = await CalendarBridge.shared.requestAccess()
                    center.permissionsChanged()
                }
            }
        default:
            let locator = DeviceLocator.shared
            if locator.isDenied { openSystemSettings() } else { locator.requestAccess() }
        }
        center.permissionsChanged()
    }

    /// Santé keeps what an app may read in its own screen; iOS opens it from the app's settings page.
    private func openHealthSettings() {
        #if os(iOS)
        if let url = URL(string: "x-apple-health://") { openURL(url) }
        #endif
    }

    private func openSystemSettings(macPane: String = "Privacy_LocationServices") {
        #if os(iOS)
        if let url = URL(string: UIApplication.openSettingsURLString) { openURL(url) }
        #else
        if let url = URL(string: "x-apple.systempreferences:com.apple.preference.security?\(macPane)") { openURL(url) }
        #endif
    }
}

#if os(macOS)
/// The folders the bots may work in; the composer's folder menu adds to the same list.
private struct SharedFoldersSection: View {
    @State private var access = FolderAccess.shared

    var body: some View {
        Section {
            ForEach(access.folders) { folder in
                HStack {
                    Label {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(folder.name)
                            Text(folder.path).font(.footnote).foregroundStyle(Color.text3).lineLimit(1).truncationMode(.middle)
                        }
                    } icon: {
                        Image(systemName: "folder").foregroundStyle(Color.ink)
                    }
                    Spacer()
                    Button("Remove", role: .destructive) { access.remove(folder) }
                        .buttonStyle(.borderless)
                        .controlSize(.small)
                }
            }
            Button("Add a folder…") { _ = access.choose() }
        } header: {
            Text("Shared folders")
        } footer: {
            Text("Pick a folder under a conversation's message field: the bot reads, searches and writes files there, and only there.")
        }
        .listRowBackground(Color.card)
    }
}
#endif
