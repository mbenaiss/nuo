import Foundation

/// The conversations of the demo in every state a list can show. `-demo -demoScreen threads` also opens with two turns
/// running, one of them waiting for a permission.
enum DemoThreads {
    private static let refund = "c-code-refund", passkey = "c-code-passkey", checkout = "c-code-checkout", orders = "c-code-orders", invoices = "c-code-invoices"
    private static let shop = "/Users/alex/Projects/lumen-shop", app = "/Users/alex/Projects/lumen-app"

    static var showsRunningTurns: Bool {
        let arguments = ProcessInfo.processInfo.arguments
        guard arguments.contains("-demo"), let index = arguments.firstIndex(of: "-demoScreen"), index + 1 < arguments.count else { return false }
        return arguments[index + 1].hasPrefix("threads")
    }

    /// Fixed at launch so the elapsed time keeps counting from the same start.
    private static let launch = Date()
    private static func ago(_ minutes: Double) -> Date { launch.addingTimeInterval(-minutes * 60) }

    static let turns: [TurnSnapshot] = showsRunningTurns ? [
        TurnSnapshot(
            conversationId: refund, botId: "cobot", messageId: "a-refund", startedAt: ago(4), phase: .working, currentTool: "Bash",
            text: String(localized: "The refund of order ORD-2026-104857 was sent without its reason. I'm adding it to the request, then running the tests."),
            steps: [
                ToolStep(toolCallId: "rf1", title: "Read refunds.ts", kind: "read", status: .completed, durationMs: 300),
                ToolStep(toolCallId: "rf2", title: "Edit refunds.ts", kind: "edit", status: .completed, durationMs: 900),
                ToolStep(toolCallId: "rf3", title: "Bash", kind: "execute", status: .running, detail: String(localized: "Running the refund tests")),
            ]),
        TurnSnapshot(
            conversationId: passkey, botId: "cobot", messageId: "a-passkey", startedAt: ago(9), phase: .waitingPermission, currentTool: nil,
            text: String(localized: "The sign-in screen offers a passkey first. To finish, I need to push the branch."),
            steps: [ToolStep(toolCallId: "pk1", title: "Edit SignInView.swift", kind: "edit", status: .completed, durationMs: 1200)],
            permission: TurnSnapshot.Permission(
                requestId: "p-passkey", title: "git push origin feat/passkey-sign-in",
                options: [
                    PermissionOption(id: "allow_once", name: String(localized: "Allow once"), kind: "allow_once"),
                    PermissionOption(id: "reject_once", name: String(localized: "Deny"), kind: "reject_once"),
                ])),
    ] : []

    static func seed(_ conversations: inout [Conversation], _ messages: inout [String: [Message]]) {
        for index in conversations.indices {
            conversations[index].unread = conversations[index].id == "c-coach-2"
            if conversations[index].id == "c-voyages-1" { conversations[index].pinnedAt = ago(600) }
        }

        func add(_ id: String, title: String, prompt: String, answer: String?, at minutes: Double, tokens: Int, change: (inout Conversation) -> Void) {
            let running = turns.first { $0.conversationId == id }
            let asked = running.map { $0.startedAt.addingTimeInterval(-1) } ?? ago(minutes)
            var conversation = Conversation(
                id: id, botId: "cobot", title: title, useDraft: false,
                context: ContextUsage(usedTokens: tokens, maxTokens: 1_000_000, compactions: 0, updatedAt: asked),
                unread: false, createdAt: asked.addingTimeInterval(-60 * 20), updatedAt: asked)
            change(&conversation)
            if running != nil { conversation.unread = false }
            conversations.append(conversation)
            messages[id] = [Message(id: "\(id)-u", conversationId: id, role: .user, text: prompt, createdAt: asked)]
            if running == nil, let answer {
                messages[id]?.append(Message(id: "\(id)-a", conversationId: id, role: .assistant, text: answer, durationMs: 214_000, stopReason: .endTurn, createdAt: asked))
            }
        }

        defer { for index in conversations.indices { conversations[index].projectId = DemoProjects.filed[conversations[index].id] } }

        add(refund, title: String(localized: "Missing reason in refunds"),
            prompt: String(localized: "The refund of ORD-2026-104857 was refused by the bank: it was sent without its reason. Can you fix it?"),
            answer: String(localized: "Fixed: every refund now carries its reason, and the 14 refund tests pass."), at: 62, tokens: 184_000) {
            $0.worktree = ConversationWorktree(projectId: "lumen-shop", path: "\(shop)-refund-reason")
        }
        add(passkey, title: String(localized: "Sign in with a passkey"),
            prompt: String(localized: "Offer a passkey first on the sign-in screen, the password stays as the second choice."),
            answer: String(localized: "The sign-in screen offers a passkey first. The password is one tap away."), at: 66, tokens: 96_000) {
            $0.folder = PromptFolder(name: "lumen-app", path: app)
            $0.unread = true
        }
        add(orders, title: String(localized: "Split the orders table"),
            prompt: String(localized: "Prepare the migration that moves the delivery addresses out of the orders table."),
            answer: String(localized: "demo.threads.orders", defaultValue: """
            The migration is ready, it copies the 48,200 addresses in batches.
            ::question {"question":"When should it run?","options":["Tonight at 2 am","On Sunday morning"],"multiple":false}
            """), at: 130, tokens: 320_000) {
            $0.folder = PromptFolder(name: "lumen-shop", path: shop)
            $0.lastTurn = EndedTurn(messageId: "\(orders)-a", outcome: .done, endedAt: ago(126), asks: true)
        }
        add(checkout, title: String(localized: "Slow checkout page"),
            prompt: String(localized: "Find out why the checkout page takes four seconds to open."), answer: nil, at: 60 * 26, tokens: 41_000) {
            $0.folder = PromptFolder(name: "lumen-shop", path: shop)
            $0.lastTurn = EndedTurn(messageId: "\(checkout)-a", outcome: .error, endedAt: ago(60 * 26 - 3), error: String(localized: "The agent stopped responding (timed out)."))
        }
        add(invoices, title: String(localized: "Invoice export for the accountant"),
            prompt: String(localized: "Export the October invoices as a CSV for the accountant."),
            answer: String(localized: "Done: 312 invoices, in `exports/invoices-2026-10.csv`."), at: 60 * 24 * 12, tokens: 22_000) {
            $0.folder = PromptFolder(name: "lumen-shop", path: shop)
            $0.archivedAt = ago(60 * 24 * 11)
        }
    }

    /// What the gateway would write for the messages the demo suggests; any other keeps its first words.
    static func title(for prompt: String) -> String? {
        let lower = prompt.lowercased()
        func mentions(_ words: String...) -> Bool { words.contains { lower.contains($0) } }
        if mentions("house", "maison") { return String(localized: "House check") }
        if mentions("recipe", "recette") { return String(localized: "Recipe for tonight") }
        if mentions("parcel", "package", "colis") { return String(localized: "Where the parcel is") }
        if mentions("télécommande", "remote") { return String(localized: "Living room remote") }
        if mentions("#gog") { return String(localized: "Tomorrow's appointments") }
        if mentions("flight", "vol ") { return String(localized: "Monday's flight") }
        return nil
    }
}
