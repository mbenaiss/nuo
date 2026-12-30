import Foundation

/// The cards the user keeps with a heart; separate from `NuoAPI` so the demo opts in.
protocol NuoFavoritesAPI: Sendable {
    func favorites() async throws -> [Favorite]
    /// The favorite as the gateway keeps it; one with the same key is replaced.
    func keepFavorite(_ favorite: Favorite) async throws -> Favorite
    func removeFavorite(key: String) async throws
}

extension NuoClient: NuoFavoritesAPI {
    func favorites() async throws -> [Favorite] {
        struct Reply: Decodable { let favorites: [Favorite] }
        let reply: Reply = try await request("GET", "/api/favorites")
        return reply.favorites
    }

    func keepFavorite(_ favorite: Favorite) async throws -> Favorite {
        try await request("PUT", "/api/favorites", body: favorite)
    }

    func removeFavorite(key: String) async throws {
        try await send("DELETE", "/api/favorites?key=\(key.addingPercentEncoding(withAllowedCharacters: .urlQueryValueAllowed) ?? key)")
    }
}
