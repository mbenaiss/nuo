import SwiftUI

/// `::articles`: what a bot found to buy, as photo cards to swipe or as a list to compare; a tap opens the details.
struct ArticlesCard: View {
    let payload: ArticlesPayload
    @State private var layout = Layout.photos
    @State private var opened: Opened?

    private enum Layout: Hashable { case photos, list }

    private struct Opened: Identifiable {
        let id: Int
        let article: ArticlePayload
    }

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            if payload.items.count > 1 {
                header
                switch layout {
                case .photos: carousel
                case .list: list
                }
            } else if let only = payload.items.first {
                ArticleTile(article: only) { open(0) }
                    .frame(maxWidth: CardMetrics.articleWidth)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .sheet(item: $opened) { ArticleSheet(article: $0.article) }
    }

    private var header: some View {
        HStack(spacing: Spacing.sm) {
            Text(payload.title ?? String(localized: "\(payload.items.count) items"))
                .font(.subheadline)
                .foregroundStyle(Color.text2)
                .lineLimit(2)
                .frame(maxWidth: .infinity, alignment: .leading)
            Picker("Layout", selection: $layout) {
                Text("Photos").tag(Layout.photos)
                Text("List").tag(Layout.list)
            }
            .pickerStyle(.segmented)
            .labelsHidden()
            .fixedSize()
        }
        .padding(.horizontal, CardMetrics.textInset)
    }

    private var carousel: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(alignment: .top, spacing: Spacing.sm) {
                ForEach(Array(payload.items.enumerated()), id: \.offset) { index, article in
                    ArticleTile(article: article) { open(index) }
                        .frame(width: CardMetrics.articleWidth)
                }
            }
            .fixedSize(horizontal: false, vertical: true)
            .scrollTargetLayout()
        }
        .scrollTargetBehavior(.viewAligned)
        .scrollClipDisabled()
    }

    private var list: some View {
        VStack(spacing: 0) {
            ForEach(Array(payload.items.enumerated()), id: \.offset) { index, article in
                if index > 0 { Divider().overlay(Color.line) }
                HStack(spacing: 0) {
                    Button { open(index) } label: { ArticleRow(article: article) }
                        .buttonStyle(.plain)
                    FavoriteButton(favorite: article.favorite).padding(.trailing, CardMetrics.compactPadding)
                }
            }
        }
        .card(padding: 0)
    }

    private func open(_ index: Int) {
        Haptics.tap()
        opened = Opened(id: index, article: payload.items[index])
    }
}

/// One card of the carousel. Every card of a row is as tall as the tallest, with its button at the bottom.
private struct ArticleTile: View {
    let article: ArticlePayload
    let open: () -> Void

    var body: some View {
        Button(action: open) {
            VStack(alignment: .leading, spacing: 0) {
                ArticlePhoto(url: article.image)
                    .frame(height: CardMetrics.articlePhotoHeight)
                    .overlay(alignment: .topLeading) { badge }
                VStack(alignment: .leading, spacing: Spacing.xxs) {
                    HStack(spacing: Spacing.xs) {
                        Text(article.brand ?? "").font(.subheadline).foregroundStyle(Color.text2).lineLimit(1)
                        Spacer(minLength: 0)
                        ArticleSwatches(colors: article.colors)
                    }
                    Text(article.name).font(.headline).foregroundStyle(Color.ink).lineLimit(2).multilineTextAlignment(.leading)
                    ArticlePrice(article: article, font: .title2)
                    Spacer(minLength: Spacing.xs)
                    Text("See item")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(Color.onInk)
                        .frame(maxWidth: .infinity, minHeight: 44)
                        .background(Color.inkFill, in: RoundedRectangle(cornerRadius: Radius.sm, style: .continuous))
                }
                .padding(CardMetrics.padding)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
            .contentShape(Rectangle())
            .card(padding: 0)
            .clipShape(RoundedRectangle(cornerRadius: Radius.lg, style: .continuous))
        }
        .buttonStyle(PressableStyle())
        .overlay(alignment: .topTrailing) { FavoriteButton(favorite: article.favorite, look: .photo).padding(Spacing.xxs) }
    }

    @ViewBuilder private var badge: some View {
        if let text = article.badge ?? article.discount.map(ArticlePrice.discount) {
            Text(text)
                .font(.footnote.weight(.semibold))
                .foregroundStyle(Color.white)
                .lineLimit(1)
                .padding(.horizontal, Spacing.xs)
                .padding(.vertical, Spacing.xxs)
                // Shop photos are white in dark mode too, so the badge stays dark.
                .background(Color(hex: 0x151515), in: RoundedRectangle(cornerRadius: Radius.xs, style: .continuous))
                .padding(Spacing.sm)
        }
    }
}

private struct ArticleRow: View {
    let article: ArticlePayload

    var body: some View {
        HStack(spacing: Spacing.sm) {
            ArticlePhoto(url: article.image)
                .frame(width: 52, height: 60)
                .clipShape(RoundedRectangle(cornerRadius: Radius.xs, style: .continuous))
            VStack(alignment: .leading, spacing: 2) {
                Text(article.brand ?? article.name).font(.headline).foregroundStyle(Color.ink).lineLimit(1)
                if let detail = [article.brand == nil ? nil : article.name, article.colorNames].compactMap({ $0 }).joined(separator: " · ").nilIfEmpty {
                    Text(detail).font(.caption).foregroundStyle(Color.text2).lineLimit(2)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            ArticlePrice(article: article, font: .headline, stacked: true)
        }
        .padding(.horizontal, CardMetrics.compactPadding)
        .padding(.vertical, Spacing.xs)
        .contentShape(Rectangle())
    }
}

/// The shop's photo on white, as shops shoot them; a bag when there is none.
struct ArticlePhoto: View {
    let url: String?
    var maxPixel: CGFloat?

    var body: some View {
        Color.white
            .overlay {
                if let url {
                    RemoteImage(url: url, maxPixel: maxPixel)
                } else {
                    Color.chip.overlay { Image(systemName: "bag").font(.title2).foregroundStyle(Color.text3) }
                }
            }
            .clipped()
            .accessibilityHidden(true)
    }
}

struct ArticlePrice: View {
    let article: ArticlePayload
    let font: Font
    var stacked = false

    nonisolated static func discount(_ percent: Int) -> String {
        (-Double(percent) / 100).formatted(.percent.precision(.fractionLength(0)))
    }

    var body: some View {
        let layout = stacked ? AnyLayout(VStackLayout(alignment: .trailing, spacing: 2)) : AnyLayout(HStackLayout(alignment: .firstTextBaseline, spacing: Spacing.xs))
        layout {
            if let price = article.price {
                Text(price).font(font.weight(.bold).monospacedDigit()).foregroundStyle(Color.ink).lineLimit(1)
            }
            if let old = article.oldPrice {
                Text(old).font(.footnote).strikethrough().foregroundStyle(Color.text2).lineLimit(1)
                    .accessibilityLabel("Instead of \(old)")
            }
        }
    }
}

/// The colors an article comes in, as dots; their names are in the details.
private struct ArticleSwatches: View {
    let colors: [ArticleColor]

    var body: some View {
        let hexes = colors.compactMap(\.hex).prefix(5)
        if !hexes.isEmpty {
            HStack(spacing: Spacing.xxs) {
                ForEach(Array(hexes.enumerated()), id: \.offset) { _, hex in
                    Circle().fill(Color(hex: hex))
                        .overlay(Circle().strokeBorder(Color.text2, lineWidth: 1))
                        .frame(width: 14, height: 14)
                }
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(colors.map(\.name).joined(separator: ", "))
        }
    }
}
