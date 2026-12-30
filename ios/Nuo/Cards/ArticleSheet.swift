import SwiftUI

/// Everything known of an article: the shop's photos to swipe, Nuo's score and opinion, the facts, and the way to its
/// shop. What the bot wrote shows at once; the rest comes from the shop's page, which the gateway reads.
struct ArticleSheet: View {
    let article: ArticlePayload
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL
    @Environment(\.sendCardPrompt) private var sendPrompt
    @Environment(\.cardBotName) private var botName
    @Environment(\.articleOrigin) private var origin
    @Environment(\.articleAPI) private var api
    @Environment(\.keepsFavorites) private var keepsFavorites
    @State private var details: ArticleDetails?
    @State private var opinion = ArticleOpinion.silent
    @State private var refused: Set<String> = []
    @State private var attempt = 0

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: Spacing.md) {
                    ArticleGallery(photos: article.photos(details, refused: refused)) { refused.insert($0) }
                    heading
                    ArticleOpinionCard(opinion: opinion) { attempt += 1 }
                    let rows = article.rows(details, opinion.review)
                    if !rows.isEmpty { FactsCard(payload: FactsPayload(title: nil, items: rows)) }
                    if let note = article.note {
                        Text(richText(note, nil)).font(.body).lineSpacing(TextMetrics.lineSpacing).foregroundStyle(Color.ink)
                    }
                }
                .padding(Spacing.gutter)
            }
            .background(Color.canvas)
            .safeAreaInset(edge: .bottom, spacing: 0) { actions }
            .navigationTitle(article.brand ?? article.name)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button { dismiss() } label: { Image(systemName: "xmark") }
                        .tint(Color.ink)
                        .accessibilityLabel("Close")
                }
                if keepsFavorites, FavoritesStore.shared.available {
                    ToolbarItem(placement: .primaryAction) { FavoriteButton(favorite: article.favorite, look: .bar) }
                }
            }
        }
        .task(id: attempt) { await load() }
        #if os(macOS)
        .frame(minWidth: 460, minHeight: 680)
        #endif
    }

    private func load() async {
        guard let api, let origin, let link = article.link?.absoluteString else { return }
        opinion = .reading
        async let page = try? api.articleDetails(url: link, from: origin)
        async let review = api.articleReview(article, from: origin)
        // The photos do not wait for the opinion.
        if let found = await page {
            withAnimation(.easeOut(duration: 0.2)) { details = found }
            if opinion == .reading { opinion = .judging }
        }
        do {
            let written = try await review
            withAnimation(.easeOut(duration: 0.2)) { opinion = .given(written) }
        } catch {
            guard !Task.isCancelled else { return }
            opinion = ArticleOpinion.after(error)
        }
    }

    private var heading: some View {
        VStack(alignment: .leading, spacing: Spacing.xxs) {
            if let brand = article.brand { Text(brand).font(.subheadline).foregroundStyle(Color.text2) }
            Text(article.name).font(.title2.bold()).foregroundStyle(Color.ink)
            HStack(alignment: .firstTextBaseline, spacing: Spacing.xs) {
                ArticlePrice(article: priced, font: .title)
                if let discount = priced.discount {
                    Text(ArticlePrice.discount(discount)).font(.subheadline.weight(.semibold)).foregroundStyle(Color.good)
                }
            }
            if details?.available == false {
                Label("Out of stock", systemImage: "xmark.circle.fill").font(.subheadline.weight(.semibold)).foregroundStyle(Color.bad)
            }
        }
    }

    /// A card without a price takes the page's.
    private var priced: ArticlePayload {
        guard article.price == nil, let details else { return article }
        var priced = article
        priced.price = details.price
        priced.oldPrice = details.oldPrice
        return priced
    }

    @ViewBuilder private var actions: some View {
        HStack(spacing: Spacing.xs) {
            if let sendPrompt {
                Button {
                    dismiss()
                    sendPrompt.send(String(localized: "Tell me more about this item: \(subject)"))
                } label: {
                    label(botName.map { String(localized: "Ask \($0)") } ?? String(localized: "Ask the bot"), prominent: false)
                }
            }
            if let link = article.link {
                Button { openURL(link) } label: { label(String(localized: "Open the shop's page"), prominent: true) }
            }
        }
        .buttonStyle(PressableStyle())
        .padding(.horizontal, Spacing.gutter)
        .padding(.vertical, Spacing.xs)
        .background(Color.canvas)
        .overlay(alignment: .top) { Divider().overlay(Color.line) }
    }

    private var subject: String {
        [article.brand, article.name, article.price, article.link?.absoluteString].compactMap { $0 }.joined(separator: ", ")
    }

    private func label(_ text: String, prominent: Bool) -> some View {
        Text(text)
            .font(.subheadline.weight(.semibold))
            .lineLimit(1)
            .minimumScaleFactor(0.8)
            .foregroundStyle(prominent ? Color.onInk : Color.ink)
            .padding(.horizontal, Spacing.xs)
            .frame(maxWidth: .infinity, minHeight: 48)
            .background(prominent ? Color.inkFill : Color.chip, in: RoundedRectangle(cornerRadius: Radius.sm, style: .continuous))
            .contentShape(Rectangle())
    }
}

