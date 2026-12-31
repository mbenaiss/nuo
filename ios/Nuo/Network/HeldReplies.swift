import Foundation

/// The last large replies, decoded, with the tag the gateway gave them. Asked again with that tag, a reply that has not
/// changed comes back as an empty 304: nothing to download nor to decode, and the views get the very value they show.
/// In memory only, gone with the client.
final class HeldReplies: @unchecked Sendable {
    struct Held {
        let tag: String
        let value: Any
    }

    /// A few lists and the last conversations opened.
    private let limit: Int
    private let lock = NSLock()
    private var replies: [String: Held] = [:]
    /// Paths from the least to the most recently used.
    private var order: [String] = []

    init(limit: Int = 12) { self.limit = limit }

    func reply(_ path: String) -> Held? {
        lock.withLock {
            guard let held = replies[path] else { return nil }
            touch(path)
            return held
        }
    }

    /// A reply without a tag (small, or from an older gateway) replaces the one held: that one is out of date.
    func keep(_ value: Any, tag: String?, for path: String) {
        lock.withLock {
            guard let tag else { return drop(path) }
            replies[path] = Held(tag: tag, value: value)
            touch(path)
            if order.count > limit { drop(order[0]) }
        }
    }

    /// What was deleted on the gateway, a secret conversation above all, does not stay here.
    func forget(under path: String) {
        lock.withLock {
            for held in order where held == path || held.hasPrefix(path + "/") { drop(held) }
        }
    }

    private func touch(_ path: String) {
        order.removeAll { $0 == path }
        order.append(path)
    }

    private func drop(_ path: String) {
        replies[path] = nil
        order.removeAll { $0 == path }
    }
}
