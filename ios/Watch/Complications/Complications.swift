import SwiftUI
import WidgetKit

// Deep links handled by the watch app's `onOpenURL`.
enum WatchDeepLink {
    static func bot(botId: String) -> URL { URL(string: "nuo://watch/bot?bot=\(botId)")! }
    static let home = URL(string: "nuo://watch/home")!
    static let reminders = URL(string: "nuo://watch/reminders")!
}

/// The mascot as one flat color: complications are tinted on most faces, where the full-color art would turn into a blob.
struct ComplicationMascot: View {
    var size: CGFloat = 30

    var body: some View {
        Image("MascotSilhouette")
            .resizable()
            .renderingMode(.template)
            .scaledToFit()
            .frame(width: size, height: size)
            .foregroundStyle(.white)
            .widgetAccentable()
            .accessibilityLabel("Nuo")
    }
}

/// A bot on a watch face: its silhouette, whatever icon it has in the app, since most faces tint their complications.
struct ComplicationBotShape: View {
    let emoji: String
    let color: String?
    let name: String
    var size: CGFloat = 26
    @Environment(\.widgetRenderingMode) private var renderingMode

    var body: some View {
        BotCharacterView(character: BotCharacter(emoji: emoji, color: color, name: name), size: size, cutsEyes: renderingMode != .fullColor)
            .widgetAccentable()
    }
}

// MARK: - Rectangular: last reply

struct ReplyEntry: TimelineEntry {
    let date: Date
    let reply: ComplicationReply?
}

struct LastReplyProvider: TimelineProvider {
    func placeholder(in context: Context) -> ReplyEntry {
        ReplyEntry(date: .now, reply: ComplicationReply(
            bot: ComplicationBot(id: "voyages", name: "Voyages", emoji: "✈️", color: "#E0EEFF"),
            text: String(localized: "AZ318 Monday: on time, gate B12."), at: .now))
    }

    func getSnapshot(in context: Context, completion: @escaping (ReplyEntry) -> Void) {
        completion(ReplyEntry(date: .now, reply: ComplicationStore.lastReply ?? placeholder(in: context).reply))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<ReplyEntry>) -> Void) {
        completion(Timeline(entries: [ReplyEntry(date: .now, reply: ComplicationStore.lastReply)], policy: .never))
    }

    func relevance() async -> WidgetRelevance<Void> {
        guard let at = ComplicationStore.lastReply?.at else { return WidgetRelevance([]) }
        let end = at.addingTimeInterval(SmartStackRelevance.replyWindow)
        guard end > .now else { return WidgetRelevance([]) }
        return WidgetRelevance([WidgetRelevanceAttribute(context: .date(interval: DateInterval(start: at, end: end), kind: .informational))])
    }
}

struct LastReplyComplication: Widget {
    nonisolated static let kind = AppIdentity.local(.watchLastReplyKind)

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: Self.kind, provider: LastReplyProvider()) { entry in
            LastReplyView(entry: entry)
                .containerBackground(.fill.tertiary, for: .widget)
                .widgetURL(entry.reply.map { WatchDeepLink.bot(botId: $0.bot.id) } ?? WatchDeepLink.home)
        }
        .configurationDisplayName("Latest reply")
        .description("A bot's latest reply.")
        .supportedFamilies([.accessoryRectangular, .accessoryCircular, .accessoryCorner, .accessoryInline])
    }
}

struct LastReplyView: View {
    @Environment(\.widgetFamily) private var family
    let entry: ReplyEntry

    private var text: String { entry.reply?.text ?? String(localized: "No reply yet") }

    var body: some View {
        switch family {
        case .accessoryInline:
            Text("\(entry.reply?.bot.emoji ?? "💬") \(text)")
        case .accessoryCorner:
            shape(size: 26).widgetLabel { Text(text) }
        case .accessoryCircular:
            ZStack {
                AccessoryWidgetBackground()
                if let reply = entry.reply {
                    VStack(spacing: 1) {
                        shape(size: 24)
                        Text(reply.at, style: .relative)
                            .font(.system(size: 9, weight: .semibold).monospacedDigit())
                            .multilineTextAlignment(.center)
                            .lineLimit(1)
                            .minimumScaleFactor(0.6)
                            .widgetAccentable()
                    }
                } else {
                    ComplicationMascot(size: 28)
                }
            }
        default:
            rectangular
        }
    }

    @ViewBuilder private func shape(size: CGFloat) -> some View {
        if let bot = entry.reply?.bot {
            ComplicationBotShape(emoji: bot.emoji, color: bot.color, name: bot.name, size: size)
        } else {
            ComplicationMascot(size: size)
        }
    }

    private var rectangular: some View {
        VStack(alignment: .leading, spacing: 1) {
            HStack(spacing: 4) {
                shape(size: 18)
                Text(entry.reply?.bot.name ?? "Nuo")
                    .font(.headline)
                    .widgetAccentable()
                Spacer(minLength: 0)
                if let at = entry.reply?.at {
                    Text(at, style: .relative)
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                        .lineLimit(1)
                        .frame(maxWidth: 44, alignment: .trailing)
                }
            }
            Text(text)
                .font(.caption)
                .lineLimit(2)
                .foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}
