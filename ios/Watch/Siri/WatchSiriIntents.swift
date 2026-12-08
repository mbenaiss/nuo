import AppIntents
import WidgetKit

// Siri on the watch, without opening the app: ask a bot and hear its answer, hear the latest reply, open the reminders.
// App only: they reach the gateway with the watch's token, or the iPhone through `AskCenter`.

/// A question to a bot, answered by Siri when the bot is quick, otherwise left in Nuo.
struct AskWatchBotIntent: AppIntent {
    static let title: LocalizedStringResource = "Ask a Bot"
    static let description = IntentDescription("Asks a bot a question and reads its answer, without opening Nuo.")

    /// Past this, Siri gives up on the answer: it still lands in Nuo.
    static let answerWait: TimeInterval = 20

    @Parameter(title: "Bot", requestValueDialog: "Which bot?")
    var bot: WatchBotEntity

    @Parameter(title: "Question", requestValueDialog: "What should I ask?")
    var question: String

    static var parameterSummary: some ParameterSummary {
        Summary("Ask \(\.$bot) \(\.$question)")
    }

    init() {}

    init(bot: WatchBotEntity, question: String) {
        self.bot = bot
        self.question = question
    }

    @MainActor
    func perform() async throws -> some IntentResult & ProvidesDialog {
        let text = question.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { throw $question.needsValueError("What should I ask?") }
        guard let credentials = WatchKeychain.credentials else {
            return .result(dialog: "Open Nuo on the watch to pair it first.")
        }
        let stored = ComplicationStore.bots.first { $0.id == bot.id }
        if stored?.needsPhone == true { return .result(dialog: viaPhone(text)) }
        let client = WatchClient(baseURL: credentials.gatewayURL, token: credentials.token)
        let conversation: Conversation
        do {
            conversation = try await client.createConversation(botId: bot.id)
            try await client.prompt(conversationId: conversation.id, text: text)
        } catch {
            return .result(dialog: viaPhone(text))
        }
        guard let answer = await Self.answer(client, conversationId: conversation.id) else {
            return .result(dialog: "\(bot.name) is on it: the answer will be in Nuo.")
        }
        let spoken = MessageContent.spokenText(answer)
        if let stored { ComplicationStore.saveLastReply(bot: stored, text: spoken) }
        return .result(dialog: "\(spoken)")
    }

    /// Out of the watch token's reach, or the gateway out of the watch's: the iPhone sends it, like a typed request.
    @MainActor
    private func viaPhone(_ text: String) -> IntentDialog {
        AskCenter.shared.queueTyped(text, botId: bot.id, conversationId: nil)
        return "Sent to \(bot.name) through your iPhone: the answer will be in Nuo."
    }

    private static func answer(_ client: WatchClient, conversationId: String) async -> String? {
        let deadline = Date().addingTimeInterval(answerWait)
        var unchanged = 0
        while Date() < deadline, !Task.isCancelled {
            try? await Task.sleep(for: .seconds(min(AnswerPolling.delay(unchanged: unchanged, liveFeed: false), deadline.timeIntervalSinceNow)))
            unchanged += 1
            guard let messages = try? await client.messages(conversationId: conversationId),
                  let reply = messages.last(where: { $0.role == .assistant }) else { continue }
            if reply.stopReason != nil { return reply.text.isEmpty ? nil : reply.text }
        }
        return nil
    }
}

/// Reads the last reply a bot sent to the watch.
struct LatestReplyIntent: AppIntent {
    static let title: LocalizedStringResource = "Latest Reply"
    static let description = IntentDescription("Reads the last answer a bot gave on the watch.")

    func perform() async throws -> some IntentResult & ProvidesDialog {
        guard let reply = ComplicationStore.lastReply else { return .result(dialog: "No reply yet.") }
        return .result(dialog: "\(reply.bot.name): \(reply.text)")
    }
}

/// Opens today's reminders, ready to tick off.
struct OpenWatchRemindersIntent: AppIntent {
    static let title: LocalizedStringResource = "Open Reminders"
    static let description = IntentDescription("Opens today's reminders on the watch.")
    static let supportedModes: IntentModes = .foreground

    @MainActor
    func perform() async throws -> some IntentResult {
        WatchRouter.shared.openReminders()
        return .result()
    }
}
