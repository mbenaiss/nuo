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
        // The fitness server is the one kept: it marks the Coach, which records workouts on the watch.
        light.toolServers = config.toolServers.filter { $0 == Bot.fitnessServer }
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

/// How high the watch's Smart Stack puts a card: the system orders cards by these scores, for the given duration.
enum SmartStackRelevance {
    struct Score: Equatable {
        var score: Float
        var duration: TimeInterval
    }

    static let eventLead: TimeInterval = 30 * 60
    static let soonWindow: TimeInterval = 3 * 3600
    static let reminderWindow: TimeInterval = 3600
    static let overdueWindow: TimeInterval = 2 * 3600
    static let replyWindow: TimeInterval = 30 * 60

    /// The next event: on top from half an hour before it starts until it ends, raised in the hours before.
    static func agenda(start: Date?, end: Date?, now: Date) -> Score? {
        guard let start else { return nil }
        let end = max(end ?? start, start.addingTimeInterval(1))
        if now >= start.addingTimeInterval(-eventLead), now < end {
            return Score(score: 100, duration: end.timeIntervalSince(now))
        }
        guard start > now else { return nil }
        let raiseAt = start.addingTimeInterval(-eventLead)
        if start.timeIntervalSince(now) <= soonWindow { return Score(score: 40, duration: raiseAt.timeIntervalSince(now)) }
        return Score(score: 5, duration: start.addingTimeInterval(-soonWindow).timeIntervalSince(now))
    }

    /// Reminders: up when one has just fallen due or is due within the hour. One forgotten for days must not hold the top of the stack.
    static func reminders(dueDates: [Date], now: Date) -> Score? {
        if let late = dueDates.filter({ $0 <= now && now.timeIntervalSince($0) < overdueWindow }).min() {
            return Score(score: 80, duration: late.addingTimeInterval(overdueWindow).timeIntervalSince(now))
        }
        guard let next = dueDates.filter({ $0 > now }).min(), next.timeIntervalSince(now) <= reminderWindow else { return nil }
        return Score(score: 60, duration: next.timeIntervalSince(now))
    }

    /// A reply just in: near the top for half an hour.
    static func lastReply(at: Date?, now: Date) -> Score? {
        guard let at else { return nil }
        let elapsed = now.timeIntervalSince(at)
        guard elapsed >= 0, elapsed < replyWindow else { return nil }
        return Score(score: 70, duration: replyWindow - elapsed)
    }

    /// Scores are computed per timeline entry, so the timeline needs an entry wherever a score changes.
    static func agendaPoints(starts: [Date], now: Date) -> [Date] {
        starts.flatMap { [$0.addingTimeInterval(-soonWindow), $0.addingTimeInterval(-eventLead)] }.filter { $0 > now }
    }

    static func reminderPoints(dueDates: [Date], now: Date) -> [Date] {
        dueDates.flatMap { [$0.addingTimeInterval(-reminderWindow), $0.addingTimeInterval(overdueWindow)] }.filter { $0 > now }
    }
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

/// A pill under the conversation: one tap sends `text`, no confirmation, since typing on the watch is the slow part.
struct WatchSuggestion: Hashable, Sendable {
    enum Kind: Hashable, Sendable {
        /// A bot's command: shows its name, sends `/name`.
        case command
        /// Something already asked of this bot from the watch.
        case recent
        /// A choice the bot itself offered in its question card.
        case choice
        case reply
    }

    var label: String
    var text: String
    var kind: Kind

    init(_ text: String, label: String? = nil, kind: Kind = .reply) {
        self.text = text
        self.label = label ?? text
        self.kind = kind
    }

    /// A command as a button: its name without the slash, capitalized.
    static func command(_ name: String) -> WatchSuggestion {
        WatchSuggestion("/\(name)", label: commandLabel(name), kind: .command)
    }

    static func commandLabel(_ name: String) -> String {
        name.prefix(1).uppercased() + name.dropFirst()
    }
}

/// A question card of the answer, as far as the pills need it.
struct OfferedQuestion: Hashable, Sendable {
    var options: [String]
    var multiple: Bool
}

enum WatchSuggestions {
    static let limit = 4
    /// Pills up to this many characters share a row; longer ones get a row of their own.
    static let pairable = 14
    static let recentLimit = 3
    static let recentLength = 80

    /// After an answer: the choices of its one question card, else yes or no to a question, else thanks or more.
    /// Several questions, or one taking several choices, need a full answer: one tap would answer only part of it.
    static func afterAnswer(_ answer: String, questions: [OfferedQuestion]) -> [WatchSuggestion] {
        if let only = questions.first, questions.count == 1, !only.multiple {
            return unique(only.options).prefix(limit).map { WatchSuggestion($0, kind: .choice) }
        }
        guard questions.isEmpty else { return [] }
        return QuickReply.suggestions(for: answer).map { WatchSuggestion($0.text) }
    }

    /// Before the first message: the bot's commands that need no words, then what was last asked of it from the watch.
    static func starters(commands: [String], recent: [String]) -> [WatchSuggestion] {
        let runs = unique(commands).prefix(2).map(WatchSuggestion.command)
        return Array((runs + unique(recent).map { WatchSuggestion($0, kind: .recent) }).prefix(limit))
    }

    /// The latest asks first, without commands, repeats or long dictations nobody would send twice.
    static func remember(_ text: String, in recent: [String]) -> [String] {
        let clean = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !clean.isEmpty, !clean.hasPrefix("/"), clean.count <= recentLength else { return recent }
        return Array(([clean] + recent.filter { $0.compare(clean, options: [.caseInsensitive, .diacriticInsensitive]) != .orderedSame }).prefix(recentLimit))
    }

    /// Half a small watch is narrower than "Dis-m'en plus": several words may take two lines, one word shrinks instead
    /// of breaking in the middle.
    static func lineLimit(_ label: String) -> Int { label.contains(" ") ? 2 : 1 }

    /// Two short pills side by side, a long one alone.
    static func rows(_ suggestions: [WatchSuggestion]) -> [[WatchSuggestion]] {
        var rows: [[WatchSuggestion]] = []
        var index = 0
        while index < suggestions.count {
            let pill = suggestions[index]
            if index + 1 < suggestions.count, pill.label.count <= pairable, suggestions[index + 1].label.count <= pairable {
                rows.append([pill, suggestions[index + 1]])
                index += 2
            } else {
                rows.append([pill])
                index += 1
            }
        }
        return rows
    }

    private static func unique(_ texts: [String]) -> [String] {
        var seen: [String] = []
        for text in texts.map({ $0.trimmingCharacters(in: .whitespacesAndNewlines) }) where !text.isEmpty {
            if !seen.contains(where: { $0.compare(text, options: [.caseInsensitive, .diacriticInsensitive]) == .orderedSame }) { seen.append(text) }
        }
        return seen
    }
}

extension Bot {
    static let fitnessServer = "fitness"

    /// The bot that coaches workouts: the watch offers to record one from its screen.
    var isFitnessCoach: Bool { config?.toolServers.contains(Self.fitnessServer) ?? false }
}
