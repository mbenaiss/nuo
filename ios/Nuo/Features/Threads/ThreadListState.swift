import Foundation
import Observation

/// What one list on screen shows of the conversations: its filters, the archive, the search.
@MainActor
@Observable
final class ThreadListState {
    /// Set for the conversations of one project, which have their own order: by state first.
    let projectId: String?
    var projectArrangement = ThreadArrangement(sort: .activity, grouping: .status)
    var filter = ThreadFilter()
    var showsArchive = false
    var query = ""
    var dialogs = ThreadDialogs()
    private(set) var hits: [ConversationSearchHit] = []
    /// The query the hits answer: until then, no « nothing found ».
    private(set) var answered = ""
    /// The gateway could not answer the last query: the list then holds titles only.
    private(set) var searchFailed = false

    init(projectId: String? = nil) { self.projectId = projectId }

    var arrangement: ThreadArrangement { projectId == nil ? ThreadsStore.shared.arrangement : projectArrangement }

    var trimmed: String { query.trimmingCharacters(in: .whitespaces) }
    var searches: Bool { !trimmed.isEmpty }

    func sections(botId: String? = nil) -> [ThreadSection] {
        let store = ThreadsStore.shared
        var arrangement = arrangement
        func conversations(archived: Bool) -> [Conversation] { store.conversations(botId: botId, archived: archived).filter(isHere) }
        if searches {
            let terms = ConversationSearchText.terms(trimmed)
            let titled = (conversations(archived: false) + conversations(archived: true))
                .filter { ConversationSearchText.matches($0.title, terms) }
            let known = Set(titled.map(\.id))
            let said = hits.map { store.conversation(id: $0.id) ?? $0.conversation }.filter { !known.contains($0.id) && !store.isGone($0.id) && isHere($0) }
            let found = store.items(titled + said).filter(filter.keeps)
            return found.isEmpty ? [] : [ThreadSection(id: "search", title: nil, items: found)]
        }
        if botId != nil, arrangement.grouping == .bot { arrangement.grouping = .date }
        // Grouped by project, with no project left or on another gateway: one part that says « no project ».
        if arrangement.grouping == .project, ProjectsStore.shared.projects.isEmpty { arrangement.grouping = .date }
        return arrangement.sections(store.items(conversations(archived: showsArchive)).filter(filter.keeps))
    }

    private func isHere(_ conversation: Conversation) -> Bool { projectId == nil || conversation.projectId == projectId }

    /// A section that names the project makes its rows say something else.
    func showsProject(_ item: ThreadItem) -> Bool {
        projectId == nil && (arrangement.grouping != .project || searches || item.conversation.pinnedAt != nil)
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
            searchFailed = false
            answered = text
            return
        }
        try? await Task.sleep(for: .milliseconds(250))
        guard !Task.isCancelled else { return }
        let found = try? await api.searchConversations(text, botId: botId, projectId: projectId)
        guard !Task.isCancelled else { return }
        hits = found ?? []
        searchFailed = found == nil
        answered = text
    }

    /// Says why the list is empty, when it is.
    func emptyReason() -> (title: String, message: String?) {
        if searches, searchFailed { return (String(localized: "Search Unavailable"), String(localized: "The gateway isn't responding.")) }
        if searches { return (String(localized: "No Conversations"), String(localized: "No conversation mentions “\(trimmed)”. Try fewer words.")) }
        if !filter.isEmpty { return (String(localized: "Nothing matches these filters"), nil) }
        if showsArchive { return (String(localized: "No archived conversations"), String(localized: "An archived conversation leaves the list but the search still finds it.")) }
        if projectId != nil { return (String(localized: "No conversations in this project"), String(localized: "Start one here, or move one from the Conversations list.")) }
        return (String(localized: "No conversations yet"), ThreadsStore.shared.loadError ?? String(localized: "Start one with any of your bots: several can work at the same time."))
    }
}
