import SwiftUI

/// Every card kept with a heart, whatever it shows, with a filter for each kind present.
struct FavoritesView: View {
    @State private var search = ""
    @State private var kind: FavoriteKind?
    @State private var article: OpenedArticle?
    /// Hearts taken off on this screen: their rows stay until it is left, to be put back.
    @State private var dropped: [String: Favorite] = [:]
    @Environment(\.openURL) private var openURL
    private let store = FavoritesStore.shared

    private struct OpenedArticle: Identifiable {
        let article: ArticlePayload
        let favorite: Favorite
        var id: String { favorite.key }
    }

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: Spacing.md) {
                if let error = store.error, !store.list.isEmpty { StaleBanner(message: error) { Task { await store.load() } } }
                if shown.isEmpty {
                    empty
                } else {
                    if shown.kinds.count > 1 { filters }
                    let found = shown.matching(search, kind: kind)
                    if found.isEmpty {
                        WorkspaceEmptyState(symbol: "magnifyingglass", title: String(localized: "No favorite with these words"))
                    } else {
                        rows(found)
                    }
                }
            }
            .padding(.horizontal, Spacing.gutter)
            .padding(.vertical, Spacing.sm)
            .frame(maxWidth: 760)
            .frame(maxWidth: .infinity)
        }
        .background(Color.canvas)
        .navigationTitle("Favorites")
        #if os(iOS)
        .navigationBarTitleDisplayMode(.large)
        #endif
        .searchable(text: $search, prompt: "Search your favorites")
        .refreshable {
            dropped = [:]
            await store.load()
        }
        .task { await store.load() }
        .onChange(of: store.list) { before, now in
            // Another gateway or profile: nothing of the one before stays.
            guard store.available else { return dropped = [:] }
            let kept = Set(now.map(\.key))
            for favorite in before where !kept.contains(favorite.key) { dropped[favorite.key] = favorite }
            // A filter left without a row would show an empty screen.
            if let kind, !shown.kinds.contains(kind) { self.kind = nil }
        }
        .sheet(item: $article) { opened in
            ArticleSheet(article: opened.article)
                .environment(\.articleOrigin, opened.favorite.conversationId.map { .conversation($0) })
                .environment(\.keepsFavorites, true)
                .environment(\.cardText, opened.favorite.card)
        }
        .asksInNewThread()
    }

    private var shown: [Favorite] {
        let gone = dropped.values.filter { !store.contains($0.key) }
        return gone.isEmpty ? store.list : (store.list + gone).sorted { $0.savedAt > $1.savedAt }
    }

    @ViewBuilder private var empty: some View {
        if let error = store.error {
            WorkspaceEmptyState(symbol: "icloud.slash", title: String(localized: "Your favorites didn't load"), message: error)
            Button("Try Again") { Task { await store.load() } }.buttonStyle(.bordered).frame(maxWidth: .infinity)
        } else {
            WorkspaceEmptyState(symbol: "heart", title: String(localized: "Nothing here yet"),
                                message: String(localized: "Tap the heart on a card of a conversation: an article, a trip, a recipe, an idea…"))
                .padding(.top, 40)
        }
    }

    private var filters: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: Spacing.xs) {
                filter(nil, title: String(localized: "All"))
                ForEach(shown.kinds, id: \.self) { filter($0, title: $0.label) }
            }
        }
        .scrollClipDisabled()
    }

    private func filter(_ value: FavoriteKind?, title: String) -> some View {
        Button {
            Haptics.selection()
            withAnimation(.easeOut(duration: 0.2)) { kind = value }
        } label: {
            FilterChip(title: title, symbol: value?.symbol, active: kind == value)
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(kind == value ? .isSelected : [])
    }

    private func rows(_ favorites: [Favorite]) -> some View {
        LazyVStack(spacing: 0) {
            ForEach(favorites) { favorite in
                if favorite.id != favorites.first?.id { Divider().overlay(Color.line).padding(.leading, 84) }
                HStack(spacing: 0) {
                    opener(favorite)
                    HeartButton(key: favorite.key, title: favorite.title) {
                        var again = favorite
                        again.savedAt = .now
                        return again
                    }
                    .padding(.trailing, Spacing.sm)
                }
            }
        }
        .groupCard()
    }

    @ViewBuilder private func opener(_ favorite: Favorite) -> some View {
        if let payload = favorite.article {
            Button {
                Haptics.tap()
                article = OpenedArticle(article: payload, favorite: favorite)
            } label: { FavoriteRow(favorite: favorite) }
                .buttonStyle(.plain)
        } else if favorite.blocks.isEmpty, favorite.ideaId == nil, let link = favorite.link {
            Button { openURL(link) } label: { FavoriteRow(favorite: favorite) }
                .buttonStyle(.plain)
        } else {
            NavigationLink(value: favorite.ideaId.map(Route.idea) ?? .favorite(favorite.key)) { FavoriteRow(favorite: favorite) }
                .buttonStyle(.plain)
        }
    }
}

