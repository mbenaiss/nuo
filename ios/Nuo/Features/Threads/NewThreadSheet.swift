import SwiftUI

/// Choose a bot, type, it runs: the sheet closes at once, so several can be started one after the other.
struct NewThreadSheet: View {
    /// The bot proposed first: the one on screen.
    var botId: String?
    /// The project it starts in, unless another is chosen.
    var projectId: String?
    /// Written already, for the user to finish.
    var prompt = ""
    let onStarted: (Conversation) -> Void
    @Environment(BotsStore.self) private var bots
    @Environment(\.dismiss) private var dismiss
    @State private var selected: String?
    @State private var text = ""
    @State private var folder: PromptFolder?
    @State private var project: String?
    @State private var starting = false
    @State private var error: String?
    @State private var attachments: [PendingAttachment] = []
    #if os(iOS)
    @State private var editing = false
    @State private var picking: AttachmentSource?
    @State private var clipboard = ClipboardImages()
    @ScaledMetric private var fieldHeight = 110
    #else
    @FocusState private var focused: Bool
    #endif

    private static let lastBotKey = AppIdentity.local(.threadsLastBot)

    private var bot: Bot? { bots.bot(id: selected ?? "") }
    private var trimmed: String { text.trimmingCharacters(in: .whitespacesAndNewlines) }
    private var canStart: Bool { bot != nil && (!trimmed.isEmpty || !attachments.isEmpty) && !starting }

    var body: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: 14) {
                botPicker
                #if os(iOS)
                promptField
                #else
                TextField("What should it do?", text: $text, axis: .vertical)
                    .textFieldStyle(.plain)
                    .font(.body)
                    .lineLimit(5...12)
                    .focused($focused)
                    .padding(12)
                    .background(Color.card, in: RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
                    .overlay(RoundedRectangle(cornerRadius: Radius.md, style: .continuous).strokeBorder(Color.line))
                #endif
                #if os(macOS)
                HStack(spacing: 14) {
                    ProjectPicker(selection: $project)
                    NewThreadFolderMenu(folder: $folder)
                    Spacer()
                    Text("⌘↩ to start").font(.caption).foregroundStyle(Color.text3)
                }
                #else
                ProjectPicker(selection: $project).font(.subheadline)
                #endif
                if let error { Text(error).font(.callout).foregroundStyle(Color.bad) }
                Spacer(minLength: 0)
            }
            .padding(Spacing.lg)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color.canvas)
            .navigationTitle("New Conversation")
            #if os(iOS)
            .navigationBarTitleDisplayMode(.inline)
            #endif
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    #if os(iOS)
                    // The word would leave too little room for the title in French.
                    Button("Cancel", systemImage: "xmark") { dismiss() }
                    #else
                    Button("Cancel") { dismiss() }
                    #endif
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Start") { Task { await start() } }
                        .keyboardShortcut(.return, modifiers: .command)
                        .disabled(!canStart)
                }
            }
        }
        #if os(macOS)
        .frame(width: 520, height: 340)
        #else
        .presentationDetents([.medium, .large])
        #endif
        .onAppear {
            let last = UserDefaults.standard.string(forKey: Self.lastBotKey)
            selected = [botId, last].compactMap(\.self).first { bots.bot(id: $0) != nil } ?? bots.pinnedFirst.first?.id
            project = projectId
            if text.isEmpty { text = prompt }
            #if os(macOS)
            focused = true
            #endif
        }
        #if os(iOS)
        .task {
            // The text view takes the keyboard only once it is in a window, which the presenting sheet gives it later.
            try? await Task.sleep(for: .milliseconds(450))
            editing = true
        }
        #endif
    }

    #if os(iOS)
    /// Takes what the chat's composer takes: pasted images, the camera, the photo library and files.
    private var promptField: some View {
        VStack(alignment: .leading, spacing: 10) {
            if clipboard.offered {
                ClipboardImageChip(clipboard: clipboard, onPaste: pasteImages)
                    .transition(.opacity.combined(with: .move(edge: .top)))
            }
            if !attachments.isEmpty {
                PendingAttachmentsRow(attachments: $attachments)
                    .transition(.opacity.combined(with: .move(edge: .top)))
            }
            ZStack(alignment: .topLeading) {
                if text.isEmpty {
                    Text("What should it do?")
                        .font(.body)
                        .foregroundStyle(Color(uiColor: .placeholderText))
                        .allowsHitTesting(false)
                }
                ComposerTextView(text: $text, focused: editing && picking == nil, onFocusChange: { editing = $0 }, maxLines: 12,
                                 onPasteImage: pasteImages)
            }
            .frame(maxWidth: .infinity, minHeight: fieldHeight, alignment: .topLeading)
            .contentShape(Rectangle())
            .onTapGesture { editing = true }
            Menu {
                AttachmentMenuItems(picking: $picking)
            } label: {
                Image(systemName: "plus")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(Color.ink)
                    .frame(width: 34, height: 34)
                    .background(Color.chip, in: Circle())
            }
            .accessibilityLabel("Attach an image or a file")
        }
        .padding(12)
        .background(Color.card, in: RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: Radius.md, style: .continuous).strokeBorder(Color.line))
        .animation(.snappy(duration: 0.25), value: attachments)
        .animation(.snappy(duration: 0.25), value: clipboard.offered)
        .attachmentSources($attachments, picking: $picking, clipboard: clipboard)
    }

    private func pasteImages() { clipboard.paste(into: $attachments) }
    #endif

    private var botPicker: some View {
        ScrollViewReader { proxy in
            ScrollView(.horizontal) {
                HStack(spacing: 8) {
                    ForEach(bots.pinnedFirst) { bot in
                        let isSelected = bot.id == selected
                        Button {
                            Haptics.selection()
                            selected = bot.id
                        } label: {
                            HStack(spacing: 6) {
                                BotAvatar(config: bot.config, size: 24)
                                Text(bot.config?.name ?? "Bot").font(.subheadline.weight(.semibold)).lineLimit(1)
                            }
                            .foregroundStyle(isSelected ? Color.accentInk : Color.ink)
                            .padding(.leading, 6)
                            .padding(.trailing, 12)
                            .frame(minHeight: 36)
                            .background(isSelected ? Color.accentSoft : Color.card, in: Capsule())
                            .overlay(Capsule().strokeBorder(isSelected ? Color.accent : Color.line))
                        }
                        .buttonStyle(.plain)
                        .accessibilityAddTraits(isSelected ? .isSelected : [])
                        .id(bot.id)
                    }
                }
                .padding(.vertical, 1)
            }
            .scrollIndicators(.hidden)
            .scrollClipDisabled()
            .onChange(of: selected) { _, id in withAnimation { proxy.scrollTo(id, anchor: .center) } }
        }
    }

    private func start() async {
        guard let bot, canStart else { return }
        let outgoing = attachments.map(\.outgoing)
        if let problem = PendingAttachment.sizeProblem(of: outgoing) {
            Haptics.error()
            error = problem
            return
        }
        starting = true
        error = nil
        defer { starting = false }
        do {
            let conversation = try await ThreadsStore.shared.start(with: bot, text: trimmed, attachments: outgoing, folder: folder, projectId: project)
            UserDefaults.standard.set(bot.id, forKey: Self.lastBotKey)
            Haptics.success()
            dismiss()
            onStarted(conversation)
        } catch {
            Haptics.error()
            self.error = error.localizedDescription
        }
    }
}
