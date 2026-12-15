import Foundation

/// A share the sheet leaves for the app to send, in the app group: a bot with full access or one that reaches every
/// bot refuses the share token (docs/protocol.md, "Extension tokens"), so the app sends it with its own token.
struct ShareHandoff: Codable, Sendable {
    struct File: Codable, Sendable {
        /// `image` (a JPEG) or `file`.
        let kind: String
        let mime: String
        let name: String
        /// Name of the copy in the hand-off's folder.
        let storedName: String
    }

    let botId: String
    let text: String
    let continueLast: Bool
    let files: [File]

    private static let manifestName = "handoff.json"
    /// Long enough to sign in again before the app picks it up.
    private static let lifetime: TimeInterval = 24 * 3600

    private static var root: URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: AppIdentity.appGroup)?
            .appending(path: "share-handoff", directoryHint: .isDirectory)
    }

    /// Only ids this type made: a link cannot point the app at another folder.
    private static func directory(_ id: String) -> URL? {
        guard UUID(uuidString: id) != nil else { return nil }
        return root?.appending(path: id, directoryHint: .isDirectory)
    }

    /// Copies the files next to the hand-off; returns its id, for `nuo://share/<id>`.
    static func save(botId: String, text: String, continueLast: Bool, files: [(url: URL, kind: String, mime: String, name: String)]) throws -> String {
        purgeStale()
        let id = UUID().uuidString
        guard let folder = directory(id) else { throw CocoaError(.fileNoSuchFile) }
        let manager = FileManager.default
        try manager.createDirectory(at: folder, withIntermediateDirectories: true)
        do {
            var stored: [File] = []
            for (index, file) in files.enumerated() {
                let storedName = "\(index)-\(UUID().uuidString)"
                try manager.copyItem(at: file.url, to: folder.appending(path: storedName))
                stored.append(File(kind: file.kind, mime: file.mime, name: file.name, storedName: storedName))
            }
            let handoff = ShareHandoff(botId: botId, text: text, continueLast: continueLast, files: stored)
            try JSONEncoder().encode(handoff).write(to: folder.appending(path: manifestName), options: .atomic)
        } catch {
            try? manager.removeItem(at: folder)
            throw error
        }
        return id
    }

    /// The hand-off, without its files, to route it before reading them.
    static func peek(_ id: String) -> ShareHandoff? {
        guard let folder = directory(id), let data = try? Data(contentsOf: folder.appending(path: manifestName)) else { return nil }
        return try? JSONDecoder().decode(ShareHandoff.self, from: data)
    }

    /// The hand-off and the bytes of its files, removed from the app group: it is sent once.
    static func take(_ id: String) -> (handoff: ShareHandoff, files: [(file: File, data: Data)])? {
        guard let folder = directory(id), let handoff = peek(id) else { return nil }
        defer { try? FileManager.default.removeItem(at: folder) }
        let files = handoff.files.compactMap { file in
            (try? Data(contentsOf: folder.appending(path: file.storedName))).map { (file, $0) }
        }
        return (handoff, files)
    }

    private static func purgeStale() {
        guard let root else { return }
        let manager = FileManager.default
        let folders = (try? manager.contentsOfDirectory(at: root, includingPropertiesForKeys: [.creationDateKey])) ?? []
        for folder in folders {
            let created = (try? folder.resourceValues(forKeys: [.creationDateKey]))?.creationDate ?? .distantPast
            if Date().timeIntervalSince(created) > lifetime { try? manager.removeItem(at: folder) }
        }
    }
}