private struct FavoriteRow: View {
    let favorite: Favorite

    var body: some View {
        HStack(spacing: Spacing.sm) {
            Group {
                if let image = favorite.image {
                    RemoteImage(url: ArticlePayload.secureImage(image), maxPixel: 240)
                } else {
                    Color.accentSoft.overlay { Image(systemName: favorite.kind.symbol).font(.title3.weight(.medium)).foregroundStyle(Color.accentInk) }
                }
            }
            .frame(width: 60, height: 60)
            .clipShape(RoundedRectangle(cornerRadius: Radius.xs, style: .continuous))
            .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text(favorite.title).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink).lineLimit(2)
                if let detail = favorite.detail { Text(detail).font(.footnote).foregroundStyle(Color.text2).lineLimit(2) }
            }
            .multilineTextAlignment(.leading)
            Spacer(minLength: 0)
        }
        .padding(Spacing.sm)
        .contentShape(Rectangle())
    }
}

/// One favorite: its card as the bot made it, and the way back to where it was said.
struct FavoriteView: View {
    let key: String
    /// Still shown once its heart is taken off.
    @State private var opened: Favorite?
    @Environment(\.openURL) private var openURL
    private let store = FavoritesStore.shared

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Spacing.md) {
                if let favorite = opened ?? store.favorite(key) {
                    let blocks = favorite.blocks
                    if blocks.isEmpty {
                        FavoriteRow(favorite: favorite).groupCard()
                    } else {
                        ForEach(Array(blocks.enumerated()), id: \.offset) { _, block in BlockView(block: block) }
                            .environment(\.cardText, favorite.card)
                            .environment(\.articleOrigin, favorite.conversationId.map { .conversation($0) })
                            .environment(\.keepsFavorites, true)
                    }
                    links(favorite)
                } else {
                    WorkspaceEmptyState(symbol: "heart.slash", title: String(localized: "This favorite is no longer here"))
                }
            }
            .padding(Spacing.gutter)
            .frame(maxWidth: 760)
            .frame(maxWidth: .infinity)
        }
        .background(Color.canvas)
        .navigationTitle(opened?.title ?? "")
        #if os(iOS)
        .navigationBarTitleDisplayMode(.inline)
        #endif
        .onAppear { opened = opened ?? store.favorite(key) }
        .asksInNewThread()
    }

    private func links(_ favorite: Favorite) -> some View {
        HStack(spacing: Spacing.xs) {
            if let id = favorite.conversationId {
                Button {
                    Haptics.tap()
                    AppRouter.shared.open(url: NuoLink.conversation(id: id, botId: nil).url)
                } label: { ChipButtonLabel(title: String(localized: "Open the conversation"), symbol: "bubble.left") }
            }
            if let link = favorite.link {
                Button { openURL(link) } label: { ChipButtonLabel(title: String(localized: "Open the page"), symbol: "arrow.up.right") }
            }
            Spacer(minLength: 0)
        }
        .buttonStyle(.plain)
    }
}

private extension View {
    /// What a card sends to its bot starts a conversation here, with the bot the user picks.
    func asksInNewThread() -> some View { modifier(NewThreadAsk()) }
}

private struct NewThreadAsk: ViewModifier {
    @State private var ask: IdeaAsk?

    func body(content: Content) -> some View {
        let start: @MainActor (String) -> Void = { text in
            Task {
                // Often sent from a card's own sheet as it closes, and a sheet shown before it is gone is dropped.
                try? await Task.sleep(for: .milliseconds(600))
                ask = IdeaAsk(text: text)
            }
        }
        content
            .environment(\.sendCardPrompt, CardPromptSender(send: start, answer: start))
            .ideaAsk($ask)
    }
}

/// On the home once something is kept.
struct FavoritesHomeCard: View {
    private let store = FavoritesStore.shared

    var body: some View {
        if store.available, let latest = store.list.first {
            NavigationLink(value: Route.favorites) {
                HStack(spacing: 12) {
                    Image(systemName: "heart")
                        .font(.body.weight(.medium))
                        .foregroundStyle(Color.accentInk)
                        .frame(width: 38, height: 38)
                        .background(Color.accentSoft, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                    VStack(alignment: .leading, spacing: 2) {
                        Text("Favorites").font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                        Text(latest.title).font(.subheadline).foregroundStyle(Color.text2).lineLimit(1)
                    }
                    Spacer(minLength: 0)
                    Text(store.list.count.formatted()).font(.subheadline.monospacedDigit()).foregroundStyle(Color.text2)
                    Image(systemName: "chevron.right").font(.caption.weight(.semibold)).foregroundStyle(Color.text3)
                }
                .padding(12)
                .background(Color.card, in: RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: Radius.md, style: .continuous).strokeBorder(Color.line))
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
        }
    }
}
