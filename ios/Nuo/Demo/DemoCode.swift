import Foundation

/// `-demo`: a recipe site with a task under way in its own worktree, and a project on a Mac that sleeps.
actor DemoCode {
    static let shared = DemoCode()
    static let folder = "/home/alex/projects/recipes"
    static let task = ConversationWorktree(projectId: "p-recipes", path: "\(folder).worktrees/feat-seasonal-menu")

    private var projects = [
        CodeProject(
            id: "p-recipes", name: "recipes", path: folder, target: TerminalInfo.gateway, targetName: "nuo-server", online: true,
            preview: .init(command: "bun run dev", url: "http://localhost:5173/")),
        CodeProject(id: "lumen-shop", name: "lumen-shop", path: "/Users/alex/Projects/lumen-shop", target: "mac-julie", targetName: "MacBook Pro", online: true),
        CodeProject(id: "p-garden", name: "garden-planner", path: "/Users/alex/Projects/garden-planner", target: "mac-studio", targetName: "Mac Studio", online: false),
    ]
    private var worktrees = [
        CodeWorktree(path: folder, main: true, branch: "main", head: "4f1c2aa9", upstream: "origin/main", ahead: 0, behind: 0, changed: 0, commits: 0, locked: false, missing: false),
        CodeWorktree(path: task.path, main: false, branch: "feat/seasonal-menu", head: "b83e07d1", upstream: "origin/feat/seasonal-menu", ahead: 1, behind: 0, changed: 2, commits: 3, locked: false, missing: false),
        CodeWorktree(path: "\(folder).worktrees/fix-oven-units", main: false, branch: "fix/oven-units", head: "09ad55c2", ahead: 0, behind: 0, changed: 0, commits: 1, locked: false, missing: false),
    ]

    func all() -> [CodeProject] { projects }
    func project(_ id: String) throws -> CodeProject {
        guard let project = projects.first(where: { $0.id == id }) else { throw NuoError.notFound }
        return project
    }

    func add(path: String, target: String, machine: String) -> CodeProject {
        let name = path.split(separator: "/").last.map(String.init) ?? path
        let project = CodeProject(id: UUID().uuidString, name: name, path: path, target: target, targetName: machine, online: true)
        projects.append(project)
        return project
    }

    func update(id: String, _ change: CodeProjectChange) throws -> CodeProject {
        guard let index = projects.firstIndex(where: { $0.id == id }) else { throw NuoError.notFound }
        if let name = change.name { projects[index].name = name }
        if let preview = change.preview { projects[index].preview = preview }
        return projects[index]
    }

    func remove(id: String) { projects.removeAll { $0.id == id } }

    func list(_ id: String) throws -> CodeWorktrees {
        let project = try project(id)
        guard project.online else { throw NuoError.server(status: 503, message: String(localized: "\(project.targetName) is offline")) }
        if id == "p-recipes" { return CodeWorktrees(base: "origin/main", worktrees: worktrees) }
        return CodeWorktrees(base: "origin/main", worktrees: [CodeWorktree(path: project.path, main: true, branch: "main", ahead: 0, behind: 0, changed: 0, commits: 0, locked: false, missing: false)])
    }

    func create(branch: String) -> CodeWorktree {
        let worktree = CodeWorktree(
            path: "\(Self.folder).worktrees/\(branch.replacingOccurrences(of: "/", with: "-"))", main: false, branch: branch, ahead: 0, behind: 0, changed: 0, commits: 0,
            locked: false, missing: false)
        worktrees.append(worktree)
        return worktree
    }

    func delete(path: String) { worktrees.removeAll { $0.path == path } }

    func changes(path: String, scope: ChangeScope) -> CodeChanges {
        guard path == Self.task.path else { return CodeChanges(base: scope == .branch ? "origin/main" : nil, files: [], added: 0, removed: 0) }
        let local = [
            CodeChange(path: "src/menu/season.ts", kind: .modified, added: 9, removed: 3),
            CodeChange(path: "src/menu/season.test.ts", kind: .untracked),
        ]
        guard scope == .branch else { return CodeChanges(files: local, added: 9, removed: 3) }
        let files = [
            CodeChange(path: "public/pumpkin.webp", kind: .added, binary: true),
            CodeChange(path: "src/menu/WeekMenu.tsx", oldPath: "src/menu/Menu.tsx", kind: .renamed, added: 2, removed: 2),
        ] + local
        return CodeChanges(base: "origin/main", files: files, added: 11, removed: 5)
    }

    func diff(_ file: String) -> CodePatch {
        CodePatch(patch: Self.patches[file] ?? "")
    }

    static let pullRequest = PullRequest(
        number: 48, title: "Show the menu of the season on the home page", url: "https://github.com/alex/recipes/pull/48", state: .open, base: "main", head: "feat/seasonal-menu",
        review: .required, conflicts: false, added: 11, removed: 5,
        checks: [
            .init(name: "CI / tests", state: .pending, url: "https://github.com/alex/recipes/actions/runs/2"),
            .init(name: "CI / lint", state: .passed, url: "https://github.com/alex/recipes/actions/runs/1"),
            .init(name: "Deploy preview", state: .skipped),
        ])

    private static let patches = [
        "src/menu/season.ts": """
        diff --git a/src/menu/season.ts b/src/menu/season.ts
        --- a/src/menu/season.ts
        +++ b/src/menu/season.ts
        @@ -1,9 +1,15 @@
         import { recipes } from "../data/recipes";
         
        -export function menuOfTheDay(date: Date) {
        -  return recipes[date.getDate() % recipes.length];
        -}
        +export type Season = "spring" | "summer" | "autumn" | "winter";
        +
        +export function seasonOf(date: Date): Season {
        +  return (["winter", "spring", "summer", "autumn"] as const)[Math.floor(((date.getMonth() + 1) % 12) / 3)]!;
        +}
        +
        +export function menuOfTheSeason(date: Date) {
        +  return recipes.filter((r) => r.seasons.includes(seasonOf(date)));
        +}
         
         export function find(slug: string) {
           return recipes.find((r) => r.slug === slug);
        """,
        "src/menu/season.test.ts": """
        --- /dev/null
        +++ b/src/menu/season.test.ts
        @@ -0,0 +1,5 @@
        +import { seasonOf } from "./season";
        +
        +test("December opens the winter menu", () => {
        +  expect(seasonOf(new Date("2026-12-01"))).toBe("winter");
        +});
        """,
        "src/menu/WeekMenu.tsx": """
        --- a/src/menu/Menu.tsx
        +++ b/src/menu/WeekMenu.tsx
        @@ -3,7 +3,7 @@ import { Card } from "../ui/Card";
         
        -export function Menu() {
        -  const recipe = menuOfTheDay(new Date());
        +export function WeekMenu() {
        +  const menu = menuOfTheSeason(new Date());
           return (
        """,
    ]
}

