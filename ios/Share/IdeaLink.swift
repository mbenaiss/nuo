import Foundation

/// An Instagram post in what was shared: Nuo reads it and files it by itself, with no bot to pick. The addresses are
/// those the gateway takes (gateway/src/ideas/links.ts).
enum IdeaLink {
    private static let post = #"^/([A-Za-z0-9._]+/)?(reels?|p|tv)/[A-Za-z0-9_-]{5,60}(/|$)"#
    /// What Instagram's own share button copies.
    private static let shared = #"^/share/((reel|p)/)?[A-Za-z0-9_-]{5,60}(/|$)"#

    static func isPost(_ url: URL) -> Bool {
        guard ["http", "https"].contains(url.scheme?.lowercased() ?? ""), url.port == nil,
              ["instagram.com", "www.instagram.com", "m.instagram.com"].contains(url.host()?.lowercased() ?? "") else { return false }
        let path = url.path(percentEncoded: true)
        return matches(path, post) || matches(path, shared)
    }

    /// The only post of the share, given as links and texts; nil when it holds none, or several.
    static func only(in texts: [String]) -> URL? {
        let posts = texts.flatMap(posts(in:))
        guard let first = posts.first, posts.allSatisfy({ key($0) == key(first) }) else { return nil }
        return first
    }

    private static func posts(in text: String) -> [URL] {
        var found: [URL] = [], rest = text[...]
        while let range = rest.range(of: #"https?://[^\s"'<>]+"#, options: [.regularExpression, .caseInsensitive]) {
            if let url = URL(string: String(rest[range])), isPost(url) { found.append(url) }
            rest = rest[range.upperBound...]
        }
        return found
    }

    /// The post's code, whatever the way the link was copied.
    private static func key(_ url: URL) -> String { url.pathComponents.last { $0 != "/" } ?? "" }

    private static func matches(_ path: String, _ pattern: String) -> Bool { path.range(of: pattern, options: .regularExpression) != nil }
}
