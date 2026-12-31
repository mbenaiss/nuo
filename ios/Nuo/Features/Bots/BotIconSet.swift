import Foundation

/// What Settings › Bot Icons offers for every bot at once: the plain silhouettes, or one of the sets.
enum BotIconSet: Hashable, Sendable {
    case silhouettes
    case series(BotIcon.Series)

    static let all: [BotIconSet] = [.silhouettes] + BotIcon.Series.allCases.map(BotIconSet.series)

    /// The set all the bots share, nil when they are mixed.
    static func shared(by bots: [Bot]) -> BotIconSet? {
        let sets = Set(bots.map { bot in BotIcon(id: bot.config?.icon).map { BotIconSet.series($0.series) } ?? .silhouettes })
        return sets.count == 1 ? sets.first : nil
    }

    /// The character each bot gets, by bot id; empty for the silhouettes. A bot keeps the character it had in another set,
    /// else takes the one of its job. A set has seven characters: two bots share one only once the seven are taken.
    func cast(for bots: [Bot]) -> [String: BotIcon] {
        guard case let .series(series) = self else { return [:] }
        // Not in the order of the lists, which follows the last messages: the same bots must always get the same cast.
        let bots = bots.sorted { ($0.createdAt, $0.id) < ($1.createdAt, $1.id) }
        let roles = BotIcon.Role.allCases
        var cast: [String: BotIcon.Role] = [:]
        var uses: [BotIcon.Role: Int] = [:]
        func give(_ role: BotIcon.Role, to bot: Bot) {
            cast[bot.id] = role
            uses[role, default: 0] += 1
        }
        for bot in bots {
            if let role = BotIcon(id: bot.config?.icon)?.role, uses[role] == nil { give(role, to: bot) }
        }
        for bot in bots where cast[bot.id] == nil {
            if let role = bot.shape.role, uses[role] == nil { give(role, to: bot) }
        }
        for bot in bots where cast[bot.id] == nil {
            let fewest = roles.map { uses[$0] ?? 0 }.min() ?? 0
            give(roles.first { (uses[$0] ?? 0) == fewest } ?? .assistant, to: bot)
        }
        return cast.mapValues { BotIcon(series: series, role: $0) }
    }
}

private extension Bot {
    var shape: BotCharacter.Shape { BotCharacter(emoji: config?.emoji, color: nil, name: config?.name).shape }
}

extension BotCharacter.Shape {
    /// The character that does the same job in the sets.
    var role: BotIcon.Role? {
        switch self {
        case .fox: .assistant
        case .cloud: .travel
        case .kettlebell: .coach
        case .house: .home
        case .page: .notes
        case .pot: .cooking
        case .shirt: .stylist
        case .nut, .leaf, .heart, .bubble, .pebble, .flower: nil
        }
    }
}
