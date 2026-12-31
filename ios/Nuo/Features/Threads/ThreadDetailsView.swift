import SwiftUI

/// All there is to know about a conversation: where it is, where it works, with what, since when.
struct ThreadDetailsView: View {
    let conversationId: String
    /// What the list held when it opened: the search may find one that is in no list loaded here.
    let opened: Conversation
    @Environment(SessionStore.self) private var session
    @Environment(BotsStore.self) private var bots
    @Environment(\.dismiss) private var dismiss
    @State private var stats: ConversationStats?
    @State private var title = TitleDraft()
    @FocusState private var editsTitle: Bool
    #if os(macOS)
    /// The Mac focuses the first field of a sheet that opens: typing would rename the conversation.
    @State private var takesFocus = false
    #endif

    private var conversation: Conversation { ThreadsStore.shared.conversation(id: conversationId) ?? opened }
    private var bot: Bot? { bots.bot(id: conversation.botId) }
    private var config: BotConfig? { conversation.useDraft ? (bot?.draft ?? bot?.config) : bot?.config }

    var body: some View {
        NavigationStack {
            Form {
                Group {
                    Section {
                        if conversation.keepsThreads {
                            TextField("Title", text: $title.text, prompt: Text("Title"), axis: .vertical)
                                .labelsHidden()
                                .font(.title3.weight(.semibold))
                                .focused($editsTitle)
                                #if os(macOS)
                                .disabled(!takesFocus)
                                #endif
                                .onSubmit(rename)
                                .onChange(of: editsTitle) { _, editing in if !editing { rename() } }
                                // On the iPhone, Return goes to a new line in a field that grows.
                                .onChange(of: title.text) { _, new in if new.contains("\n") { editsTitle = false } }
                        } else {
                            Text(conversation.title).font(.title3.weight(.semibold)).textSelection(.enabled)
                        }
                        row("Status") { ThreadStatusLabel(status: status) }
                        if let turn = session.turns.badge(for: conversation) {
                            row("Running for") { Text(turn.startedAt, style: .timer).monospacedDigit() }
                        }
                        if case let .failed(reason?) = status { Text(reason).font(.callout).foregroundStyle(Color.text2).textSelection(.enabled) }
                        if let waiting = conversation.waiting, waiting > 0 { row("Messages waiting") { Text(waiting, format: .number) } }
                    }
                    Section("Where It Works") {
                        row("Bot") {
                            HStack(spacing: 6) {
                                BotAvatar(config: bot?.config, size: 22)
                                Text(bot?.config?.name ?? String(localized: "Bot"))
                            }
                        }
                        if ProjectsStore.shared.supported, conversation.keepsThreads {
                            row("Project") {
                                Menu {
                                    ProjectChoices(selection: Binding { conversation.projectId } set: { id in
                                        Task { await ThreadsStore.shared.move(conversation, to: id) }
                                    })
                                } label: {
                                    Text(ProjectsStore.shared.project(conversation.projectId)?.name ?? String(localized: "No project"))
                                }
                                .fixedSize()
                            }
                        }
                        if let folder {
                            row(folder.kind.title) { Text(folder.name) }
                            Text(folder.path).font(.footnote.monospaced()).foregroundStyle(Color.text2).textSelection(.enabled)
                        } else {
                            row("Folder") { Text("The bot's own folder") }
                        }
                    }
                    Section("How It Answers") {
                        row("Agent") { Text(agentName) }
                        row("Model") { Text(modelName) }
                        if let effort = conversation.effort ?? (conversation.agent == nil ? config?.effort : nil) { row("Effort") { Text(Effort.label(effort)) } }
                        row("Context") {
                            HStack(spacing: 8) {
                                if let context = conversation.context, let max = context.maxTokens {
                                    Text(verbatim: "\(TokenFormat.short(context.usedTokens)) / \(TokenFormat.short(max))").monospacedDigit().fixedSize()
                                }
                                ContextGauge(context: conversation.context, compact: true)
                            }
                        }
                    }
                    Section("History") {
                        row("Created") { Text(conversation.createdAt, format: .dateTime.day().month().year().hour().minute()) }
                        row("Last activity") { Text(conversation.updatedAt, format: .dateTime.day().month().year().hour().minute()) }
                        if let stats {
                            row("Messages") { Text(stats.messages, format: .number) }
                            row("Work time") { Text(durationLabel(stats.workedMs)) }
                        }
                        if let archivedAt = conversation.archivedAt { row("thread.archived") { Text(archivedAt, format: .dateTime.day().month().year()) } }
                    }
                }
                .listRowBackground(Color.card)
            }
            .formStyle(.grouped)
            .scrollContentBackground(.hidden)
            .background(Color.canvas)
            .dismissesKeyboardOnTouch(scroll: .interactively)
            .navigationTitle("Details")
            #if os(iOS)
            .navigationBarTitleDisplayMode(.inline)
            #endif
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } }
            }
        }
        #if os(macOS)
        .frame(width: 460, height: 600)
        #else
        .presentationDetents([.large])
        #endif
        .onAppear { title.receive(conversation.title) }
        // A title still being typed, when the sheet is closed from the keyboard or by a swipe.
        .onDisappear(perform: rename)
        .onChange(of: conversation.title) { _, new in title.receive(new) }
        #if os(macOS)
        .task {
            try? await Task.sleep(for: .milliseconds(400))
            takesFocus = true
        }
        #endif
        // The counts change when a turn ends.
        .task(id: conversation.lastTurn) { stats = (try? await session.api.conversation(id: conversationId))?.stats ?? stats }
    }

    private var status: ThreadStatus { ThreadsStore.shared.status(conversation) }
    private var folder: ThreadFolder? { ThreadsStore.shared.folder(conversation) }

    private var agentID: AgentID? { conversation.agent ?? config?.agent }
    private var agentName: String { agentID.map { bots.agent($0)?.name ?? $0.rawValue } ?? "" }
    private var modelName: String {
        guard let agentID, let model = conversation.model ?? (conversation.agent == nil ? config?.model : nil) else { return String(localized: "Default") }
        return bots.modelName(agent: agentID, model: model)
    }

    private func row(_ title: LocalizedStringKey, @ViewBuilder value: () -> some View) -> some View {
        LabeledContent { value().foregroundStyle(Color.ink).multilineTextAlignment(.trailing) } label: { Text(title).foregroundStyle(Color.text2) }
    }

    private func rename() {
        guard let typed = title.take(current: conversation.title) else { return }
        Task { await ThreadsStore.shared.rename(conversation, to: typed) }
    }
}

private extension ThreadFolder.Kind {
    var title: LocalizedStringKey {
        switch self {
        case .worktree: "Git worktree"
        case .mac: "Folder on the Mac"
        case .bot: "Folder"
        }
    }
}
