import SwiftUI

struct WatchBotAvatar: View {
    let bot: Bot
    var eyes = BotCharacter.Eyes.awake
    var size: CGFloat = 32

    var body: some View {
        BotCharacterView(character: BotCharacter(emoji: bot.config?.emoji, color: bot.config?.color, name: bot.config?.name, icon: bot.config?.icon), eyes: eyes, size: size)
    }
}

struct RecentRow: View {
    let bot: Bot
    let conversation: Conversation

    var body: some View {
        HStack(spacing: 8) {
            WatchBotAvatar(bot: bot)
            VStack(alignment: .leading, spacing: 0) {
                Text(conversation.title)
                    .font(.watchTitle)
                    .lineLimit(1)
                Text(conversation.updatedAt, format: .relative(presentation: .named))
                    .font(.watchDetail)
                    .foregroundStyle(.secondary)
            }
        }
    }
}

struct BotRow: View {
    let bot: Bot
    /// The bot the watch's button speaks to.
    let isButton: Bool

    private var isWorking: Bool { (bot.activeTurns ?? 0) > 0 }

    var body: some View {
        HStack(spacing: 8) {
            WatchBotAvatar(bot: bot, eyes: isWorking ? .working : .awake)
            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: 4) {
                    Text(bot.displayName)
                        .font(.watchTitle)
                        .lineLimit(1)
                    if isButton {
                        Image(systemName: "mic.fill")
                            .font(.watchDetail)
                            .foregroundStyle(.secondary)
                            .accessibilityLabel("Button")
                    }
                }
                if let detail = isWorking ? String(localized: "Working…") : bot.lastMessagePreview, !detail.isEmpty {
                    Text(detail)
                        .font(.watchDetail)
                        .foregroundStyle(.secondary)
                        .lineLimit(1)
                }
            }
            Spacer(minLength: 0)
        }
    }
}

extension Bot {
    var displayName: String { config?.name ?? "Bot" }
    var emoji: String { config?.emoji ?? "🤖" }

    /// Slash commands that run on the gateway (tool or prompt), the only ones that make sense on the watch.
    var quickCommands: [BotCommand] {
        (config?.commands ?? []).filter { ["tool", "prompt"].contains($0.action.type) }
    }
}

extension BotCommand {
    /// True when the command cannot run without words after it (`<vol>` vs optional `[jj/mm]`).
    var needsArguments: Bool { args?.contains("<") ?? false }
}
