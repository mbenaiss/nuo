import SwiftUI

extension EnvironmentValues {
    /// False where nothing is kept: a secret conversation, and every screen that has no favorites.
    @Entry var keepsFavorites = false
    /// The finished message a card belongs to, which holds the marker that draws it again.
    @Entry var cardText: String?
}

/// The heart of a card, which keeps it in the favorites. Shows nothing for a card that cannot be kept.
struct FavoriteButton: View {
    let favorite: CardFavorite?
    var look = HeartButton.Look.plain
    @Environment(\.keepsFavorites) private var keeps
    @Environment(\.cardText) private var text
    @Environment(\.articleOrigin) private var origin

    var body: some View {
        if let favorite, keeps, FavoritesStore.shared.available, text != nil || favorite.marker != nil {
            HeartButton(key: favorite.key, title: favorite.title, look: look) {
                favorite.favorite(in: text, conversationId: origin?.conversationId)
            }
        }
    }
}

struct HeartButton: View {
    enum Look {
        /// Beside a title.
        case plain
        /// Over a photo.
        case photo
        /// In a bar, which sizes it.
        case bar
    }

    let key: String
    let title: String
    var look = Look.plain
    let favorite: () -> Favorite
    @State private var failure: String?
    private let store = FavoritesStore.shared

    private static let red = Color(hex: 0xF0394D)
    private static let target: CGFloat = 44
    /// The room it takes beside a title; the tap target runs over the space around.
    private static let plainSize: CGFloat = 24

    var body: some View {
        let kept = store.contains(key)
        Button { toggle() } label: { label(kept) }
            .buttonStyle(.plain)
            .padding(look == .plain ? (Self.plainSize - Self.target) / 2 : 0)
            .accessibilityLabel(kept ? String(localized: "Remove “\(title)” from Favorites") : String(localized: "Add “\(title)” to Favorites"))
            .help(kept ? String(localized: "Remove from Favorites") : String(localized: "Add to Favorites"))
            .alert("The favorite wasn't saved", isPresented: Binding(get: { failure != nil }, set: { if !$0 { failure = nil } })) {
                Button("OK", role: .cancel) {}
            } message: {
                Text(failure ?? "")
            }
    }

    @ViewBuilder private func label(_ kept: Bool) -> some View {
        let heart = Image(systemName: kept ? "heart.fill" : "heart").contentTransition(.symbolEffect(.replace))
        switch look {
        case .plain:
            heart
                .font(.body.weight(.semibold))
                .foregroundStyle(kept ? Self.red : Color.text2)
                .frame(width: Self.target, height: Self.target)
                .contentShape(Rectangle())
        case .photo:
            heart
                .font(.subheadline.weight(.bold))
                .foregroundStyle(kept ? Self.red : Color.white)
                .frame(width: 34, height: 34)
                // Photos stay light in dark mode: white under a red heart, dark under a white one.
                .background(kept ? Color.white : Color.black.opacity(0.45), in: Circle())
                .frame(width: Self.target, height: Self.target)
                .contentShape(Rectangle())
        case .bar:
            heart.foregroundStyle(kept ? Self.red : Color.ink)
        }
    }

    private func toggle() {
        Haptics.tap()
        let favorite = self.favorite()
        Task {
            do {
                try await store.toggle(favorite)
            } catch {
                Haptics.error()
                failure = error.localizedDescription
            }
        }
    }
}
