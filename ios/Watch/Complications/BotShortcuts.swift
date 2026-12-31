import AppIntents
import SwiftUI
import WidgetKit

// One bot in one gesture: Siri, a complication and a Control Center button per bot. Compiled in the app and in the
// widget extension; the bots come from the snapshot the app keeps in the app group, so no extension asks the gateway.

/// A bot, as the watch's Siri, complications and controls list it.
struct WatchBotEntity: AppEntity {
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Bot"
    static let defaultQuery = WatchBotQuery()

    let id: String
    let name: String
    let emoji: String
    /// For its silhouette on a watch face.
    let color: String?

    init(id: String, name: String, emoji: String, color: String? = nil) {
        self.id = id
        self.name = name
        self.emoji = emoji
        self.color = color
    }

    init(_ bot: ComplicationBot) {
        self.init(id: bot.id, name: bot.name, emoji: bot.emoji, color: bot.color)
    }

    var displayRepresentation: DisplayRepresentation { DisplayRepresentation(title: "\(emoji) \(name)") }
}

struct WatchBotQuery: EntityStringQuery {
    func entities(for identifiers: [WatchBotEntity.ID]) async throws -> [WatchBotEntity] {
        ComplicationStore.bots.filter { identifiers.contains($0.id) }.map(WatchBotEntity.init)
    }

    func entities(matching string: String) async throws -> [WatchBotEntity] {
        ComplicationStore.bots.filter { $0.name.localizedStandardContains(string) }.map(WatchBotEntity.init)
    }

    func suggestedEntities() async throws -> [WatchBotEntity] {
        ComplicationStore.bots.map(WatchBotEntity.init)
    }
}

/// Opens a bot's screen on the watch, its microphone at hand.
struct OpenWatchBotIntent: AppIntent {
    static let title: LocalizedStringResource = "Talk to a Bot"
    static let description = IntentDescription("Opens a bot on the watch, ready to listen.")
    static let supportedModes: IntentModes = .foreground

    @Parameter(title: "Bot")
    var bot: WatchBotEntity

    init() {}

    init(bot: WatchBotEntity) {
        self.bot = bot
    }

    @MainActor
    func perform() async throws -> some IntentResult {
        #if !NUO_WATCH_WIDGETS
        WatchRouter.shared.open(botId: bot.id)
        #endif
        return .result()
    }
}

// MARK: - Complication

/// The bot a complication or a control stands for; watchOS offers one ready-made choice per bot.
struct BotChoiceIntent: WidgetConfigurationIntent, ControlConfigurationIntent {
    static let title: LocalizedStringResource = "Bot"
    static let description = IntentDescription("The bot to open.")

    @Parameter(title: "Bot")
    var bot: WatchBotEntity?

    init() {}

    init(bot: WatchBotEntity) {
        self.bot = bot
    }

    // Both protocols bring a default `perform()`: one has to be named.
    func perform() async throws -> some IntentResult { .result() }
}

struct BotEntry: TimelineEntry {
    let date: Date
    let bot: WatchBotEntity?
}

struct BotComplicationProvider: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> BotEntry {
        BotEntry(date: .now, bot: WatchBotEntity(id: "coach", name: "Coach", emoji: "🏃"))
    }

    func snapshot(for configuration: BotChoiceIntent, in context: Context) async -> BotEntry {
        BotEntry(date: .now, bot: configuration.bot ?? placeholder(in: context).bot)
    }

    func timeline(for configuration: BotChoiceIntent, in context: Context) async -> Timeline<BotEntry> {
        Timeline(entries: [BotEntry(date: .now, bot: configuration.bot)], policy: .never)
    }

    /// The watch face's editor lists these: one per bot the app last saw.
    /// The description is verbatim: an interpolated literal is a localized key with arguments, on which WidgetKit
    /// stops the extension, and with it every complication.
    func recommendations() -> [AppIntentRecommendation<BotChoiceIntent>] {
        ComplicationStore.bots.map { bot in
            AppIntentRecommendation(intent: BotChoiceIntent(bot: WatchBotEntity(bot)), description: Text(verbatim: "\(bot.emoji) \(bot.name)"))
        }
    }
}

struct BotComplication: Widget {
    nonisolated static let kind = AppIdentity.local(.watchBotKind)

    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: Self.kind, intent: BotChoiceIntent.self, provider: BotComplicationProvider()) { entry in
            BotComplicationView(bot: entry.bot)
                .containerBackground(.fill.tertiary, for: .widget)
                .widgetURL(entry.bot.map { WatchDeepLink.bot(botId: $0.id) } ?? WatchDeepLink.home)
        }
        .configurationDisplayName("Talk to a Bot")
        .description("Opens a bot on the watch, ready to listen.")
        .supportedFamilies([.accessoryCircular, .accessoryCorner, .accessoryInline])
    }
}

struct BotComplicationView: View {
    let bot: WatchBotEntity?
    @Environment(\.widgetFamily) private var family

    var body: some View {
        let name = bot?.name ?? "Nuo"
        switch family {
        case .accessoryInline:
            Text("\(bot?.emoji ?? "🤖") \(name)")
        case .accessoryCorner:
            shape(size: 28).widgetLabel { Text(name) }
        default:
            ZStack {
                AccessoryWidgetBackground()
                shape(size: 32)
            }
            .accessibilityLabel(name)
        }
    }

    @ViewBuilder private func shape(size: CGFloat) -> some View {
        if let bot {
            ComplicationBotShape(emoji: bot.emoji, color: bot.color, name: bot.name, size: size)
        } else {
            ComplicationMascot(size: size)
        }
    }
}

// MARK: - Control Center

struct BotControlProvider: AppIntentControlValueProvider {
    func previewValue(configuration: BotChoiceIntent) -> WatchBotEntity? { configuration.bot }
    func currentValue(configuration: BotChoiceIntent) async throws -> WatchBotEntity? { configuration.bot }
}

struct BotControl: ControlWidget {
    var body: some ControlWidgetConfiguration {
        AppIntentControlConfiguration(kind: AppIdentity.local(.watchBotControlKind), provider: BotControlProvider()) { bot in
            ControlWidgetButton(action: OpenWatchBotIntent(bot: bot ?? WatchBotEntity(id: "", name: "Nuo", emoji: "🤖"))) {
                Label(bot.map { "\($0.emoji) \($0.name)" } ?? String(localized: "Talk to a Bot"), systemImage: "bubble.left.fill")
            }
        }
        .displayName("Talk to a Bot")
        .description("Opens a bot on the watch, ready to listen.")
        .promptsForUserConfiguration()
    }
}
