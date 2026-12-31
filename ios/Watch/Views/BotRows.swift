import SwiftUI

struct WatchBotAvatar: View {
    let bot: Bot
    var eyes = BotCharacter.Eyes.awake
    var size: CGFloat = 28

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
                    .font(.footnote.weight(.semibold))
                    .lineLimit(1)
                Text(conversation.updatedAt, format: .relative(presentation: .named))
                    .font(.caption2)
                    .foregroundStyle(.secondary)
            }
        }
    }
}

struct BotRow: View {
    let bot: Bot
    /// The bot the watch's button speaks to.
    let isButton: Bool

    var body: some View {
        HStack(spacing: 8) {
            WatchBotAvatar(bot: bot, eyes: (bot.activeTurns ?? 0) > 0 ? .working : .awake)
            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: 4) {
                    Text(bot.displayName)
                        .font(.footnote.weight(.semibold))
                        .lineLimit(1)
                    if isButton {
                        Image(systemName: "mic.fill")
                            .font(.system(size: 9, weight: .bold))
                            .foregroundStyle(Color.accent)
                            .accessibilityLabel("Button")
                    }
                }
                if let preview = bot.lastMessagePreview, !preview.isEmpty {
                    Text(preview)
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                        .lineLimit(1)
                }
            }
            Spacer(minLength: 0)
            if (bot.activeTurns ?? 0) > 0 {
                Circle()
                    .fill(Color.good)
                    .frame(width: 6, height: 6)
                    .accessibilityLabel("Working")
            }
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
