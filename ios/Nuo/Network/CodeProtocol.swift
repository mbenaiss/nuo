import Foundation

/// A git project the gateway follows, on its own machine or on one of the owner's computers (docs/protocol.md, "Code").
struct CodeProject: Codable, Identifiable, Hashable, Sendable {
    struct Preview: Codable, Hashable, Sendable {
        /// Typed in a terminal of the worktree; nil when the user starts the server themselves.
        var command: String?
        var url: String
    }

    var id: String
    var name: String
    var path: String
    /// `gateway`, or the id of a computer.
    var target: String
    var targetName: String
    var online: Bool
    var preview: Preview?
}

struct CodeWorktree: Codable, Identifiable, Hashable, Sendable {
    var path: String
    var main: Bool
    /// nil when no branch is checked out.
    var branch: String?
    var head: String?
    var upstream: String?
    /// Commits the remote branch does not have, and those it has that this one does not.
    var ahead: Int
    var behind: Int
    /// Files that differ from the last commit.
    var changed: Int
    /// Commits made since the default branch.
    var commits: Int
    var locked: Bool
    var missing: Bool

    var id: String { path }
    var folder: String { URL(filePath: path).lastPathComponent }
    var title: String { branch ?? head.map { String($0.prefix(8)) } ?? folder }
}

struct CodeWorktrees: Codable, Hashable, Sendable {
    var base: String?
    var worktrees: [CodeWorktree]
}

enum ChangeScope: String, CaseIterable, Sendable {
    case branch, uncommitted
}

struct CodeChange: Codable, Identifiable, Hashable, Sendable {
    enum Kind: String, Codable, Sendable {
        case added, modified, deleted, renamed, untracked

        /// A kind a newer gateway knows still shows as a change.
        init(from decoder: any Decoder) throws {
            self = Kind(rawValue: try decoder.singleValueContainer().decode(String.self)) ?? .modified
        }
    }

    var path: String
    var oldPath: String?
    var kind: Kind
    var added: Int?
    var removed: Int?
    var binary: Bool?

    var id: String { path }
    var name: String { path.split(separator: "/").last.map(String.init) ?? path }
    var folder: String { path.split(separator: "/").dropLast().joined(separator: "/") }
}

struct CodeChanges: Codable, Hashable, Sendable {
    var base: String?
    var files: [CodeChange]
    var added: Int
    var removed: Int
    var truncated: Bool?
}

struct CodePatch: Codable, Hashable, Sendable {
    var patch: String
    var truncated: Bool?
}

struct PullRequest: Codable, Hashable, Sendable {
    enum State: String, Codable, Sendable { case open, draft, merged, closed }
    enum Review: String, Codable, Sendable {
        case approved, required
        case changesRequested = "changes_requested"
    }

    struct Check: Codable, Hashable, Sendable {
        enum State: String, Codable, Sendable { case pending, passed, failed, skipped }
        var name: String
        var state: State
        var url: String?
    }

    var number: Int
    var title: String
    var url: String
    var state: State
    var base: String
    var head: String
    var review: Review?
    var conflicts: Bool
    var added: Int
    var removed: Int
    var checks: [Check]

    /// One word for all the checks: a failure first, then what still runs.
    var checksState: Check.State? {
        let ran = checks.filter { $0.state != .skipped }
        if ran.contains(where: { $0.state == .failed }) { return .failed }
        if ran.contains(where: { $0.state == .pending }) { return .pending }
        return ran.isEmpty ? nil : .passed
    }

    func count(_ state: Check.State) -> Int { checks.count { $0.state == state } }
}

struct PullRequestReply: Codable, Hashable, Sendable {
    var pullRequest: PullRequest?
    /// Why none can be read: `gh_missing`, `gh_login` or `not_github`; nil when the branch has none.
    var reason: String?
}

/// A line of a unified diff, with its number on each side.
struct PatchLine: Identifiable, Hashable, Sendable {
    enum Kind: Hashable, Sendable { case hunk, context, added, removed, note }

    let id: Int
    let kind: Kind
    let text: String
    var old: Int?
    var new: Int?

    /// The lines of one file's patch. What precedes the first hunk names the file, which the screen already does.
    static func parse(_ patch: String) -> [PatchLine] {
        var lines: [PatchLine] = []
        var old = 0, new = 0
        var inHunk = false
        // git ends each line with "\n"; a "\r" before it belongs to the file, and Swift reads both as one character.
        var rows = patch.utf8.split(separator: UInt8(ascii: "\n"), omittingEmptySubsequences: false).map { String(decoding: $0, as: UTF8.self) }
        if rows.last == "" { rows.removeLast() }
        for row in rows {
            func add(_ kind: Kind, _ text: some StringProtocol, old: Int? = nil, new: Int? = nil) {
                lines.append(PatchLine(id: lines.count, kind: kind, text: String(text).trimmingCharacters(in: CharacterSet(charactersIn: "\r")), old: old, new: new))
            }
            if row.hasPrefix("@@"), let start = starts(row) {
                (old, new) = start
                inHunk = true
                add(.hunk, row)
            } else if !inHunk {
                continue
            } else if row.hasPrefix("+") {
                add(.added, row.dropFirst(), new: new)
                new += 1
            } else if row.hasPrefix("-") {
                add(.removed, row.dropFirst(), old: old)
                old += 1
            } else if row.hasPrefix("\\") {
                add(.note, row.dropFirst().trimmingCharacters(in: .whitespaces))
            } else {
                add(.context, row.dropFirst(), old: old, new: new)
                old += 1
                new += 1
            }
        }
        return lines
    }

    /// `@@ -12,7 +12,9 @@ func price()`: where each side starts.
    private static func starts(_ row: String) -> (Int, Int)? {
        let parts = row.split(separator: " ")
        guard parts.count >= 3, parts[1].hasPrefix("-"), parts[2].hasPrefix("+") else { return nil }
        func first(_ part: Substring) -> Int? { part.dropFirst().split(separator: ",").first.flatMap { Int($0) } }
        guard let old = first(parts[1]), let new = first(parts[2]) else { return nil }
        return (old, new)
    }
}
