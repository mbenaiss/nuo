import SwiftUI

struct ConversationView: View {
    @State private var model: ConversationModel
    @State private var sentInitial = false
    @State private var listening = false
    private let initialPrompt: String?
    private let delivery: AskCenter.Delivery?
    @Environment(Speaker.self) private var speaker
    @Environment(WatchSession.self) private var session
    private var ask: AskCenter { AskCenter.shared }

    init(model: ConversationModel, initialPrompt: String?, delivery: AskCenter.Delivery? = nil) {
        _model = State(initialValue: model)
        self.initialPrompt = initialPrompt
        self.delivery = delivery
    }

    var body: some View {
        ScrollViewReader { proxy in
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 10) {
                    if model.isLoading {
                        ProgressView().frame(maxWidth: .infinity)
                    }
                    ForEach(model.messages.withoutTaskPrompts) { message in
                        MessageView(message: message)
                            .id(message.id)
                    }
                    if let live = model.live {
                        LiveTurnView(turn: live)
                            .id("live")
                    }
                    if let confirmation = model.confirmation {
                        ConfirmationCard(
                            title: confirmation.title, confirmLabel: confirmation.confirm.map { $0.name.isEmpty ? String(localized: "Confirm") : $0.name },
                            cancelLabel: confirmation.cancel.map { $0.name.isEmpty ? String(localized: "Cancel") : $0.name }, busy: model.isAnswering,
                            onConfirm: { if let option = confirmation.confirm { model.answer(option) } },
                            onCancel: { if let option = confirmation.cancel { model.answer(option) } })
                            .id("confirmation")
                    }
                    if let latency = model.latency, !model.isRunning {
                        LatencyRow(seconds: latency)
                    }
                    if let error = model.error {
                        Label(error, systemImage: "exclamationmark.triangle.fill")
                            .font(.watchDetail)
                            .foregroundStyle(Color.accent)
                    }
                    if let notice = model.notice {
                        Label(notice, systemImage: "lock.iphone")
                            .font(.watchDetail)
                            .foregroundStyle(.secondary)
                    }
                    if listening, ask.isListening {
                        ListeningPanel(targetName: model.bot.displayName, level: ask.level, seconds: ask.seconds, capped: ask.phase == .capped,
                                       onSend: sendSpoken, onCancel: { ask.cancel(); listening = false })
                            .id("composer")
                    } else if ask.phase == .sending, listening {
                        HStack(spacing: 8) {
                            ProgressView().frame(width: 18)
                            Text("Transcribing…").font(.watchDetail).foregroundStyle(.secondary)
                        }
                        .id("composer")
                    } else if !model.isRunning {
                        if ask.phase == .queued, listening {
                            PendingAskRow(label: String(localized: "Waiting for iPhone"), detail: ask.queuedReason ?? String(localized: "Your request goes as soon as it answers."), waiting: true)
                        }
                        if case let .failed(message) = ask.phase, listening {
                            Label(message, systemImage: "exclamationmark.triangle.fill")
                                .font(.watchDetail)
                                .foregroundStyle(Color.accent)
                        }
                        if model.confirmation == nil, !listening, !suggestions.isEmpty {
                            SuggestionPills(suggestions: suggestions) { typed($0.text, remember: false) }
                                .id("suggestions")
                        }
                        Color.clear.frame(height: 1).id("composer")
                    }
                }
                .padding(.horizontal, 2)
            }
            .watchBar { if showsReplyBar { replyBar } }
            .simultaneousGesture(TapGesture().onEnded { speaker.stop() })
            .onChange(of: model.messages.count) { _, _ in scrollToEnd(proxy) }
            .onChange(of: model.live?.text) { _, _ in scrollToEnd(proxy) }
            .onChange(of: model.live == nil) { _, _ in scrollToEnd(proxy) }
            .onChange(of: model.confirmation) { _, confirmation in
                if confirmation != nil { withAnimation { proxy.scrollTo("confirmation", anchor: .bottom) } }
            }
        }
        .navigationTitle {
            HStack(spacing: 4) {
                WatchBotAvatar(bot: model.bot, eyes: eyes, size: 22)
                Text(model.bot.displayName).foregroundStyle(.white)
            }
        }
        .toolbar {
            if speaker.isSpeaking {
                ToolbarItem(placement: .topBarTrailing) {
                    Button { speaker.stop() } label: { Image(systemName: "speaker.slash.fill") }
                        .accessibilityLabel("Stop reading aloud")
                }
            }
        }
        .task {
            if !sentInitial, let delivery {
                sentInitial = true
                model.follow(delivery)
                return
            }
            await model.load()
            if !sentInitial, let initialPrompt {
                sentInitial = true
                model.send(initialPrompt)
            }
        }
        .onDisappear {
            speaker.stop()
            if listening, ask.isListening { ask.cancel() }
            ask.resetPhase()
        }
        .onChange(of: ask.arrived) { _, delivery in
            // A request sent as a file from this conversation: its answer is followed here once the iPhone says where.
            guard let delivery, listening, delivery.conversationId == model.conversationId || model.conversationId == nil else { return }
            ask.consumeArrived()
            listening = false
            model.follow(delivery)
        }
    }

    private var eyes: BotCharacter.Eyes {
        model.confirmation != nil ? .asking : model.isRunning ? .working : .awake
    }

    /// Nothing to answer with while the bot works, waits for a yes, or listens.
    private var showsReplyBar: Bool {
        guard !model.isRunning, model.confirmation == nil else { return false }
        return !(listening && (ask.isListening || ask.phase == .sending))
    }

    /// The reply stays under the thumb however long the answer is.
    private var replyBar: some View {
        HStack(spacing: 6) {
            if usesNuoVoice {
                VoiceButton(size: 44) {
                    listening = true
                    Task { await ask.listen(botId: model.bot.id, conversationId: model.conversationId) }
                }
                .accessibilityLabel("Reply to \(model.bot.displayName)")
                MicButton(prompt: String(localized: "Write to \(model.bot.displayName)"), size: 44, symbol: "keyboard", prominent: false) { typed($0) }
            } else {
                // iPhone out of reach, a bot the watch may reach: the watch's own dictation, straight to the gateway.
                MicButton(prompt: String(localized: "Reply to \(model.bot.displayName)"), size: 44) { typed($0) }
            }
        }
        .frame(maxWidth: .infinity)
    }

    /// A new conversation: the bot's commands and the last asks. Under a finished answer: the choices it offered, or
    /// quick replies. Never under a question still waiting for its reply.
    private var suggestions: [WatchSuggestion] {
        if model.messages.isEmpty, model.live == nil, !model.isLoading {
            let commands = model.bot.quickCommands.filter { !$0.needsArguments }.map(\.name)
            return WatchSuggestions.starters(commands: commands, recent: RecentAsks.list(botId: model.bot.id))
        }
        guard let last = model.messages.last, last.role == .assistant, last.stopReason == .endTurn else { return [] }
        return WatchSuggestions.afterAnswer(last.text, questions: MessageContent.offeredQuestions(last.text))
    }

    /// Nuo's transcription through the iPhone when it is in reach, and always for the bots only the iPhone may reach.
    private var usesNuoVoice: Bool { ask.phoneReachable || model.bot.needsPhone || session.isDemo }

    private func sendSpoken() {
        Task {
            if let delivery = await ask.finish() {
                listening = false
                model.follow(delivery)
            }
        }
    }

    /// The keyboard: straight to the gateway when the watch may reach the bot, else through the iPhone's queue.
    private func typed(_ text: String, remember: Bool = true) {
        if model.bot.needsPhone, !ask.phoneReachable, !session.isDemo {
            if remember { RecentAsks.record(text, botId: model.bot.id) }
            ask.queueTyped(text, botId: model.bot.id, conversationId: model.conversationId)
            listening = true
        } else {
            model.send(text, remember: remember)
        }
    }

    /// While streaming, follow the answer; once done, show the last exchange from its question so the
    /// work summary and the start of the answer are on screen.
    private func scrollToEnd(_ proxy: ScrollViewProxy) {
        if model.live != nil {
            withAnimation(.easeOut(duration: 0.2)) { proxy.scrollTo("live", anchor: .bottom) }
        } else if WatchDemoDirector.scrollsToEnd {
            proxy.scrollTo("composer", anchor: UnitPoint(x: 0.5, y: 1.6))
        } else if let question = model.messages.last(where: { $0.role == .user }) ?? model.messages.last {
            withAnimation(.easeOut(duration: 0.2)) { proxy.scrollTo(question.id, anchor: .top) }
        }
    }
}

