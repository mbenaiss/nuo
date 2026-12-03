import Foundation
import Observation

/// What one list on screen shows of the conversations: its filters, the archive, the search.
@MainActor
@Observable
final class ThreadListState {
    var filter = ThreadFilter()
    var showsArchive = false
    var query = ""
    var dialogs = ThreadDialogs()
    private(set) var hits: [ConversationSearchHit] = []
    /// The query the hits answer: until then, no « nothing found ».
    private(set) var answered = ""

    var trimmed: String { query.trimmingCharacters(in: .whitespaces) }
    var searches: Bool { !trimmed.isEmpty }

    func sections(botId: String? = nil) -> [ThreadSection] {
        let store = ThreadsStore.shared
        var arrangement = store.arrangement
        if searches {
            let terms = ConversationSearchText.terms(trimmed)
            let titled = (store.conversations(botId: botId) + store.conversations(botId: botId, archived: true))
                .filter { ConversationSearchText.matches($0.title, terms) }
            let known = Set(titled.map(\.id))
            let said = hits.map { store.conversation(id: $0.id) ?? $0.conversation }.filter { !known.contains($0.id) && !store.isGone($0.id) }
            let found = store.items(titled + said).filter(filter.keeps)
            return found.isEmpty ? [] : [ThreadSection(id: "search", title: nil, items: found)]
        }
        if botId != nil, arrangement.grouping == .bot { arrangement.grouping = .date }
        return arrangement.sections(store.items(store.conversations(botId: botId, archived: showsArchive)).filter(filter.keeps))
    }

    /// Where the words were found, for a conversation whose title does not hold them.
    func snippet(_ id: String) -> String? {
        guard searches, let hit = hits.first(where: { $0.id == id }), let snippet = hit.snippet else { return nil }
        return (hit.role == .user ? String(localized: "You: ") : "") + ConversationSearchText.oneLine(snippet)
    }

    /// Titles are matched here at once; what was said is the gateway's to find.
    func search(api: any NuoAPI, botId: String? = nil) async {
        let text = trimmed
        guard text.count >= 2 else {
            hits = []
            answered = text
            return
        }
        try? await Task.sleep(for: .milliseconds(250))
        guard !Task.isCancelled else { return }
        let found = try? await api.searchConversations(text, botId: botId)
        guard !Task.isCancelled else { return }
        hits = found ?? []
        answered = text
    }

    /// Says why the list is empty, when it is.
    func emptyReason() -> (title: String, message: String?) {
        if searches { return (String(localized: "No Conversations"), String(localized: "No conversation mentions “\(trimmed)”. Try fewer words.")) }
        if !filter.isEmpty { return (String(localized: "Nothing matches these filters"), nil) }
        if showsArchive { return (String(localized: "No archived conversations"), String(localized: "An archived conversation leaves the list but the search still finds it.")) }
        return (String(localized: "No conversations yet"), ThreadsStore.shared.loadError ?? String(localized: "Start one with any of your bots: several can work at the same time."))
    }
}
