import SwiftUI
import UIKit

struct Composer: View {
    @Bindable var store: ConversationStore
    @Binding var focused: Bool
    let onVoice: () -> Void
    let onSearchModels: () -> Void
    let tags: ToolTagPalette
    @State private var picking: AttachmentSource?
    @State private var dictationKey = "composer-\(UUID().uuidString)"
    @State private var clipboard = ClipboardImages()
    /// Height of a line of the field, which grows with the text size while the buttons beside it do not.
    @ScaledMetric(relativeTo: .body) private var lineHeight: CGFloat = 22
    /// Keeps the buttons on the middle of the last line.
    private var lift: CGFloat { max(0, (lineHeight + 22 - 44) / 2) }

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            DictationNoticeLabel(key: dictationKey)
            if clipboard.offered {
                ClipboardImageChip(clipboard: clipboard, onPaste: pasteImages)
                    .padding([.top, .horizontal], 8)
                    .transition(.opacity.combined(with: .move(edge: .bottom)))
            }
            if store.goalMode {
                GoalNotice()
                    .padding([.top, .horizontal], 8)
                    .transition(.opacity.combined(with: .move(edge: .bottom)))
            }
            if !store.queued.isEmpty {
                QueuedPromptsView(store: store)
                    .padding([.top, .horizontal], 8)
                    .transition(.opacity.combined(with: .move(edge: .bottom)))
            }
            if !store.attachments.isEmpty {
                PendingAttachmentsRow(attachments: $store.attachments)
                    .padding([.top, .horizontal], 8)
                    .transition(.opacity.combined(with: .move(edge: .bottom)))
            }

            HStack(alignment: .bottom, spacing: 2) {
                if !dictating { moreMenu.padding(.bottom, lift).transition(.opacity) }
                ZStack(alignment: .topLeading) {
                    if store.draft.isEmpty {
                        ViewThatFits(in: .horizontal) {
                            ForEach(ComposerPlaceholder.candidates(goalMode: store.goalMode, hasCommands: !store.commands.isEmpty), id: \.self) { hint in
                                Text(hint).lineLimit(1).fixedSize(horizontal: true, vertical: false)
                            }
                        }
                        .font(.body)
                        .foregroundStyle(Color.text3)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .allowsHitTesting(false)
                    }
                    ComposerTextView(
                        text: $store.draft, focused: focused, onFocusChange: { focused = $0 },
                        autocorrects: !store.draft.hasPrefix("/") && tagQuery == nil,
                        capitalizes: !store.draft.hasPrefix("/") && tagQuery == nil,
                        onKey: composerKey, onPasteImage: pasteImages)
                }
                .padding(.vertical, 11)
                .padding(.leading, dictating ? 12 : 2)
                if !dictating {
                    DictationButton(key: dictationKey, text: $store.draft, vocabulary: [store.config?.name ?? ""],
                                    size: 30, compact: true, finishesOnDisappear: false)
                        .padding(.horizontal, 6)
                        .padding(.bottom, 7 + lift)
                        .transition(.opacity)
                    trailingButton.padding(.bottom, lift)
                }
            }
            if dictating {
                DictationBar { store.send() }
                    .padding(.horizontal, 4)
                    .padding(.bottom, 2)
                    .dynamicTypeSize(...DynamicTypeSize.xLarge)
                    .transition(.opacity.combined(with: .move(edge: .bottom)))
            }
        }
        .padding(4)
        .glassSurface(radius: 26, interactive: false)
        .animation(.snappy(duration: 0.25), value: store.attachments)
        .animation(.snappy(duration: 0.25), value: store.queued)
        .animation(.snappy(duration: 0.25), value: clipboard.offered)
        .animation(.snappy(duration: 0.25), value: store.goalMode)
        .animation(.snappy(duration: 0.2), value: store.isRunning)
        .animation(.snappy(duration: 0.25), value: dictating)
        .onChange(of: dictating) { _, started in
            if started { store.warm() }
        }
        .onAppear { DictationController.shared.prewarm() }
        .onDisappear {
            DictationController.shared.leave(dictationKey)
        }
        .task {
            if DictationDemo.isOn, !DictationDemo.onHome, !DictationDemo.inSmallField, !dictating {
                await DictationController.shared.start(key: dictationKey, vocabulary: [],
                                                       field: DictationField(read: { store.draft }, write: { store.draft = $0 }))
            }
        }
        .attachmentSources($store.attachments, picking: $picking, clipboard: clipboard)
    }

    private func pasteImages() { clipboard.paste(into: $store.attachments) }

    private var tagQuery: String? { store.paletteQuery == nil ? ToolTag.query(in: store.draft) : nil }

    private var dictating: Bool { DictationController.shared.isActive(dictationKey) }

    /// Everything that is not writing: what to join, commands, goal, model.
    private var moreMenu: some View {
        Menu {
            AttachmentMenuItems(picking: $picking)
            Divider()
            Button { store.localCommand = .barcode } label: {
                Label(AppCommandAction.barcode.label, systemImage: AppCommandAction.barcode.symbol)
            }
            Button { store.togglePalette(); focused = true } label: { Label("Commands", systemImage: "command") }
            Toggle(isOn: Binding(get: { store.goalMode }, set: { store.goalMode = $0; Haptics.selection() })) {
                Label("Goal", systemImage: "scope")
            }
            Divider()
            ModelMenu(store: store, onSearchModels: onSearchModels) {
                Label(shortModelName(store.modelLabel), systemImage: "cpu")
            }
        } label: {
            Image(systemName: "plus")
                .font(.title3)
                .dynamicTypeSize(...DynamicTypeSize.accessibility1)
                .foregroundStyle(Color.ink)
                .frame(width: 44, height: 44)
                .contentShape(Circle())
        }
        .menuOrder(.fixed)
        .tint(Color.ink)
        .accessibilityLabel("Attach, commands and model")
    }

    private func composerKey(_ key: ComposerKey) -> Bool {
        switch key {
        case .up: paletteKey({ store.movePaletteHighlight(-1) }, tag: { tags.move(-1, text: store.draft) })
        case .down: paletteKey({ store.movePaletteHighlight(1) }, tag: { tags.move(1, text: store.draft) })
        case .tab, .enter: paletteKey({ _ = store.pickHighlighted() }, tag: pickTag)
        case .escape: paletteKey({ store.draft = "" }, tag: { store.draft = String(store.draft.dropLast((tagQuery?.count ?? 0) + 1)) })
        }
    }

    private func paletteKey(_ action: () -> Void, tag: () -> Void) -> Bool {
        if store.paletteQuery != nil {
            action()
            return true
        }
        guard tagQuery != nil else { return false }
        tag()
        return true
    }

    private func pickTag() {
        if let text = tags.pickHighlighted(in: store.draft) { store.draft = text }
    }

    @ViewBuilder
    private var trailingButton: some View {
        if store.canSend {
            RoundIconButton(symbol: "arrow.up", size: 44, fill: .accent, foreground: .onAccent, label: store.isRunning ? String(localized: "Queue message") : String(localized: "Send")) { store.send() }
        } else if store.isRunning {
            RoundIconButton(symbol: "stop.fill", size: 44, label: String(localized: "Stop")) { store.stopTapped() }
        } else {
            Button(action: onVoice) {
                VoiceGlyph(size: 19).frame(width: 44, height: 44).background(Color.inkFill, in: Circle())
            }
            .buttonStyle(PressableStyle())
            .accessibilityLabel("Voice mode")
        }
    }
}

