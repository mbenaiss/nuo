import Foundation

/// Every conversation known here, from the lists fetched and the events received since. What changes while a list is on
/// its way is newer than that list, which was read on the gateway before it.
struct ThreadLedger {
    private(set) var conversations: [String: Conversation] = [:]
    private var clock = 0
    private var changed: [String: Int] = [:]

    /// Taken before asking for a list, given back to `merge` with it.
    var mark: Int { clock }

    init(_ conversations: [Conversation] = []) {
        for conversation in conversations { self.conversations[conversation.id] = conversation }
    }

    /// Returns the change's number, for `restore`.
    @discardableResult
    mutating func set(_ conversation: Conversation) -> Int {
        conversations[conversation.id] = conversation
        return touch(conversation.id)
    }

    @discardableResult
    mutating func remove(_ id: String) -> Int {
        conversations[id] = nil
        return touch(id)
    }

    func isGone(_ id: String) -> Bool { conversations[id] == nil && changed[id] != nil }

    /// Puts back what a refused change replaced, unless something newer came since.
    mutating func restore(_ previous: Conversation, ifStill change: Int) {
        guard changed[previous.id] == change else { return }
        set(previous)
    }

    /// `archived`: which of the two lists this is. Nothing of the other one is touched.
    mutating func merge(_ fresh: [Conversation], archived: Bool, since mark: Int) {
        func isNewer(_ id: String) -> Bool { (changed[id] ?? 0) > mark }
        let listed = Set(fresh.map(\.id))
        for (id, conversation) in conversations where (conversation.archivedAt != nil) == archived && !listed.contains(id) && !isNewer(id) {
            conversations[id] = nil
        }
        for conversation in fresh where (conversation.archivedAt != nil) == archived && !isNewer(conversation.id) {
            conversations[conversation.id] = conversation
        }
    }

    private mutating func touch(_ id: String) -> Int {
        clock += 1
        changed[id] = clock
        return clock
    }
}

extension Conversation {
    /// Something came in to read. False when the user marked it unread themselves, which the chat on screen must not undo.
    func hasNews(since known: Conversation?) -> Bool {
        unread == true && (known?.unread != true || known?.lastTurn != lastTurn)
    }

    /// As the gateway does it: what is put away is dealt with, neither on top nor waiting to be read.
    func applying(_ change: ConversationChange) -> Conversation {
        var next = self
        if let title = change.title { next.title = title }
        if let pinned = change.pinned { next.pinnedAt = pinned ? pinnedAt ?? Date() : nil }
        if let archived = change.archived {
            next.archivedAt = archived ? archivedAt ?? Date() : nil
            if archived {
                next.pinnedAt = nil
                next.unread = false
            }
        }
        if let unread = change.unread { next.unread = unread }
        if let projectId = change.projectId { next.projectId = projectId }
        return next
    }
}

/// The title in an editable field. One that arrives from the gateway while the field is focused, but untouched, must not
/// be sent back over as the older one: a title given by hand is never replaced afterwards.
struct TitleDraft: Equatable {
    var text = ""
    private var shown = ""

    mutating func receive(_ title: String) {
        guard text == shown else { return }
        text = title
        shown = title
    }

    /// What the user typed and has not been sent yet. An emptied field goes back to the current title.
    mutating func take(current: String) -> String? {
        guard text != shown else { return nil }
        let typed = text.replacingOccurrences(of: "\n", with: " ").trimmingCharacters(in: .whitespacesAndNewlines)
        text = typed.isEmpty ? current : typed
        shown = text
        return typed.isEmpty ? nil : typed
    }
}