/// The photos of the shop, one at a time, in a frame that takes the shape of the first; small ones below lead to each.
private struct ArticleGallery: View {
    let photos: [String]
    let onRefused: (String) -> Void
    @State private var shown: String?
    @State private var shape: CGFloat = 1
    @State private var enlarged: Enlarged?

    private struct Enlarged: Identifiable { let id: String }

    private static let pixels: CGFloat = 1400
    private static let thumbnail = CGSize(width: 52, height: 64)

    var body: some View {
        VStack(spacing: Spacing.xs) {
            if photos.isEmpty {
                ArticlePhoto(url: nil).aspectRatio(4 / 3, contentMode: .fit).clipShape(frame)
            } else {
                pages
                if photos.count > 1 { thumbnails }
            }
        }
        .fullScreenCover(item: $enlarged) { ImageViewer(url: $0.id) }
    }

    private var frame: RoundedRectangle { RoundedRectangle(cornerRadius: Radius.lg, style: .continuous) }
    private var current: String? { shown.flatMap { photos.contains($0) ? $0 : nil } ?? photos.first }
    private var position: Int { (current.flatMap(photos.firstIndex(of:)) ?? 0) + 1 }

    private var pages: some View {
        Color.white
            .aspectRatio(shape, contentMode: .fit)
            .overlay {
                ScrollView(.horizontal, showsIndicators: false) {
                    LazyHStack(spacing: 0) {
                        ForEach(photos, id: \.self) { photo in
                            Button { enlarged = Enlarged(id: photo) } label: { page(photo) }
                                .buttonStyle(.plain)
                                .containerRelativeFrame([.horizontal, .vertical])
                                .accessibilityLabel(String(localized: "Photo \(String((photos.firstIndex(of: photo) ?? 0) + 1))"))
                        }
                    }
                    .scrollTargetLayout()
                }
                .scrollTargetBehavior(.paging)
                .scrollPosition(id: $shown)
            }
            .overlay(alignment: .bottomTrailing) {
                if photos.count > 1 {
                    Text("\(position)/\(photos.count)")
                        .font(.caption.weight(.semibold).monospacedDigit())
                        .foregroundStyle(Color.white)
                        .padding(.horizontal, Spacing.xs)
                        .padding(.vertical, Spacing.xxs)
                        .background(Color.black.opacity(0.55), in: Capsule())
                        .padding(Spacing.sm)
                        .accessibilityHidden(true)
                }
            }
            .clipShape(frame)
            #if os(macOS)
            .frame(maxHeight: 480)
            #endif
    }

    private func page(_ photo: String) -> some View {
        Color.white
            .overlay {
                RemoteImage(url: photo, contentMode: .fit, maxPixel: Self.pixels, onLoad: { image in
                    guard photo == photos.first, image.size.height > 0 else { return }
                    // A very tall or very wide photo keeps the name and the price on the screen.
                    let ratio = min(max(image.size.width / image.size.height, 0.8), 1.6)
                    if abs(ratio - shape) > 0.01 { withAnimation(.easeOut(duration: 0.2)) { shape = ratio } }
                }, onFailure: { onRefused(photo) })
            }
            .contentShape(Rectangle())
    }

