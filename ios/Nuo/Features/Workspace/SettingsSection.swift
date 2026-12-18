import Foundation

/// A screen inside Settings that a `nuo://settings/<section>` link opens directly.
enum SettingsSection: String {
    case google
    case connectors

    init?(link url: URL) {
        guard AppIdentity.isAppScheme(url.scheme), url.host() == "settings",
              let name = url.pathComponents.first(where: { $0 != "/" }) else { return nil }
        self.init(rawValue: name)
    }
}
