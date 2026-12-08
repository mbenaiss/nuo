import Foundation

/// When the watch reloads its bots: each raise of the wrist brings the app to the front, and a reload for each one
/// costs the battery for lists that rarely change in a minute.
enum WatchRefresh {
    static let minimumInterval: TimeInterval = 60

    /// `force`: a pull to refresh, new credentials, the launch or the end of a turn, which always reload.
    static func isDue(lastLoad: Date?, now: Date = Date(), force: Bool) -> Bool {
        guard !force, let lastLoad else { return true }
        return now.timeIntervalSince(lastLoad) >= minimumInterval
    }
}

/// How long the watch waits before it reads the stored messages again while an answer is on its way.
enum AnswerPolling {
    static let first: TimeInterval = 1.5
    static let longest: TimeInterval = 8
    /// The iPhone's live feed already shows the answer: the stored copy only confirms its end.
    static let behindLiveFeed: TimeInterval = 6

    /// `unchanged`: how many reads in a row brought nothing new.
    static func delay(unchanged: Int, liveFeed: Bool) -> TimeInterval {
        if liveFeed { return behindLiveFeed }
        return min(longest, first * pow(1.5, Double(max(0, min(unchanged, 16)))))
    }
}

/// What the watch keeps between launches so its lists show at once, before the network answers. Tied to one gateway:
/// another pairing starts empty.
struct WatchCache: Codable, Equatable {
    static let maxRecents = 8

    var gateway: String
    var bots: [Bot]
    var recents: [Conversation]

    init(gateway: String, bots: [Bot], recents: [Conversation]) {
        self.gateway = gateway
        self.bots = bots.map(WatchBotsPayload.trimmed)
        self.recents = Array(recents.prefix(Self.maxRecents))
    }

    func encoded() -> Data? { try? WatchWire.encoder().encode(self) }

    /// Nil when the data is unreadable or belongs to another gateway.
    static func decode(_ data: Data, gateway: String) -> WatchCache? {
        guard let cache = try? WatchWire.decoder().decode(WatchCache.self, from: data), cache.gateway == gateway else { return nil }
        return cache
    }
}

/// The bots the iPhone hands to the watch, so the watch has them without asking the gateway itself. Only what the
/// watch shows travels: WatchConnectivity's context is small, and the instructions can be long.
enum WatchBotsPayload {
    static let maxBytes = 48_000

    static func trimmed(_ bot: Bot) -> Bot {
        var light = bot
        if let published = bot.published {
            light.published = BotVersion(version: published.version, config: trimmed(published.config), note: nil,
                                         publishedAt: published.publishedAt)
            light.draft = nil
        } else {
            light.draft = bot.draft.map(trimmed)
        }
        return light
    }

    private static func trimmed(_ config: BotConfig) -> BotConfig {
        var light = config
        light.instructions = ""
        light.toolServers = []
        light.toolRules = nil
        light.description = String(config.description.prefix(160))
        return light
    }

    /// Nil when even the light list is too big for the context.
    static func encode(_ bots: [Bot]) -> Data? {
        guard let data = try? WatchWire.encoder().encode(bots.map(trimmed)), data.count <= maxBytes else { return nil }
        return data
    }

    static func decode(_ data: Data) -> [Bot]? { try? WatchWire.decoder().decode([Bot].self, from: data) }
}

/// One-tap answers under a finished reply.
enum QuickReply: String, CaseIterable, Sendable {
    case yes, no, thanks, more

    var text: String {
        switch self {
        case .yes: String(localized: "Yes")
        case .no: String(localized: "No")
        case .thanks: String(localized: "Thanks")
        case .more: String(localized: "Tell me more")
        }
    }

    /// A question gets yes or no first; any other answer, thanks or more.
    static func suggestions(for answer: String) -> [QuickReply] {
        let clean = answer.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !clean.isEmpty else { return [] }
        let lastLine = clean.split(whereSeparator: \.isNewline).last.map(String.init) ?? clean
        return lastLine.trimmingCharacters(in: .whitespaces).hasSuffix("?") ? [.yes, .no, .more] : [.thanks, .more]
    }
}

/// The wire's ISO-8601 dates, without `NuoJSON`: the iPhone's widgets compile this file and not the app's coding.
private enum WatchWire {
    static func encoder() -> JSONEncoder {
        let encoder = JSONEncoder()
        encoder.dateEncodingStrategy = .custom { date, encoder in
            var container = encoder.singleValueContainer()
            try container.encode(ISO8601Wire.format(date))
        }
        return encoder
    }

    static func decoder() -> JSONDecoder {
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .custom { decoder in
            let container = try decoder.singleValueContainer()
            let text = try container.decode(String.self)
            guard let date = ISO8601Wire.parse(text) else {
                throw DecodingError.dataCorruptedError(in: container, debugDescription: "Invalid ISO-8601 date: \(text)")
            }
            return date
        }
        return decoder
    }
}
