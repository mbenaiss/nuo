import SwiftUI

struct WatchSettingsView: View {
    @Environment(WatchSession.self) private var session

    var body: some View {
        @Bindable var session = session
        List {
            Section {
                Toggle(isOn: $session.speaksAnswers) {
                    SettingLabel("Read replies aloud", symbol: "speaker.wave.2.fill")
                }
            } footer: {
                Text("Tap the screen to stop the voice.")
            }
            if !session.bots.isEmpty {
                Section {
                    Picker(selection: $session.buttonBotId) {
                        Text("Automatic").tag(String?.none)
                        ForEach(session.bots) { bot in
                            Text("\(bot.emoji) \(bot.displayName)").tag(Optional(bot.id))
                        }
                    } label: {
                        SettingLabel("Button", symbol: "mic.fill")
                    }
                } footer: {
                    Text("Say a bot's name first to reach another one: \"Coach, my workout today?\"")
                }
            }
            Section("Gateway") {
                LabeledContent("Address", value: session.isDemo ? String(localized: "Demo") : session.gatewayHost)
                Button {
                    session.askPhoneForCredentials()
                } label: {
                    SettingLabel("Resync iPhone", symbol: "arrow.triangle.2.circlepath")
                }
                .disabled(session.isDemo)
            }
        }
        .navigationTitle("Settings")
    }
}

/// A row's name with its icon in grey: orange is kept for what needs attention.
private struct SettingLabel: View {
    let title: LocalizedStringKey
    let symbol: String

    init(_ title: LocalizedStringKey, symbol: String) {
        self.title = title
        self.symbol = symbol
    }

    var body: some View {
        Label {
            Text(title)
        } icon: {
            Image(systemName: symbol).foregroundStyle(.secondary)
        }
    }
}

struct PairingPromptView: View {
    @Environment(WatchSession.self) private var session

    var body: some View {
        ScrollView {
            VStack(spacing: 10) {
                MascotView(state: .idle, size: 64)
                Text("Open Nuo on your iPhone")
                    .font(.watchTitle)
                    .multilineTextAlignment(.center)
                Text("The watch picks up access to your gateway on its own.")
                    .font(.watchDetail)
                    .foregroundStyle(.secondary)
                    .multilineTextAlignment(.center)
                Button("Try again") { session.askPhoneForCredentials() }
                    .buttonStyle(WatchButtonStyle(prominent: true))
            }
            .padding(.top, 6)
        }
    }
}
