import Foundation

/// `PATCH /api/code/projects/:id`: only what changes is sent; `.some(nil)` takes the preview away.
struct CodeProjectChange: Encodable, Sendable {
    var name: String?
    var preview: CodeProject.Preview??

    private enum Key: String, CodingKey { case name, preview }

    func encode(to encoder: any Encoder) throws {
        var container = encoder.container(keyedBy: Key.self)
        try container.encodeIfPresent(name, forKey: .name)
        if let preview { try container.encode(preview, forKey: .preview) }
    }
}

/// The owner's git projects; separate from `NuoAPI` so the demo backend opts in here.
protocol NuoCodeAPI: Sendable {
    func codeProjects() async throws -> [CodeProject]
    func addCodeProject(path: String, target: String) async throws -> CodeProject
    func updateCodeProject(id: String, _ change: CodeProjectChange) async throws -> CodeProject
    func removeCodeProject(id: String) async throws
    func codeWorktrees(project: String) async throws -> CodeWorktrees
    func createCodeWorktree(project: String, branch: String) async throws -> CodeWorktree
    func removeCodeWorktree(project: String, path: String, force: Bool) async throws
    func codeChanges(project: String, path: String, scope: ChangeScope) async throws -> CodeChanges
    func codeDiff(project: String, path: String, scope: ChangeScope, file: String) async throws -> CodePatch
    func codePullRequest(project: String, path: String) async throws -> PullRequestReply
    /// Whether the development server answers; `wait` gives it the time to start.
    func codePreviewAnswers(project: String, wait: Bool) async throws -> Bool
    func attachWorktree(_ worktree: ConversationWorktree?, conversation: String) async throws -> Conversation
}

extension NuoClient: NuoCodeAPI {
    private static func query(_ items: [String: String]) -> String {
        var components = URLComponents()
        components.queryItems = items.sorted { $0.key < $1.key }.map { URLQueryItem(name: $0.key, value: $0.value) }
        // Left as it is by Foundation, and read as a space by the gateway.
        return (components.percentEncodedQuery ?? "").replacingOccurrences(of: "+", with: "%2B")
    }

    /// Git fetches, checks out or starts a server first: longer than a usual request, and not to be sent twice.
    private func patient<Reply: Decodable, Body: Encodable>(_ method: String, _ path: String, body: Body?) async throws -> Reply {
        var request = try makeRequest(method, path, body: body)
        request.timeoutInterval = 360
        let (data, _) = try await perform(request, replayable: false)
        return try NuoJSON.decoder().decode(Reply.self, from: data)
    }

    func codeProjects() async throws -> [CodeProject] { try await request("GET", "/api/code/projects") }

    func addCodeProject(path: String, target: String) async throws -> CodeProject {
        try await request("POST", "/api/code/projects", body: ["path": path, "target": target])
    }

    func updateCodeProject(id: String, _ change: CodeProjectChange) async throws -> CodeProject {
        try await request("PATCH", "/api/code/projects/\(id)", body: change)
    }

    func removeCodeProject(id: String) async throws { try await send("DELETE", "/api/code/projects/\(id)") }
    func codeWorktrees(project: String) async throws -> CodeWorktrees { try await request("GET", "/api/code/projects/\(project)/worktrees") }

    func createCodeWorktree(project: String, branch: String) async throws -> CodeWorktree {
        try await patient("POST", "/api/code/projects/\(project)/worktrees", body: ["branch": branch])
    }

    func removeCodeWorktree(project: String, path: String, force: Bool) async throws {
        try await send("DELETE", "/api/code/projects/\(project)/worktrees?\(Self.query(["path": path, "force": force ? "1" : "0"]))")
    }

    func codeChanges(project: String, path: String, scope: ChangeScope) async throws -> CodeChanges {
        try await request("GET", "/api/code/projects/\(project)/changes?\(Self.query(["path": path, "scope": scope.rawValue]))")
    }

    func codeDiff(project: String, path: String, scope: ChangeScope, file: String) async throws -> CodePatch {
        try await request("GET", "/api/code/projects/\(project)/diff?\(Self.query(["path": path, "scope": scope.rawValue, "file": file]))")
    }

    func codePullRequest(project: String, path: String) async throws -> PullRequestReply {
        try await request("GET", "/api/code/projects/\(project)/pull-request?\(Self.query(["path": path]))")
    }

    func codePreviewAnswers(project: String, wait: Bool) async throws -> Bool {
        struct Reply: Decodable { let answers: Bool }
        let reply: Reply = try await patient("GET", "/api/code/projects/\(project)/preview?wait=\(wait ? 1 : 0)", body: Optional<String>.none)
        return reply.answers
    }

    func attachWorktree(_ worktree: ConversationWorktree?, conversation: String) async throws -> Conversation {
        struct Body: Encodable { let projectId: String?, path: String? }
        return try await request("PUT", "/api/code/conversations/\(conversation)", body: Body(projectId: worktree?.projectId, path: worktree?.path))
    }
}
