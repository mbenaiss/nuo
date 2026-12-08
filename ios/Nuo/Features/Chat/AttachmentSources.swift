import PhotosUI
import SwiftUI
import UIKit

/// Where an attachment comes from, besides the clipboard: one at a time is on screen.
enum AttachmentSource: Hashable {
    case camera, photos, files
}

/// The camera, photo library and file entries of a `+` menu.
struct AttachmentMenuItems: View {
    @Binding var picking: AttachmentSource?

    var body: some View {
        Button { picking = .camera } label: { Label("Take photo", systemImage: "camera") }
        Button { picking = .photos } label: { Label("Photo library", systemImage: "photo.on.rectangle") }
        Button { picking = .files } label: { Label("File", systemImage: "doc") }
    }
}

/// An image copied elsewhere, offered as a chip until it is pasted or dismissed.
@MainActor
@Observable
final class ClipboardImages {
    private(set) var offered = false
    private var handled = -1

    /// `hasImages` reads no content, so it never triggers the paste permission prompt; only pasting does.
    func refresh() {
        let board = UIPasteboard.general
        offered = board.hasImages && board.changeCount != handled
    }

    func dismiss() {
        handled = UIPasteboard.general.changeCount
        offered = false
    }

    func paste(into attachments: Binding<[PendingAttachment]>) {
        let board = UIPasteboard.general
        dismiss()
        let images = board.images ?? []
        guard !images.isEmpty else { return Haptics.error() }
        Task {
            for image in images.prefix(4) {
                guard let data = image.pngData(), let jpeg = await ImageCompressor.jpeg(from: data) else { continue }
                attachments.wrappedValue.append(PendingAttachment(jpeg: jpeg))
            }
        }
    }
}

struct ClipboardImageChip: View {
    let clipboard: ClipboardImages
    let onPaste: () -> Void

    var body: some View {
        HStack(spacing: 8) {
            Button(action: onPaste) {
                Label("Paste copied image", systemImage: "doc.on.clipboard")
                    .font(.footnote.weight(.semibold))
                    .foregroundStyle(Color.ink)
            }
            .buttonStyle(.plain)
            Button { clipboard.dismiss() } label: {
                Image(systemName: "xmark").font(.caption.weight(.bold)).foregroundStyle(Color.text2)
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Dismiss")
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 7)
        .background(Color.chip, in: Capsule())
    }
}

/// The attachments waiting to be sent, each with its remove button.
struct PendingAttachmentsRow: View {
    @Binding var attachments: [PendingAttachment]

    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(attachments) { attachment in
                    PendingThumb(attachment: attachment) {
                        withAnimation(.snappy) { attachments.removeAll { $0.id == attachment.id } }
                    }
                }
            }
            .padding(.top, 2)
        }
    }
}

extension View {
    /// Presents the source being picked and adds what comes back; keeps `clipboard` current.
    func attachmentSources(_ attachments: Binding<[PendingAttachment]>, picking: Binding<AttachmentSource?>,
                           clipboard: ClipboardImages) -> some View {
        modifier(AttachmentSourcesModifier(attachments: attachments, picking: picking, clipboard: clipboard))
    }
}

private struct AttachmentSourcesModifier: ViewModifier {
    @Binding var attachments: [PendingAttachment]
    @Binding var picking: AttachmentSource?
    let clipboard: ClipboardImages
    @State private var photoItems: [PhotosPickerItem] = []

    func body(content: Content) -> some View {
        content
            .onAppear { clipboard.refresh() }
            .onReceive(NotificationCenter.default.publisher(for: UIPasteboard.changedNotification)) { _ in clipboard.refresh() }
            .onReceive(NotificationCenter.default.publisher(for: UIApplication.willEnterForegroundNotification)) { _ in clipboard.refresh() }
            .photosPicker(isPresented: showing(.photos), selection: $photoItems, maxSelectionCount: 4, matching: .images)
            .onChange(of: photoItems) { _, items in
                guard !items.isEmpty else { return }
                photoItems = []
                Task {
                    for item in items {
                        if let data = try? await item.loadTransferable(type: Data.self), let jpeg = await ImageCompressor.jpeg(from: data) {
                            attachments.append(PendingAttachment(jpeg: jpeg))
                        }
                    }
                }
            }
            .fileImporter(isPresented: showing(.files), allowedContentTypes: [.item], allowsMultipleSelection: true) { result in
                guard case let .success(urls) = result else { return }
                Task {
                    for url in urls.prefix(4) {
                        let scoped = url.startAccessingSecurityScopedResource()
                        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
                        if let attachment = await PendingAttachment.load(url) { attachments.append(attachment) }
                    }
                }
            }
            .fullScreenCover(isPresented: showing(.camera)) {
                CameraPicker { data in
                    Task {
                        if let jpeg = await ImageCompressor.jpeg(from: data) { attachments.append(PendingAttachment(jpeg: jpeg)) }
                    }
                }
                .ignoresSafeArea()
            }
    }

    private func showing(_ source: AttachmentSource) -> Binding<Bool> {
        Binding(get: { picking == source }, set: { if !$0, picking == source { picking = nil } })
    }
}

struct PendingThumb: View {
    let attachment: PendingAttachment
    let onRemove: () -> Void
    @State private var image: UIImage?

    var body: some View {
        ZStack(alignment: .topTrailing) {
            Group {
                if let name = attachment.fileName {
                    VStack(spacing: 3) {
                        Image(systemName: "doc.text").font(.title3).foregroundStyle(Color.accentColor)
                        Text(name).font(.caption2).lineLimit(2).truncationMode(.middle).multilineTextAlignment(.center)
                    }
                    .padding(4)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(Color.chip)
                } else if let image {
                    Image(uiImage: image).resizable().scaledToFill()
                } else {
                    Color.chip
                }
            }
            .frame(width: 64, height: 64)
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            Button(action: onRemove) {
                Image(systemName: "xmark.circle.fill")
                    .font(.body)
                    .symbolRenderingMode(.palette)
                    .foregroundStyle(.white, .black.opacity(0.6))
            }
            .padding(3)
            .accessibilityLabel(attachment.fileName == nil ? String(localized: "Remove image") : String(localized: "Remove file"))
        }
        .task {
            guard attachment.fileName == nil else { return }
            image = await UIImage(data: attachment.data)?.byPreparingThumbnail(ofSize: CGSize(width: 192, height: 192))
        }
    }
}
