import PhotosUI
import SwiftUI
import UIKit
import VisionKit

/// Where an attachment comes from, besides the clipboard: one at a time is on screen.
enum AttachmentSource: Hashable {
    case camera, scan, photos, files
}

/// The camera, photo library and file entries of a `+` menu.
struct AttachmentMenuItems: View {
    @Binding var picking: AttachmentSource?

    var body: some View {
        Button { picking = .camera } label: { Label("Take photo", systemImage: "camera") }
        if VNDocumentCameraViewController.isSupported {
            Button { picking = .scan } label: { Label("Scan document", systemImage: "doc.viewfinder") }
        }
        Button { picking = .photos } label: { Label("Photo library", systemImage: "photo.on.rectangle") }
        Button { picking = .files } label: { Label("File", systemImage: "doc") }
    }
}

/// An image copied elsewhere, offered as a chip until it is pasted or dismissed.
@MainActor
@Observable
final class ClipboardImages {
    private(set) var offered = false
    @ObservationIgnored private var seen = -1
    @ObservationIgnored private var handled = -1
    @ObservationIgnored private var looking = false
    @ObservationIgnored private var looksAgain = false

    /// Another process holds the clipboard and may not answer for long, when what was copied is still on its way from
    /// a Mac nearby for instance: asked on the main thread as a chat opens, it would freeze the app until it does.
    private nonisolated static let queue = DispatchQueue(label: AppIdentity.scoped("clipboard"), qos: .userInitiated)

    /// `hasImages` reads no content, so it never triggers the paste permission prompt; only pasting does.
    func refresh() {
        guard !looking else { return looksAgain = true }
        looking = true
        Task {
            repeat {
                looksAgain = false
                let (count, hasImages) = await Self.look()
                seen = count
                offered = hasImages && count != handled
            } while looksAgain
            looking = false
        }
    }

    private nonisolated static func look() async -> (count: Int, hasImages: Bool) {
        await withCheckedContinuation { answer in
            queue.async {
                let board = UIPasteboard.general
                answer.resume(returning: (board.changeCount, board.hasImages))
            }
        }
    }

    func dismiss() {
        handled = seen
        offered = false
    }

    func paste(into attachments: Binding<[PendingAttachment]>) {
        // Kept on the main thread: a paste from the system menu gets past the prompt only while that action runs.
        let board = UIPasteboard.general
        seen = board.changeCount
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
            .photosPicker(isPresented: showing(.photos), selection: $photoItems, maxSelectionCount: 10, matching: .images)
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
            .fullScreenCover(isPresented: showing(.scan)) {
                DocumentScanner { pages in
                    Task { attachments.append(contentsOf: await ScannedDocument.attachments(pages)) }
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

/// The system's document camera: finds the page's edges, straightens it, takes several pages in a row.
struct DocumentScanner: UIViewControllerRepresentable {
    /// Each page as a JPEG.
    var onPages: ([Data]) -> Void
    @Environment(\.dismiss) private var dismiss

    func makeUIViewController(context: Context) -> VNDocumentCameraViewController {
        let scanner = VNDocumentCameraViewController()
        scanner.delegate = context.coordinator
        return scanner
    }

    func updateUIViewController(_ uiViewController: VNDocumentCameraViewController, context: Context) {}

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    final class Coordinator: NSObject, VNDocumentCameraViewControllerDelegate {
        let parent: DocumentScanner
        init(_ parent: DocumentScanner) { self.parent = parent }

        func documentCameraViewController(_ controller: VNDocumentCameraViewController, didFinishWith scan: VNDocumentCameraScan) {
            parent.onPages((0..<scan.pageCount).compactMap { scan.imageOfPage(at: $0).jpegData(compressionQuality: 0.9) })
            parent.dismiss()
        }

        func documentCameraViewControllerDidCancel(_ controller: VNDocumentCameraViewController) {
            parent.dismiss()
        }

        func documentCameraViewController(_ controller: VNDocumentCameraViewController, didFailWithError error: Error) {
            parent.dismiss()
        }
    }
}

enum ScannedDocument {
    /// Up to this many pages go as images, which the bot reads at once; a longer document goes as one PDF file.
    static let maxImagePages = 4

    static func attachments(_ pages: [Data]) async -> [PendingAttachment] {
        var jpegs: [Data] = []
        for page in pages {
            if let jpeg = await ImageCompressor.jpeg(from: page) { jpegs.append(jpeg) }
        }
        guard jpegs.count > maxImagePages else { return jpegs.map { PendingAttachment(jpeg: $0) } }
        let pdf = await Task.detached(priority: .userInitiated) { ScannedDocument.pdfData(jpegs) }.value
        let name = String(localized: "Scan") + " " + Date.now.formatted(.iso8601.year().month().day()) + ".pdf"
        return [PendingAttachment(file: pdf, name: name, mime: "application/pdf")]
    }

    /// One A4-wide page per scan, each at its own proportions.
    private static func pdfData(_ jpegs: [Data]) -> Data {
        let width: CGFloat = 595
        let images = jpegs.compactMap(UIImage.init(data:))
        let renderer = UIGraphicsPDFRenderer(bounds: CGRect(x: 0, y: 0, width: width, height: width * 1.414))
        return renderer.pdfData { context in
            for image in images {
                let height = image.size.width > 0 ? width * image.size.height / image.size.width : width * 1.414
                let bounds = CGRect(x: 0, y: 0, width: width, height: height)
                context.beginPage(withBounds: bounds, pageInfo: [:])
                image.draw(in: bounds)
            }
        }
    }
}
