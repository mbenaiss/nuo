import Foundation
import WidgetKit

struct ComplicationBot: Codable, Hashable, Sendable {
    var id: String
    var name: String
    var emoji: String
    var color: String
    /// Siri sends these bots' questions through the iPhone, like the app does.
    var needsPhone: Bool?
}

extension Bot {
    /// The gateway refuses the watch's token for these bots (docs/security.md): the iPhone sends their prompts.
    var needsPhone: Bool { config?.overview == true || config?.permissionPolicy == .auto }
}

/// A widget a bot made, to pick for a complication.
struct ComplicationHomeWidget: Codable, Hashable, Sendable {
    var id: String
    var title: String
}

struct ComplicationReply: Codable, Hashable, Sendable {
    var bot: ComplicationBot
    var text: String
    var at: Date
}

/// Snapshot the watch app writes for its complications. It lives in the app group so a widget extension
/// can read it; without the group entitlement the suite falls back to the app's own defaults.
enum ComplicationStore {
    static let appGroup = AppIdentity.appGroup
    private static let botsKey = AppIdentity.local(.complicationBots)
    private static let replyKey = AppIdentity.local(.complicationLastReply)

    private static let homeWidgetsKey = AppIdentity.local(.complicationHomeWidgets)

    private static var defaults: UserDefaults { UserDefaults(suiteName: appGroup) ?? .standard }

    static var bots: [ComplicationBot] {
        guard let data = defaults.data(forKey: botsKey) else { return [] }
        return (try? JSONDecoder().decode([ComplicationBot].self, from: data)) ?? []
    }

    static var lastReply: ComplicationReply? {
        guard let data = defaults.data(forKey: replyKey) else { return nil }
        return try? JSONDecoder().decode(ComplicationReply.self, from: data)
    }

    static var homeWidgets: [ComplicationHomeWidget] {
        guard let data = defaults.data(forKey: homeWidgetsKey) else { return [] }
        return (try? JSONDecoder().decode([ComplicationHomeWidget].self, from: data)) ?? []
    }

    /// The bots' widgets, which the face's editor offers: the extension cannot ask the gateway while it is listing them.
    static func refreshHomeWidgets() async {
        guard let list: [ComplicationHomeWidget] = try? await WidgetGateway.watch()?.get("/api/home-widgets"), list != homeWidgets,
              let data = try? JSONEncoder().encode(list) else { return }
        defaults.set(data, forKey: homeWidgetsKey)
        WidgetCenter.shared.invalidateConfigurationRecommendations()
    }

    static func saveBots(_ bots: [Bot]) {
        let snapshot = bots.compactMap { bot -> ComplicationBot? in
            guard let config = bot.config else { return nil }
            return ComplicationBot(id: bot.id, name: config.name, emoji: config.emoji, color: config.color, needsPhone: bot.needsPhone)
        }
        guard snapshot != self.bots, let data = try? JSONEncoder().encode(snapshot) else { return }
        defaults.set(data, forKey: botsKey)
        if lastReply == nil, let bot = bots.first(where: { $0.lastMessagePreview != nil }), let config = bot.config {
            saveLastReply(ComplicationReply(
                bot: ComplicationBot(id: bot.id, name: config.name, emoji: config.emoji, color: config.color),
                text: bot.lastMessagePreview ?? "", at: bot.lastMessageAt ?? Date()))
        }
        WidgetCenter.shared.reloadAllTimelines()
    }

    static func saveLastReply(bot: Bot, text: String) {
        guard let config = bot.config else { return }
        let preview = String(text.trimmingCharacters(in: .whitespacesAndNewlines).prefix(160))
        saveLastReply(ComplicationReply(
            bot: ComplicationBot(id: bot.id, name: config.name, emoji: config.emoji, color: config.color),
            text: preview, at: Date()))
    }

    static func saveLastReply(bot: ComplicationBot, text: String) {
        saveLastReply(ComplicationReply(bot: bot, text: String(text.trimmingCharacters(in: .whitespacesAndNewlines).prefix(160)), at: Date()))
    }

    private static func saveLastReply(_ reply: ComplicationReply) {
        guard let data = try? JSONEncoder().encode(reply) else { return }
        defaults.set(data, forKey: replyKey)
        WidgetCenter.shared.reloadTimelines(ofKind: LastReplyComplication.kind)
    }
}
