import LinkPresentation
import SwiftUI
import UIKit
import UniformTypeIdentifiers

/// Title and picture of a post's page, as Messages shows a link.
struct LinkPreview: Sendable {
    var title: String?
    var image: UIImage?

    static func fetch(_ url: URL) async -> LinkPreview? {
        await withCheckedContinuation { continuation in
            let provider = LPMetadataProvider()
            provider.timeout = 8
            provider.startFetchingMetadata(for: url) { metadata, _ in
                let title = metadata?.title
                guard let picture = metadata?.imageProvider, picture.canLoadObject(ofClass: UIImage.self) else {
                    continuation.resume(returning: title.map { LinkPreview(title: $0) })
                    return
                }
                _ = picture.loadDataRepresentation(for: .image) { data, _ in
                    let image = data.flatMap { UIImage(data: $0)?.preparingThumbnail(of: CGSize(width: 480, height: 480)) ?? UIImage(data: $0) }
                    continuation.resume(returning: LinkPreview(title: title, image: image))
                }
            }
        }
    }
}

/// One button for every Reel: there is no bot, no folder and no category to choose.
struct IdeaComposerView: View {
    @Bindable var model: ShareModel
    @FocusState private var noteFocused: Bool

    var body: some View {
        VStack(spacing: 0) {
            header
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    post
                    note
                    Text("Nothing to choose. Nuo looks at the post and files it by itself.")
                        .font(.footnote)
                        .foregroundStyle(Palette.text2)
                        .padding(.horizontal, 6)
                }
                .padding(.horizontal, 20)
                .padding(.top, 6)
                .padding(.bottom, 24)
            }
            .scrollDismissesKeyboard(.interactively)
            .scrollBounceBehavior(.basedOnSize)
            footer
        }
    }

    private var header: some View {
        HStack {
            Button(action: model.cancel) {
                Image(systemName: "xmark")
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundStyle(Palette.ink)
                    .frame(width: 36, height: 36)
                    .background(Palette.chip, in: Circle())
            }
            .accessibilityLabel("Cancel")
            Spacer()
            Text("Nuo").font(.headline).foregroundStyle(Palette.ink)
            Spacer()
            Color.clear.frame(width: 36, height: 36)
        }
        .padding(.horizontal, 16)
        .padding(.top, 14)
        .padding(.bottom, 12)
    }

    private var post: some View {
        HStack(spacing: 14) {
            Group {
                if let image = picture {
                    Image(uiImage: image).resizable().scaledToFill()
                } else {
                    Image(systemName: "play.rectangle.fill")
                        .font(.system(size: 26, weight: .semibold))
                        .foregroundStyle(Palette.accentInk)
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                        .background(Palette.accentSoft)
                }
            }
            .frame(width: 84, height: 112)
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            VStack(alignment: .leading, spacing: 4) {
                Text(title ?? String(localized: "Instagram post"))
                    .font(.body.weight(.semibold))
                    .foregroundStyle(Palette.ink)
                    .lineLimit(4)
                Text(verbatim: "instagram.com").font(.footnote).foregroundStyle(Palette.text2)
            }
            Spacer(minLength: 0)
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .shareCard(radius: 20)
        .animation(.smooth, value: model.ideaPreview?.title)
    }

    /// The picture that came with the share, else the page's.
    private var picture: UIImage? {
        for case let .image(image) in model.contents { return image.thumbnail }
        return model.ideaPreview?.image
    }

    private var title: String? {
        for case let .link(link) in model.contents {
            if let title = link.title, !title.contains("instagram.com") { return title }
        }
        return model.ideaPreview?.title
    }

    private var note: some View {
        TextField("A word to remember it by (optional)", text: $model.message, axis: .vertical)
            .lineLimit(1...4)
            .font(.body)
            .foregroundStyle(Palette.ink)
            .textInputAutocapitalization(.sentences)
            .focused($noteFocused)
            .padding(.horizontal, 16)
            .padding(.vertical, 14)
            .shareCard(radius: 20)
            .disabled(model.isBusy)
    }

    private var footer: some View {
        VStack(spacing: 12) {
            if let error = model.errorMessage {
                HStack(alignment: .top, spacing: 10) {
                    Image(systemName: "exclamationmark.triangle.fill").foregroundStyle(Palette.bad)
                    Text(error).font(.footnote).foregroundStyle(Palette.ink)
                    Spacer(minLength: 0)
                }
                .padding(12)
                .background(Palette.bad.opacity(0.1), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            }
            Button(action: model.keepIdea) {
                HStack(spacing: 8) {
                    if model.isBusy {
                        ProgressView().tint(Palette.onInk).controlSize(.small)
                    } else {
                        Text("Send to Nuo").font(.body.weight(.semibold))
                        Image(systemName: "arrow.up").font(.system(size: 15, weight: .bold))
                    }
                }
                .foregroundStyle(Palette.onInk)
                .frame(maxWidth: .infinity)
                .frame(height: 54)
                .background(Palette.inkFill, in: Capsule())
            }
            .buttonStyle(.plain)
            Button(action: model.sendToBotInstead) {
                Text("Give it to a bot instead")
                    .font(.footnote.weight(.medium))
                    .foregroundStyle(Palette.text2)
                    .padding(.vertical, 4)
            }
            .buttonStyle(.plain)
        }
        .disabled(model.isBusy)
        .padding(.horizontal, 20)
        .padding(.top, 10)
        .padding(.bottom, 12)
        .background(Palette.canvas)
        .animation(.smooth, value: model.errorMessage)
    }
}

struct KeptView: View {
    let model: ShareModel
    let already: Bool

    var body: some View {
        DoneView(
            title: already ? String(localized: "Already in your ideas") : String(localized: "Nuo has it"),
            message: already ? String(localized: "This post is already filed in Nuo") : String(localized: "It's filed by itself, and you're told where"),
            link: String(localized: "Open my ideas"), open: model.openIdeas)
    }
}
