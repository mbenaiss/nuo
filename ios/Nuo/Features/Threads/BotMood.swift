import Foundation

extension BotCharacter.Eyes {
    /// What the bot is doing across its conversations. One that waits for the user comes first: nothing goes on without them.
    init(statuses: [ThreadStatus.Kind], running: Bool, connected: Bool) {
        self = if statuses.contains(.waiting) {
            .asking
        } else if running || statuses.contains(.running) {
            .working
        } else if statuses.contains(.unread) {
            .done
        } else {
            connected ? .awake : .asleep
        }
    }
}

extension BotCharacter.Eyes {
    /// In a conversation on screen, only the turn under way counts.
    init(phase: TurnPhase?) {
        self = switch phase {
        case .waitingPermission?: .asking
        case .some: .working
        case nil: .awake
        }
    }
}

extension ThreadsStore {
    /// After that long without an answer, a question is no longer waiting for one. A permission always is.
    private static let questionLife: TimeInterval = 3 * 86400

    /// Conversations that go no further without the user, the most recent first.
    func waiting(botId: String? = nil) -> [Conversation] {
        conversations(botId: botId)
            .filter { waits($0) }
            .sorted { $0.updatedAt > $1.updatedAt }
    }

    func eyes(of bot: Bot, turns: TurnTracker, connected: Bool = true) -> BotCharacter.Eyes {
        let kinds = conversations(botId: bot.id).map { conversation in
            let kind = status(conversation).kind
            return kind == .waiting && !waits(conversation) ? .idle : kind
        }
        return BotCharacter.Eyes(statuses: kinds, running: turns.isRunning(bot), connected: connected)
    }

    private func waits(_ conversation: Conversation) -> Bool {
        switch status(conversation) {
        case .permission: true
        case .question: conversation.updatedAt.timeIntervalSinceNow > -Self.questionLife
        default: false
        }
    }
}