    private var thumbnails: some View {
        ScrollViewReader { reader in
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: Spacing.xs) {
                    ForEach(photos, id: \.self) { photo in
                        Button {
                            Haptics.tap()
                            withAnimation { shown = photo }
                        } label: {
                            ArticlePhoto(url: photo, maxPixel: Self.thumbnail.height * 3)
                                .frame(width: Self.thumbnail.width, height: Self.thumbnail.height)
                                .clipShape(RoundedRectangle(cornerRadius: Radius.xs, style: .continuous))
                                .overlay(RoundedRectangle(cornerRadius: Radius.xs, style: .continuous)
                                    .strokeBorder(photo == current ? Color.ink : Color.line, lineWidth: photo == current ? 2 : 1))
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
            .onChange(of: current) { _, photo in
                if let photo { withAnimation { reader.scrollTo(photo, anchor: .center) } }
            }
        }
        // The pages above already say each photo.
        .accessibilityHidden(true)
    }
}

enum ArticleOpinion: Equatable {
    /// Nothing to say: no gateway to ask, a secret conversation, or no agent that can judge.
    case silent
    case reading
    case judging
    case given(ArticleReview)
    case failed

    var review: ArticleReview? {
        if case let .given(review) = self { review } else { nil }
    }

    static func after(_ error: Error) -> ArticleOpinion {
        switch error as? NuoError {
        // An older gateway, or one that refuses this article: trying again changes nothing.
        case .notFound, .server(status: 400 ..< 500, message: _): .silent
        default: .failed
        }
    }
}

private struct ArticleOpinionCard: View {
    let opinion: ArticleOpinion
    let retry: () -> Void

    var body: some View {
        switch opinion {
        case .silent:
            EmptyView()
        case .reading:
            waiting(String(localized: "Nuo is reading the shop's page…"))
        case .judging:
            waiting(String(localized: "Nuo is writing its opinion…"))
        case .failed:
            HStack(spacing: Spacing.sm) {
                Text("Nuo couldn't give its opinion.").font(.subheadline).foregroundStyle(Color.text2)
                    .frame(maxWidth: .infinity, alignment: .leading)
                Button(action: retry) { ChipButtonLabel(title: String(localized: "Try again")) }.buttonStyle(.plain)
            }
            .card()
        case let .given(review):
            given(review)
        }
    }

    private func waiting(_ text: String) -> some View {
        HStack(spacing: Spacing.sm) {
            ProgressView().controlSize(.small)
            Text(text).font(.subheadline).foregroundStyle(Color.text2)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .card()
    }

    private func given(_ review: ArticleReview) -> some View {
        VStack(alignment: .leading, spacing: CardMetrics.headerGap) {
            HStack(spacing: Spacing.md) {
                ArticleScore(review: review)
                VStack(alignment: .leading, spacing: Spacing.xxs) {
                    Kicker(text: String(localized: "Nuo's opinion"), symbol: "sparkles")
                    Text(review.verdict).font(.title3.weight(.semibold)).foregroundStyle(Color.ink)
                }
            }
            Text(review.opinion).font(.body).lineSpacing(TextMetrics.lineSpacing).foregroundStyle(Color.ink)
                .fixedSize(horizontal: false, vertical: true)
            if !review.pros.isEmpty || !review.cons.isEmpty {
                VStack(alignment: .leading, spacing: Spacing.xs) {
                    ForEach(Array(review.pros.enumerated()), id: \.offset) { point($0.element, "plus.circle.fill", Color.good, String(localized: "For")) }
                    ForEach(Array(review.cons.enumerated()), id: \.offset) { point($0.element, "minus.circle.fill", Color.bad, String(localized: "Against")) }
                }
            }
            if review.fromCardOnly {
                Text("The shop's page couldn't be read: this opinion only rests on what the bot found.")
                    .font(.footnote).foregroundStyle(Color.text2)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .card()
    }

    private func point(_ text: String, _ symbol: String, _ color: Color, _ side: String) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: Spacing.xs) {
            Image(systemName: symbol).font(.subheadline).foregroundStyle(color).accessibilityLabel(side)
            Text(text).font(.subheadline).foregroundStyle(Color.ink).fixedSize(horizontal: false, vertical: true)
        }
        .accessibilityElement(children: .combine)
    }
}

private struct ArticleScore: View {
    let review: ArticleReview

    private static let size: CGFloat = 68

    private var color: Color {
        switch review.level {
        case .good: Color.good
        case .fair: Color(hex: 0xEE8100)
        case .poor: Color.bad
        }
    }

    private var mark: String { review.score.formatted(.number.precision(.fractionLength(0 ... 1))) }

    var body: some View {
        ZStack {
            Circle().stroke(color.opacity(0.16), lineWidth: 7)
            Circle()
                .trim(from: 0, to: max(0.02, review.score / 10))
                .stroke(color, style: StrokeStyle(lineWidth: 7, lineCap: .round))
                .rotationEffect(.degrees(-90))
            VStack(spacing: -2) {
                Text(mark).font(.system(size: 23, weight: .bold, design: .rounded)).monospacedDigit().foregroundStyle(Color.ink)
                Text(verbatim: "/10").font(.system(size: 11, weight: .semibold, design: .rounded)).foregroundStyle(Color.text2)
            }
        }
        .frame(width: Self.size, height: Self.size)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Score \(mark) out of 10")
    }
}