/// Pills to tap instead of typing: two short ones per row, a long one alone, each sent in one tap.
struct SuggestionPills: View {
    let suggestions: [WatchSuggestion]
    let onSend: (WatchSuggestion) -> Void

    var body: some View {
        VStack(spacing: 6) {
            ForEach(Array(WatchSuggestions.rows(suggestions).enumerated()), id: \.offset) { _, row in
                HStack(spacing: 6) {
                    ForEach(row, id: \.self) { pill in
                        Button { onSend(pill) } label: {
                            PillLabel(label: pill.label, kind: pill.kind)
                        }
                        .buttonStyle(PillPressStyle())
                        .accessibilityHint("Sends this reply")
                    }
                }
            }
        }
    }
}

/// One look for every pill: commands lead with a bolt, last asks with a clock.
struct PillLabel: View {
    let label: String
    let kind: WatchSuggestion.Kind
    var needsInput = false

    var body: some View {
        HStack(spacing: 4) {
            if let symbol {
                Image(systemName: symbol)
                    .font(.watchDetail)
                    .foregroundStyle(.secondary)
            }
            Text(label)
                .font(.watchTitle)
                .foregroundStyle(.white)
                .lineLimit(label.count <= WatchSuggestions.pairable ? 1 : 2)
                .multilineTextAlignment(.center)
                .minimumScaleFactor(0.75)
            if needsInput {
                Image(systemName: "ellipsis")
                    .font(.watchDetail)
                    .foregroundStyle(.secondary)
            }
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 4)
        .frame(maxWidth: .infinity, minHeight: 44)
        .background(Color.surface2, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
    }

    private var symbol: String? {
        switch kind {
        case .command: "bolt.fill"
        case .recent: "clock.arrow.circlepath"
        case .choice, .reply: nil
        }
    }
}

struct LiveTurnView: View {
    let turn: ConversationModel.LiveTurn

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            if turn.showsPrompt {
                HStack {
                    Spacer(minLength: 24)
                    Text(turn.prompt).userBubble()
                }
            }
            if let tool = turn.currentTool {
                WorkRow(label: tool)
            }
            if turn.text.isEmpty {
                HStack(spacing: 8) {
                    PulsingDots()
                    Text(turn.steps > 0 ? String(localized: "Working…") : String(localized: "Thinking…"))
                        .font(.watchDetail)
                        .foregroundStyle(.secondary)
                }
            } else {
                AssistantContent(text: turn.text, streaming: true)
                PulsingDots()
            }
        }
    }
}