/// Model switcher for the open conversation (from the bot agent's model list).
struct ModelMenu<Label: View>: View {
    let store: ConversationStore
    let onSearchModels: () -> Void
    @ViewBuilder let label: () -> Label

    var body: some View {
        Menu {
            if store.switchableAgents.count > 1, let current = store.agentID {
                Picker(selection: Binding(get: { current }, set: { store.selectAgent($0) })) {
                    ForEach(store.switchableAgents) { Text($0.name).tag($0.id) }
                } label: {
                    Text("Agent")
                    Text(store.agent?.name ?? current.rawValue)
                }
                .pickerStyle(.menu)
            }
            if let models = store.agent?.models, !models.isEmpty {
                if ModelSearch.isLong(models) {
                    ChatModelSearchButton(store: store, action: onSearchModels)
                } else {
                    Picker("Model", selection: Binding(get: { store.model ?? "" }, set: { store.selectModel($0) })) {
                        ForEach(models) { model in
                            Text(model.name).tag(model.id)
                        }
                    }
                }
                if let efforts = store.modelInfo?.efforts, !efforts.isEmpty {
                    Picker("Effort", selection: Binding(get: { store.effort ?? "" }, set: { store.selectEffort($0) })) {
                        ForEach(efforts, id: \.self) { Text(Effort.label($0)).tag($0) }
                    }
                    .pickerStyle(.menu)
                }
            } else {
                Text("No other models available")
            }
            Picker("Permissions", selection: Binding(get: { store.permissionPolicy }, set: { store.selectPermissions($0) })) {
                ForEach(PermissionPolicy.allCases, id: \.self) { Text($0.label).tag($0) }
            }
            .pickerStyle(.menu)
        } label: {
            label()
        }
    }
}

enum ImageCompressor {
    static let maxBytes = 1_500_000

    /// Re-encodes as JPEG under 1.5 MB, downscaling to 2048 px first (gateway attachment budget).
    static func jpeg(from data: Data) async -> Data? {
        await Task.detached(priority: .userInitiated) {
            guard let image = UIImage(data: data) else { return nil }
            var current = resized(image, maxDimension: 2048)
            var quality: CGFloat = 0.82
            while true {
                guard let encoded = current.jpegData(compressionQuality: quality) else { return nil }
                if encoded.count <= maxBytes { return encoded }
                if quality > 0.45 {
                    quality -= 0.12
                } else {
                    current = resized(current, maxDimension: max(current.size.width, current.size.height) * 0.75)
                    quality = 0.7
                }
            }
        }.value
    }

    private static func resized(_ image: UIImage, maxDimension: CGFloat) -> UIImage {
        let size = image.size
        let scale = min(1, maxDimension / max(size.width, size.height))
        let target = CGSize(width: (size.width * scale).rounded(), height: (size.height * scale).rounded())
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        return UIGraphicsImageRenderer(size: target, format: format).image { _ in image.draw(in: CGRect(origin: .zero, size: target)) }
    }
}

struct CameraPicker: UIViewControllerRepresentable {
    var onImage: (Data) -> Void
    @Environment(\.dismiss) private var dismiss

    func makeUIViewController(context: Context) -> UIImagePickerController {
        let picker = UIImagePickerController()
        picker.sourceType = UIImagePickerController.isSourceTypeAvailable(.camera) ? .camera : .photoLibrary
        picker.delegate = context.coordinator
        return picker
    }

    func updateUIViewController(_ uiViewController: UIImagePickerController, context: Context) {}

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    final class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        let parent: CameraPicker
        init(_ parent: CameraPicker) { self.parent = parent }

        func imagePickerController(_ picker: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
            if let image = info[.originalImage] as? UIImage, let data = image.jpegData(compressionQuality: 0.9) {
                parent.onImage(data)
            }
            parent.dismiss()
        }

        func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
            parent.dismiss()
        }
    }
}
