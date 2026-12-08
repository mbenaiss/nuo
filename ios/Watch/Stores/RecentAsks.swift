import Foundation

/// What was last asked of each bot from the watch, offered again as pills when a conversation starts.
enum RecentAsks {
    private static let key = AppIdentity.local(.watchRecentAsks)

    static func list(botId: String) -> [String] {
        stored[botId] ?? []
    }

    static func record(_ text: String, botId: String) {
        var all = stored
        all[botId] = WatchSuggestions.remember(text, in: all[botId] ?? [])
        UserDefaults.standard.set(all, forKey: key)
    }

    private static var stored: [String: [String]] {
        UserDefaults.standard.dictionary(forKey: key) as? [String: [String]] ?? [:]
    }
}
