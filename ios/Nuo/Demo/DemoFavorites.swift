import Foundation

/// `-demo`: an article, a place and an idea already kept.
actor DemoFavorites {
    static let shared = DemoFavorites()

    private var kept: [Favorite]

    private init() {
        let jacket = ArticlePayload(
            name: String(localized: "Suede jacket"), brand: "Atelier Nord", price: "349 €", url: "https://example.com/jacket",
            colors: [ArticleColor(name: "camel", hex: 0xB58B5A)])
        let view = "::place {\"name\":\"Miradouro da Graça\",\"address\":\"Calçada da Graça, Lisboa\",\"rating\":\"4.7\",\"latitude\":38.7163,\"longitude\":-9.1316}"
        let pasta = IdeaPayload(id: DemoIdeas.pasta, title: String(localized: "Lemon pasta in 15 minutes"), subject: String(localized: "Recipes"), image: "/demo/idea-1.jpg")
        let cards = [jacket.favorite, ResponseBlockParser.parse(view).first?.favorite, pasta.favorite].compactMap { $0 }
        kept = cards.enumerated().map { index, card in
            card.favorite(in: view, conversationId: nil, now: .now.addingTimeInterval(-Double(index + 1) * 50_000))
        }
    }

    func list() -> [Favorite] { kept }

    func keep(_ favorite: Favorite) -> Favorite {
        remove(favorite.key)
        kept.insert(favorite, at: 0)
        return favorite
    }

    func remove(_ key: String) { kept.removeAll { $0.key == key } }
}

extension DemoBackend: NuoFavoritesAPI {
    func favorites() async throws -> [Favorite] { await DemoFavorites.shared.list() }
    func keepFavorite(_ favorite: Favorite) async throws -> Favorite { await DemoFavorites.shared.keep(favorite) }
    func removeFavorite(key: String) async throws { await DemoFavorites.shared.remove(key) }
}
