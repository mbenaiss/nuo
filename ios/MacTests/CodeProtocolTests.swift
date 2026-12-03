import Foundation
import Testing

struct CodeProtocolTests {
    @Test func numbersTheLinesOfEachSide() {
        let lines = PatchLine.parse("""
        diff --git a/src/cart/total.ts b/src/cart/total.ts
        index 3b18e51..9d2f0a7 100644
        --- a/src/cart/total.ts
        +++ b/src/cart/total.ts
        @@ -12,4 +12,5 @@ export function total(cart: Cart)
           const lines = cart.lines;
        -  return sum(lines);
        +  const net = sum(lines);
        +  return net - refund(cart);
         }
        @@ -40 +41 @@
        --- separator
        +++ separator
        \\ No newline at end of file

        """)
        #expect(lines.map(\.kind) == [.hunk, .context, .removed, .added, .added, .context, .hunk, .removed, .added, .note])
        #expect(lines.map(\.old) == [nil, 12, 13, nil, nil, 14, nil, 40, nil, nil])
        #expect(lines.map(\.new) == [nil, 12, nil, 13, 14, 15, nil, nil, 41, nil])
        #expect(lines[1].text == "  const lines = cart.lines;")
        // Inside a hunk, what looks like a file header is a line of the file.
        #expect(lines[7].text == "-- separator")
        #expect(lines[9].text == "No newline at end of file")
    }

    @Test func readsWindowsLineEndsAndEmptyPatches() {
        let lines = PatchLine.parse("@@ -1,2 +1,2 @@\r\n-Prix: 10\r\n+Prix : 10\r\n\r\n")
        #expect(lines.map(\.text) == ["@@ -1,2 +1,2 @@", "Prix: 10", "Prix : 10", ""])
        #expect(PatchLine.parse("").isEmpty)
        #expect(PatchLine.parse("diff --git a/logo.png b/logo.png\nBinary files a/logo.png and b/logo.png differ\n").isEmpty)
    }

    @Test func readsWhatTheGatewaySends() throws {
        let changes = try JSONDecoder().decode(CodeChanges.self, from: Data(#"""
        {"base":"main","added":14,"removed":3,"files":[
          {"path":"src/cart/refund.ts","kind":"untracked"},
          {"path":"src/cart/total.ts","oldPath":"src/total.ts","kind":"renamed","added":14,"removed":3},
          {"path":"README.md","kind":"unmerged"}]}
        """#.utf8))
        #expect(changes.files.map(\.kind) == [.untracked, .renamed, .modified])
        #expect(changes.files[1].name == "total.ts" && changes.files[1].folder == "src/cart")
        #expect(changes.files[2].folder == "")

        let worktree = try JSONDecoder().decode(CodeWorktree.self, from: Data(#"""
        {"path":"/srv/shop.worktrees/fix-refund","main":false,"head":"9d2f0a7c41be","ahead":0,"behind":0,"changed":0,"commits":0,"locked":false,"missing":false}
        """#.utf8))
        #expect(worktree.title == "9d2f0a7c")
        #expect(worktree.folder == "fix-refund")

        let none = try JSONDecoder().decode(PullRequestReply.self, from: Data(#"{"reason":"gh_login"}"#.utf8))
        #expect(none.pullRequest == nil && none.reason == "gh_login")
    }

    /// Answers of a running gateway: a project without a preview command, a detached worktree, a pull request and its checks.
    @Test func readsTheAnswersOfARunningGateway() throws {
        func read<T: Decodable>(_ type: T.Type, _ json: String) throws -> T { try JSONDecoder().decode(type, from: Data(json.utf8)) }

        let projects = try read([CodeProject].self, #"""
        [{"id":"70fbaad2-c248-4bdf-bb75-e13ac9912c93","name":"boulangerie","path":"/home/julie/boulangerie","target":"gateway",
          "targetName":"atelier","online":true,"preview":{"url":"http://localhost:5173/"}}]
        """#)
        #expect(projects[0].preview == .init(command: nil, url: "http://localhost:5173/"))

        let list = try read(CodeWorktrees.self, #"""
        {"base":"origin/main","worktrees":[
          {"path":"/home/julie/boulangerie","locked":false,"missing":false,"head":"3859872bd1ced836e527ccac663e9af5f3b0fe8b",
           "branch":"feat/prix","main":true,"ahead":0,"behind":0,"changed":1,"commits":1},
          {"path":"/home/julie/essai","locked":false,"missing":false,"head":"3859872bd1ced836e527ccac663e9af5f3b0fe8b",
           "main":false,"ahead":0,"behind":0,"changed":0,"commits":1}]}
        """#)
        #expect(list.worktrees.map(\.title) == ["feat/prix", "3859872b"])

        let diff = try read(CodePatch.self, #"""
        {"patch":"diff --git a/src/prix.ts b/src/prix.ts\nindex 97e2420..b636eec 100644\n--- a/src/prix.ts\n+++ b/src/prix.ts\n@@ -1,2 +1,2 @@\n-export const baguette = 1.2;\n+export const baguette = 1.3;\n export const croissant = 1.4;\n"}
        """#)
        #expect(PatchLine.parse(diff.patch).map(\.kind) == [.hunk, .removed, .added, .context])

        let reply = try read(PullRequestReply.self, #"""
        {"pullRequest":{"number":11,"title":"Raise the price of the baguette","url":"https://github.com/julie/boulangerie/pull/11","state":"open",
          "base":"main","head":"feat/prix","review":"required","conflicts":false,"added":5214,"removed":56,"checks":[
          {"name":"Gateway / check","state":"passed","url":"https://github.com/julie/boulangerie/actions/runs/47126057483/job/144322656905"},
          {"name":"Installer / dry-run (macos-latest)","state":"passed"}]}}
        """#)
        #expect(reply.pullRequest?.review == .required && reply.pullRequest?.checksState == .passed)
    }

    @Test func oneStateForAllTheChecks() {
        func state(_ states: PullRequest.Check.State...) -> PullRequest.Check.State? {
            PullRequest(number: 128, title: "Refund the shipping fee", url: "https://github.com/lumen/shop/pull/128", state: .open, base: "main", head: "fix/refund",
                        conflicts: false, added: 14, removed: 3, checks: states.map { .init(name: "tests", state: $0) }).checksState
        }
        #expect(state(.passed, .pending, .failed) == .failed)
        #expect(state(.passed, .pending) == .pending)
        #expect(state(.passed, .skipped) == .passed)
        #expect(state(.skipped) == nil)
        #expect(state() == nil)
    }
}
