import SwiftUI

struct BotConversationsView: View {
    let botId: String
    @Environment(BotsStore.self) private var bots
    @Environment(AppRouter.self) private var router
    @State private var state = ThreadListState()
    @State private var showsSchedules = false
    @State private var showsMemory = false

    private var bot: Bot? { bots.bot(id: botId) }

    var body: some View {
        @Bindable var store = ThreadsStore.shared
        List {
            Section {
                VStack(spacing: 12) {
                    BotAvatar(config: bot?.config, size: 64)
                    Text(bot?.config?.name ?? "Bot").font(.title2.bold()).foregroundStyle(Color.ink)
                    if let description = bot?.config?.description, !description.isEmpty {
                        Text(description).font(.subheadline).foregroundStyle(Color.text2).multilineTextAlignment(.center)
                    }
                    HStack(spacing: 10) {
                        Button {
                            router.openChat(botId: botId)
                        } label: {
                            Label(String(localized: "conversation.new", defaultValue: "New"), systemImage: "square.and.pencil")
                        }
                        .buttonStyle(InkButtonStyle())
                        Button {
                            router.editor = EditorTarget(botId: botId)
                        } label: {
                            Label("Edit", systemImage: "slider.horizontal.3")
                        }
                        .buttonStyle(InkButtonStyle(prominent: false))
                    }
                    .padding(.top, 6)
                    HStack(spacing: 18) {
                        Button {
                            showsSchedules = true
                        } label: {
                            Label("Tasks", systemImage: "clock.arrow.circlepath")
                        }
                        Button {
                            showsMemory = true
                        } label: {
                            Label("Memory", systemImage: "brain")
                        }
                    }
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(Color.text2)
                    .buttonStyle(.plain)
                    .frame(minHeight: 44)
                }
                .frame(maxWidth: .infinity)
                .listRowBackground(Color.clear)
                .listRowSeparator(.hidden)
                // Buttons span the same width as the conversation cards below.
                .listRowInsets(EdgeInsets(top: Spacing.xs, leading: 0, bottom: 0, trailing: 0))
            }

            ThreadSections(state: state, botId: botId)
        }
        .scrollContentBackground(.hidden)
        .background(Color.canvas)
        .navigationTitle("")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                ThreadArrangeMenu(arrangement: $store.arrangement, filter: $state.filter, showsArchive: $state.showsArchive, acrossBots: false)
            }
        }
        .threadDialogs($state.dialogs)
        .task { await store.load() }
        .refreshable { await store.load() }
        .task(id: state.showsArchive) { if state.showsArchive { await store.loadArchive() } }
        .navigationDestination(isPresented: $showsSchedules) { SchedulesView(botId: botId) }
        .navigationDestination(isPresented: $showsMemory) { BotMemoryView(botId: botId) }
    }
}

/// "Nouveau bot": start from scratch or clone an existing bot.
struct NewBotSheet: View {
    @Environment(BotsStore.self) private var bots
    @Environment(AppRouter.self) private var router
    @Environment(\.dismiss) private var dismiss
    @State private var name = ""
    @State private var source: Bot?
    @State private var creating = false
    @State private var error: String?
    @FocusState private var focused: Bool

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("Bot name", text: $name)
                        .font(.title3.weight(.semibold))
                        .focused($focused)
                        .submitLabel(.done)
                        .onSubmit { Task { await create() } }
                }
                .listRowBackground(Color.card)
                Section {
                    sourceRow(nil, title: String(localized: "Start from scratch"), subtitle: String(localized: "Blank instructions"))
                    ForEach(bots.bots) { bot in
                        sourceRow(bot, title: bot.config?.name ?? "Bot", subtitle: bot.config?.description ?? "")
                    }
                } header: {
                    SectionHeader(title: "Start from…")
                }
                .listRowBackground(Color.card)
                if let error {
                    Section { Text(error).foregroundStyle(Color.bad) }.listRowBackground(Color.card)
                }
            }
            .scrollContentBackground(.hidden)
            .background(Color.canvas)
            .dismissesKeyboardOnTouch(scroll: .interactively)
            .navigationTitle("New Bot")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() }.tint(Color.ink) }
                ToolbarItem(placement: .confirmationAction) {
                    if creating {
                        ProgressView()
                    } else {
                        Button("Create") { Task { await create() } }
                            .disabled(name.trimmingCharacters(in: .whitespaces).isEmpty)
                    }
                }
            }
            .onAppear { focused = true }
        }
    }

    private func sourceRow(_ bot: Bot?, title: String, subtitle: String) -> some View {
        Button {
            Haptics.selection()
            source = bot
            if name.isEmpty, let bot { name = String(localized: "\(bot.config?.name ?? "Bot") (copy)") }
        } label: {
            HStack(spacing: 12) {
                if let bot {
                    BotAvatar(config: bot.config, size: 36)
                } else {
                    Image(systemName: "plus").foregroundStyle(Color.text2).frame(width: 36, height: 36)
                }
                VStack(alignment: .leading, spacing: 1) {
                    Text(title).foregroundStyle(Color.ink)
                    if !subtitle.isEmpty { Text(subtitle).font(.caption).foregroundStyle(Color.text2).lineLimit(1) }
                }
                Spacer()
                if source?.id == bot?.id {
                    Image(systemName: "checkmark").font(.body.weight(.semibold)).foregroundStyle(Color.accentInk)
                }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }

    private func create() async {
        let trimmed = name.trimmingCharacters(in: .whitespaces)
        guard !trimmed.isEmpty, !creating else { return }
        creating = true
        defer { creating = false }
        do {
            let bot = try await bots.create(name: trimmed, from: source)
            Haptics.success()
            dismiss()
            try? await Task.sleep(for: .milliseconds(350))
            router.editor = EditorTarget(botId: bot.id)
        } catch {
            Haptics.error()
            self.error = error.localizedDescription
        }
    }
}
