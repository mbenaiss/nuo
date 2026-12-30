import SwiftUI

/// `::outfits`: looks made of the user's own clothes. A photo opens its piece in the wardrobe, a piece they do not have
/// is one tap from being looked for, and the bot learns what they really wear from the button.
struct OutfitsCard: View {
    let payload: OutfitsPayload

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            if let title = payload.title {
                Text(inlineMarkdown(title))
                    .font(.subheadline)
                    .foregroundStyle(Color.text2)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.horizontal, CardMetrics.textInset)
            }
            if payload.items.count == 1, let only = payload.items.first {
                OutfitTile(outfit: only).frame(maxWidth: CardMetrics.outfitMaxWidth)
            } else {
                carousel
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var carousel: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(alignment: .top, spacing: Spacing.sm) {
                ForEach(Array(payload.items.enumerated()), id: \.offset) { _, outfit in
                    OutfitTile(outfit: outfit).frame(width: CardMetrics.carouselWidth)
                }
            }
            .fixedSize(horizontal: false, vertical: true)
            .scrollTargetLayout()
        }
        .scrollTargetBehavior(.viewAligned)
        .scrollClipDisabled()
    }
}

private struct OutfitTile: View {
    let outfit: OutfitPayload
    @Environment(\.sendCardPrompt) private var sendPrompt
    @Environment(\.openURL) private var openURL
    @State private var worn = false

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            HStack(alignment: .top, spacing: Spacing.sm) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(outfit.title).font(.headline).foregroundStyle(Color.ink)
                    if let occasion = outfit.occasion {
                        Text(occasion).font(.subheadline).foregroundStyle(Color.text2)
                    }
                }
                .fixedSize(horizontal: false, vertical: true)
                Spacer(minLength: 0)
                FavoriteButton(favorite: outfit.favorite)
            }
            board
            if let note = outfit.note {
                Text(inlineMarkdown(note))
                    .font(.subheadline)
                    .foregroundStyle(Color.ink)
                    .fixedSize(horizontal: false, vertical: true)
            }
            Spacer(minLength: 0)
            if sendPrompt != nil { actions }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .card()
    }

    private var board: some View {
        let count = outfit.pieces.count + outfit.missing.count
        let columns = Array(repeating: GridItem(.flexible(), spacing: Spacing.xs, alignment: .top), count: count > 4 ? 3 : 2)
        return LazyVGrid(columns: columns, spacing: Spacing.xs) {
            ForEach(Array(outfit.pieces.enumerated()), id: \.offset) { _, piece in
                Button {
                    Haptics.tap()
                    if let link = piece.link { openURL(link) }
                } label: {
                    tile(name: piece.name) { WardrobePhoto(url: piece.image) }
                }
                .buttonStyle(PressableStyle())
                .disabled(piece.link == nil)
            }
            ForEach(outfit.missing, id: \.self) { name in
                Button {
                    Haptics.send()
                    sendPrompt?.answer(String(localized: "Find me this piece: \(name)"))
                } label: {
                    tile(name: name) { toFind }
                }
                .buttonStyle(PressableStyle())
                .disabled(sendPrompt == nil)
                .accessibilityLabel("\(name), to find")
            }
        }
    }

    private func tile(name: String, @ViewBuilder photo: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: Spacing.xxs) {
            photo()
                .aspectRatio(CardMetrics.garmentRatio, contentMode: .fit)
                .clipShape(RoundedRectangle(cornerRadius: Radius.sm, style: .continuous))
            Text(name)
                .font(.caption)
                .foregroundStyle(Color.text2)
                .lineLimit(2)
                .multilineTextAlignment(.leading)
        }
        .contentShape(Rectangle())
    }

    private var toFind: some View {
        Color.clear
            .overlay {
                VStack(spacing: Spacing.xxs) {
                    Image(systemName: "magnifyingglass").font(.title3.weight(.semibold))
                    Text("To find").font(.caption.weight(.semibold))
                }
                .foregroundStyle(Color.accentInk)
            }
            .overlay {
                RoundedRectangle(cornerRadius: Radius.sm, style: .continuous)
                    .strokeBorder(Color.accentInk.opacity(0.6), style: StrokeStyle(lineWidth: 1.5, dash: [5, 4]))
            }
    }

    private var actions: some View {
        HStack(spacing: Spacing.xs) {
            Button {
                Haptics.send()
                worn = true
                sendPrompt?.answer(outfit.wearing)
            } label: {
                ChipButtonLabel(title: String(localized: "I'm wearing it"), symbol: "checkmark", prominent: true)
            }
            .disabled(worn)
            .opacity(worn ? 0.5 : 1)
            Button {
                Haptics.send()
                sendPrompt?.answer(String(localized: "Another outfit than “\(outfit.title)”"))
            } label: {
                ChipButtonLabel(title: String(localized: "Another one"), symbol: "arrow.triangle.2.circlepath")
            }
            Spacer(minLength: 0)
        }
        .buttonStyle(.plain)
    }
}

/// A garment's photo filling its frame; a hanger's place when it has none.
struct WardrobePhoto: View {
    let url: String?

    var body: some View {
        Color.chip
            .overlay {
                if let url {
                    RemoteImage(url: url, maxPixel: CardMetrics.garmentPixels)
                } else {
                    Image(systemName: "tshirt").font(.title2).foregroundStyle(Color.text3)
                }
            }
            .clipped()
            .accessibilityHidden(true)
    }
}
