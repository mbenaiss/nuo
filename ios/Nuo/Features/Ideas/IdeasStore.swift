import Foundation
import Observation

/// The ideas, shared by the home, their library and their sheets.
@MainActor
@Observable
final class IdeasStore {
    static let shared = IdeasStore()

    private(set) var list: IdeaList?
    private(set) var error: String?
    /// What the gateway refused, for an alert.
    var failure: String?
    /// False on a gateway from before the ideas: nothing of them is shown.
    private(set) var available = true

    @ObservationIgnored private(set) var api: (any NuoIdeasAPI)?
    @ObservationIgnored private var loading: Task<Void, Never>?
    /// Bumped when the gateway changes: an answer from the one before is dropped, and a screen opened before there was
    /// one (a notification at launch) loads again.
    private(set) var generation = 0
    /// Bumped when a notification opens an idea that is already on screen: what the notification says is news to that screen.
    private(set) var visits = 0

    func attach(_ api: any NuoAPI) {
        generation += 1
        self.api = api as? any NuoIdeasAPI
        loading = nil
        list = nil
        error = nil
        available = self.api != nil
    }

    /// What a screen's loading depends on.
    func session(active: Bool = true) -> [Int] { [generation, active ? 1 : 0] }

    func idea(_ id: String) -> IdeaSummary? { list?.ideas.first { $0.id == id } }

    /// The post's subject, asked by the sheets for its name and emoji.
    func subject(of idea: IdeaSummary) -> IdeaSubject? { list?.subject(of: idea) }

    func visitAgain() { visits += 1 }

    func load() async {
        if let loading { return await loading.value }
        guard let api else { return }
        let asked = generation
        let task = Task {
            do {
                let fresh = try await api.ideas()
                guard asked == generation else { return }
                if fresh != list { list = fresh }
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

    /// Loads, then keeps up with the posts being read for as long as the screen shows.
    func follow() async {
        await load()
        while !Task.isCancelled, let delay = list?.refreshDelay {
            do { try await Task.sleep(for: delay) } catch { return }
            await load()
        }
    }

    /// Runs a change, then reads everything again; false when the gateway refused it.
    @discardableResult
    func change(_ body: @MainActor (any NuoIdeasAPI) async throws -> Void) async -> Bool {
        guard let api else { return false }
        do {
            try await body(api)
            await load()
            return true
        } catch {
            failure = error.localizedDescription
            Haptics.error()
            return false
        }
    }
}
