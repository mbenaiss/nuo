import Foundation
import Observation

/// What the user keeps with a heart, shared by the cards, the home and the list.
@MainActor
@Observable
final class FavoritesStore {
    static let shared = FavoritesStore()

    /// The latest first.
    private(set) var list: [Favorite] = []
    private(set) var error: String?
    /// True once the gateway has answered: one from before the favorites shows no heart.
    private(set) var available = false
    private var keys: Set<String> = []

    @ObservationIgnored private var api: (any NuoFavoritesAPI)?
    @ObservationIgnored private var loading: Task<Void, Never>?
    /// Bumped when the gateway changes: an answer from the one before is dropped.
    @ObservationIgnored private var generation = 0
    /// Bumped by a tap: a list asked before it does not undo it.
    @ObservationIgnored private var changes = 0
    /// Taps are sent one after the other, so that the last one wins.
    @ObservationIgnored private var sending: Task<Void, any Error>?

    func attach(_ api: any NuoAPI) {
        generation += 1
        self.api = api as? any NuoFavoritesAPI
        loading = nil
        sending = nil
        show([])
        error = nil
        available = false
    }

    func contains(_ key: String) -> Bool { keys.contains(key) }

    func favorite(_ key: String) -> Favorite? { list.first { $0.key == key } }

    func load() async {
        if let loading { return await loading.value }
        guard let api else { return }
        let asked = generation
        let task = Task {
            do {
                var fresh: [Favorite]
                var seen: Int
                repeat {
                    _ = await sending?.result
                    seen = changes
                    fresh = try await api.favorites()
                } while seen != changes && asked == generation
                guard asked == generation else { return }
                if fresh != list { show(fresh) }
                error = nil
                available = true
            } catch is CancellationError {
            } catch NuoError.notFound {
                if asked == generation { available = false }
            } catch {
                if asked == generation { self.error = error.localizedDescription }
            }
        }
        loading = task
        await task.value
        if asked == generation { loading = nil }
    }

    /// The heart answers at once; it goes back to what it was when the gateway refuses.
    func toggle(_ favorite: Favorite) async throws {
        guard let api else { return }
        let asked = generation
        let before = self.favorite(favorite.key)
        let previous = sending
        put(before == nil ? favorite : nil, key: favorite.key)
        let task = Task<Void, any Error> {
            _ = await previous?.result
            if before != nil { return try await api.removeFavorite(key: favorite.key) }
            let kept = try await api.keepFavorite(favorite)
            if asked == generation, contains(kept.key) { put(kept, key: kept.key) }
        }
        sending = task
        do {
            try await task.value
        } catch {
            if asked == generation, contains(favorite.key) == (before == nil) { put(before, key: favorite.key) }
            throw error
        }
    }

    private func put(_ favorite: Favorite?, key: String) {
        changes += 1
        var list = list.filter { $0.key != key }
        if let favorite { list.insert(favorite, at: list.firstIndex { $0.savedAt < favorite.savedAt } ?? list.endIndex) }
        show(list)
    }

    private func show(_ favorites: [Favorite]) {
        list = favorites
        keys = Set(favorites.map(\.key))
    }
}
