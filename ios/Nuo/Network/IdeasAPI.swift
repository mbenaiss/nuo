import Foundation

struct IdeaUse: Decodable, Sendable {
    /// What was done, in a sentence to show.
    var text: String
    var idea: Idea
}

struct IdeaImport: Decodable, Sendable {
    var found: Int
    var added: Int
}

/// The Reels the user keeps; separate from `NuoAPI` so the demo opts in.
protocol NuoIdeasAPI: Sendable {
    func ideas() async throws -> IdeaList
    func idea(id: String) async throws -> Idea
    func keepIdea(url: String, note: String?) async throws -> IdeaSummary
    /// Instagram's export as downloaded: its zip, or the JSON or HTML file inside.
    func importIdeas(_ archive: Data) async throws -> IdeaImport
    func placeIdea(id: String, subject: String) async throws -> IdeaSummary
    func retryIdea(id: String) async throws -> IdeaSummary
    /// Looks in the shops for the clothes of the post, again when it was done.
    func searchShops(ideaId: String) async throws -> Idea
    /// A new conversation with the main bot, which knows what the post says and shows.
    func discussIdea(id: String) async throws -> Conversation
    func setIdeaDone(id: String, done: Bool) async throws -> IdeaSummary
    func useIdea(id: String, action: IdeaAction, at: Date?) async throws -> IdeaUse
    func deleteIdea(id: String) async throws
    func renameIdeaSubject(id: String, name: String, emoji: String) async throws
    func mergeIdeaSubject(id: String, into: String) async throws
    func setIdeaNudges(_ on: Bool) async throws
}

extension NuoClient: NuoIdeasAPI {
    func ideas() async throws -> IdeaList { try await fetch("/api/ideas") }

    func idea(id: String) async throws -> Idea { try await fetch(Self.idea(id)) }

    /// Asked again every few seconds: an answer lost while the app was away must not hold the next one for long.
    private func fetch<T: Decodable>(_ path: String) async throws -> T {
        var request = try makeRequest("GET", path, body: Optional<String>.none)
        request.timeoutInterval = 10
        let (reply, _) = try await perform(request)
        do {
            return try NuoJSON.decoder().decode(T.self, from: reply)
        } catch {
            throw NuoError.decoding(String(describing: error).prefix(160).description)
        }
    }

    func keepIdea(url: String, note: String?) async throws -> IdeaSummary {
        struct Reply: Decodable { let idea: IdeaSummary }
        var body = ["url": url]
        body["note"] = note
        let reply: Reply = try await request("POST", "/api/ideas", body: body)
        return reply.idea
    }

    func importIdeas(_ archive: Data) async throws -> IdeaImport {
        var request = try makeRequest("POST", "/api/ideas/import", body: Optional<String>.none)
        request.httpBody = archive
        request.timeoutInterval = 300
        request.setValue("application/octet-stream", forHTTPHeaderField: "Content-Type")
        let (reply, _) = try await perform(request)
        do {
            return try NuoJSON.decoder().decode(IdeaImport.self, from: reply)
        } catch {
            throw NuoError.decoding(String(describing: error).prefix(160).description)
        }
    }

    func placeIdea(id: String, subject: String) async throws -> IdeaSummary {
        try await request("POST", Self.idea(id) + "/place", body: ["subject": subject])
    }

    func retryIdea(id: String) async throws -> IdeaSummary {
        try await request("POST", Self.idea(id) + "/retry", body: Optional<String>.none)
    }

    func searchShops(ideaId: String) async throws -> Idea {
        try await request("POST", Self.idea(ideaId) + "/finds", body: Optional<String>.none)
    }

    func discussIdea(id: String) async throws -> Conversation {
        try await request("POST", Self.idea(id) + "/conversation", body: [String: String]())
    }

    func setIdeaDone(id: String, done: Bool) async throws -> IdeaSummary {
        try await request("POST", Self.idea(id) + "/done", body: ["done": done])
    }

    func useIdea(id: String, action: IdeaAction, at: Date?) async throws -> IdeaUse {
        var body = ["action": action.rawValue]
        body["at"] = at.map(NuoJSON.formatDate)
        return try await request("POST", Self.idea(id) + "/use", body: body)
    }

    func deleteIdea(id: String) async throws { try await send("DELETE", Self.idea(id)) }

    func renameIdeaSubject(id: String, name: String, emoji: String) async throws {
        try await send("PATCH", "/api/ideas/subjects/\(id)", body: ["name": name, "emoji": emoji])
    }

    func mergeIdeaSubject(id: String, into: String) async throws {
        try await send("PATCH", "/api/ideas/subjects/\(id)", body: ["into": into])
    }

    func setIdeaNudges(_ on: Bool) async throws {
        try await send("PATCH", "/api/ideas/settings", body: ["nudges": on])
    }

    private static func idea(_ id: String) -> String {
        "/api/ideas/" + (id.addingPercentEncoding(withAllowedCharacters: .alphanumerics.union(CharacterSet(charactersIn: "-"))) ?? id)
    }
}
