import Foundation

/// A screen inside Settings that a `nuo://settings/<section>` link opens directly.
enum SettingsSection: String {
    case connectors

    init?(link url: URL) {
        guard AppIdentity.isAppScheme(url.scheme), url.host() == "settings",
              let name = url.pathComponents.first(where: { $0 != "/" }) else { return nil }
        // Google's accounts had a screen of their own; notifications and pages of the gateway still link to it.
        self.init(rawValue: name == "google" ? "connectors" : name)
    }
}
