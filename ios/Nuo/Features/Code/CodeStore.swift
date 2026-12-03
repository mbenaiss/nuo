import Foundation
import Observation

/// The owner's git projects, shared by the Code screen and the conversations.
@MainActor
@Observable
final class CodeStore {
    static let shared = CodeStore()

    private(set) var projects: [CodeProject] = []
    private(set) var loaded = false
    private(set) var error: String?

    func project(_ id: String?) -> CodeProject? { projects.first { $0.id == id } }

    func load(_ session: SessionStore) async {
        guard let api = session.api as? any NuoCodeAPI else { return }
        do {
            projects = try await api.codeProjects()
            error = nil
        } catch NuoError.notFound {
            // A gateway not yet updated.
            projects = []
            error = String(localized: "Update the gateway to follow your repositories here.")
        } catch is CancellationError {
            return
        } catch {
            self.error = error.localizedDescription
        }
        loaded = true
    }

    func put(_ project: CodeProject) {
        if let index = projects.firstIndex(where: { $0.id == project.id }) { projects[index] = project } else { projects.append(project) }
    }

    func drop(_ id: String) { projects.removeAll { $0.id == id } }
}

/// What a worktree holds: its changed files, the diff of those unfolded, and its pull request.
@MainActor
@Observable
final class WorktreeModel {
    enum Diff {
        case loading
        case lines([PatchLine], truncated: Bool)
        case failed(String)
    }

    let projectId: String
    let path: String
    private let api: (any NuoCodeAPI)?

    var scope = ChangeScope.branch
    private(set) var worktree: CodeWorktree?
    private(set) var changes: CodeChanges?
    private(set) var pullRequest: PullRequestReply?
    private(set) var diffs: [String: Diff] = [:]
    private(set) var error: String?

    /// Few enough files to read in one go: nobody should have to unfold each.
    private static let unfoldedAtOnce = 3
    private var unfoldedFirst = false

    init(projectId: String, path: String, api: (any NuoCodeAPI)?) {
        self.projectId = projectId
        self.path = path
        self.api = api
    }

    /// Follows the agent's work for as long as the screen shows.
    func follow() async {
        var round = 0
        while !Task.isCancelled {
            await refresh()
            // GitHub counts the requests, and its checks take minutes.
            if round % 4 == 0 { await refreshPullRequest() }
            round += 1
            try? await Task.sleep(for: .seconds(8))
        }
    }

    func refresh() async {
        guard let api else { return }
        let scope = scope
        do {
            async let list = api.codeWorktrees(project: projectId)
            let changes = try await api.codeChanges(project: projectId, path: path, scope: scope)
            let found = try await list.worktrees.first { $0.path == path }
            guard scope == self.scope, !Task.isCancelled else { return }
            worktree = found
            self.changes = changes
            error = nil
            diffs = diffs.filter { open in changes.files.contains { $0.path == open.key } }
            if !unfoldedFirst, !changes.files.isEmpty, changes.files.count <= Self.unfoldedAtOnce {
                for file in changes.files where file.binary != true { diffs[file.path] = .loading }
            }
            unfoldedFirst = true
            for file in diffs.keys { await load(file) }
        } catch is CancellationError {
        } catch {
            guard scope == self.scope, !Task.isCancelled else { return }
            self.error = error.localizedDescription
        }
    }

    func refreshPullRequest() async {
        guard let api, let reply = try? await api.codePullRequest(project: projectId, path: path) else { return }
        pullRequest = reply
    }

    func show(_ scope: ChangeScope) async {
        guard scope != self.scope else { return }
        self.scope = scope
        changes = nil
        diffs = [:]
        unfoldedFirst = false
        await refresh()
    }

    func toggle(_ file: CodeChange) async {
        if diffs.removeValue(forKey: file.path) != nil { return }
        diffs[file.path] = .loading
        await load(file.path)
    }

    private func load(_ file: String) async {
        guard let api else { return }
        let scope = scope
        let result: Diff
        do {
            let patch = try await api.codeDiff(project: projectId, path: path, scope: scope, file: file)
            result = .lines(await Task.detached { PatchLine.parse(patch.patch) }.value, truncated: patch.truncated == true)
        } catch is CancellationError {
            return
        } catch {
            result = .failed(error.localizedDescription)
        }
        // Folded again, or compared to something else, while it loaded.
        guard scope == self.scope, diffs[file] != nil else { return }
        diffs[file] = result
    }
}
