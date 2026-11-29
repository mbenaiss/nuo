import Foundation

/// The composer's hint, longest first: the recipient tag leaves little room on an iPhone, and a hint cut to
/// "Message, /commande ou…" reads as a bug.
enum ComposerPlaceholder {
    static func candidates(goalMode: Bool, hasCommands: Bool) -> [String] {
        if goalMode {
            return [String(localized: "Goal: the expected result"), String(localized: "Goal")]
        }
        if hasCommands {
            return [String(localized: "Message, /command or #tool"), String(localized: "Message or #tool"), String(localized: "Message")]
        }
        return [String(localized: "Message or #tool"), String(localized: "Message")]
    }
}