extension DemoBackend: NuoCodeAPI {
    func codeProjects() async throws -> [CodeProject] { await DemoCode.shared.all() }

    func addCodeProject(path: String, target: String) async throws -> CodeProject {
        let machine = await DemoComputers.shared.all().first { $0.id == target }?.name ?? "nuo-server"
        return await DemoCode.shared.add(path: path, target: target, machine: machine)
    }

    func updateCodeProject(id: String, _ change: CodeProjectChange) async throws -> CodeProject { try await DemoCode.shared.update(id: id, change) }
    func removeCodeProject(id: String) async throws { await DemoCode.shared.remove(id: id) }
    func codeWorktrees(project: String) async throws -> CodeWorktrees { try await DemoCode.shared.list(project) }
    func createCodeWorktree(project: String, branch: String) async throws -> CodeWorktree { await DemoCode.shared.create(branch: branch) }
    func removeCodeWorktree(project: String, path: String, force: Bool) async throws { await DemoCode.shared.delete(path: path) }
    func codeChanges(project: String, path: String, scope: ChangeScope) async throws -> CodeChanges { await DemoCode.shared.changes(path: path, scope: scope) }
    func codeDiff(project: String, path: String, scope: ChangeScope, file: String) async throws -> CodePatch { await DemoCode.shared.diff(file) }

    func codePullRequest(project: String, path: String) async throws -> PullRequestReply {
        PullRequestReply(pullRequest: path == DemoCode.task.path ? DemoCode.pullRequest : nil)
    }

    func codePreviewAnswers(project: String, wait: Bool) async throws -> Bool { true }

    func attachWorktree(_ worktree: ConversationWorktree?, conversation: String) async throws -> Conversation {
        try setWorktree(worktree, conversation: conversation)
    }
}
