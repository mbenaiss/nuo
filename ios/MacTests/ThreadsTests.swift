import Foundation
import Testing

struct ThreadsTests {
    private let now = Date(timeIntervalSince1970: 1_794_830_400) // 16 November 2026, 12:00 UTC
    private var calendar: Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "UTC")!
        return calendar
    }

    private func conversation(
        _ id: String, bot: String = "cobot", title: String = "Missing reason in refunds", hoursAgo: Double = 1, createdHoursAgo: Double? = nil,
        change: (inout Conversation) -> Void = { _ in }
    ) -> Conversation {
        var conversation = Conversation(
            id: id, botId: bot, title: title, useDraft: false, unread: false,
            createdAt: now.addingTimeInterval(-(createdHoursAgo ?? hoursAgo) * 3600), updatedAt: now.addingTimeInterval(-hoursAgo * 3600))
        change(&conversation)
        return conversation
    }

    private func ended(_ outcome: EndedTurn.Outcome, error: String? = nil, asks: Bool? = nil) -> EndedTurn {
        EndedTurn(messageId: "m-1", outcome: outcome, endedAt: now, error: error, asks: asks)
    }

    private func item(_ conversation: Conversation, live: TurnPhase? = nil, folder: String? = nil, project: ThreadProject? = nil) -> ThreadItem {
        ThreadItem(
            conversation: conversation, status: ThreadStatus(conversation, live: live.map { ($0, nil, nil) }),
            folder: folder.map { ThreadFolder(path: $0, kind: .mac) }, botName: conversation.botId.capitalized, project: project)
    }

    private func layout(_ arrangement: ThreadArrangement, _ items: [ThreadItem]) -> [[String]] {
        arrangement.sections(items, now: now, calendar: calendar).map { $0.items.map(\.id) }
    }

    // MARK: Status

    @Test func theRunningTurnSaysMoreThanHowTheLastOneEnded() {
        let failed = conversation("c-1") { $0.lastTurn = ended(.error, error: "Rate limit reached"); $0.unread = true }
        #expect(ThreadStatus(failed, live: (.working, "Bash", nil)) == .running(phase: .working, tool: "Bash", detail: nil))
        #expect(ThreadStatus(failed, live: (.waitingPermission, nil, nil)) == .permission)
        #expect(ThreadStatus(failed, live: nil) == .failed(reason: "Rate limit reached"))
    }

    @Test func aFinishedConversationIsUnreadThenIdle() {
        var finished = conversation("c-1") { $0.lastTurn = ended(.done); $0.unread = true }
        #expect(ThreadStatus(finished, live: nil) == .unread)
        finished.unread = false
        #expect(ThreadStatus(finished, live: nil) == .idle)
    }

    @Test func aQuestionKeepsWaitingOnceRead() {
        let asks = conversation("c-1") { $0.lastTurn = ended(.done, asks: true) }
        #expect(ThreadStatus(asks, live: nil) == .question)
        #expect(ThreadStatus(asks, live: nil).kind == .waiting)
    }

    @Test func whatTheUserStoppedIsNotAFailure() {
        #expect(ThreadStatus(conversation("c-1") { $0.lastTurn = ended(.cancelled) }, live: nil) == .idle)
        #expect(ThreadStatus(conversation("c-1") { $0.lastTurn = ended(.interrupted) }, live: nil).kind == .failed)
    }

    @Test func aMessageQueuedBehindOtherTurnsCountsAsRunning() {
        let queued = conversation("c-1") { $0.waiting = 1; $0.lastTurn = ended(.done) }
        #expect(ThreadStatus(queued, live: nil) == .queued)
        #expect(ThreadStatus(queued, live: nil).kind == .running)
    }

    // MARK: Order and groups

    @Test func sortsByActivityCreationNameAndStatus() {
        let items = [
            item(conversation("c-old", title: "Slow checkout page", hoursAgo: 1, createdHoursAgo: 90)),
            item(conversation("c-new", title: "invoice export", hoursAgo: 3, createdHoursAgo: 3)),
            item(conversation("c-asks", title: "Split the orders table", hoursAgo: 5, createdHoursAgo: 20) { $0.lastTurn = ended(.done, asks: true) }),
            item(conversation("c-runs", title: "Écran de connexion", hoursAgo: 4, createdHoursAgo: 4), live: .answering),
        ]
        func order(_ sort: ThreadSort) -> [String] { layout(ThreadArrangement(sort: sort, grouping: .none), items).flatMap(\.self) }
        #expect(order(.activity) == ["c-old", "c-new", "c-runs", "c-asks"])
        #expect(order(.created) == ["c-new", "c-runs", "c-asks", "c-old"])
        #expect(order(.name) == ["c-runs", "c-new", "c-old", "c-asks"])
        #expect(order(.status) == ["c-asks", "c-runs", "c-old", "c-new"])
    }

    @Test func pinnedOnesComeFirstWhateverTheGrouping() {
        let items = [
            item(conversation("c-today", hoursAgo: 1)),
            item(conversation("c-pinned", hoursAgo: 24 * 40) { $0.pinnedAt = now }),
            item(conversation("c-yesterday", hoursAgo: 20)),
            item(conversation("c-week", hoursAgo: 24 * 4)),
        ]
        #expect(layout(ThreadArrangement(grouping: .date), items) == [["c-pinned"], ["c-today"], ["c-yesterday"], ["c-week"]])
        for grouping in ThreadGrouping.allCases {
            #expect(layout(ThreadArrangement(grouping: grouping), items).first == ["c-pinned"], "\(grouping)")
        }
    }

    /// Sorted by name, a date group is still the day of its conversations: July's does not come before today's.
    @Test func datesAndStatesKeepTheirOwnOrder() {
        let items = [
            item(conversation("c-a", title: "Address book", hoursAgo: 24 * 60)),
            item(conversation("c-z", title: "Zip codes", hoursAgo: 1), live: .thinking),
        ]
        #expect(layout(ThreadArrangement(sort: .name, grouping: .date), items) == [["c-z"], ["c-a"]])
        #expect(layout(ThreadArrangement(sort: .name, grouping: .status), items) == [["c-z"], ["c-a"]])
        #expect(layout(ThreadArrangement(sort: .name, grouping: .none), items) == [["c-a", "c-z"]])
    }

    @Test func groupsByBotInTheOrderOfTheirFirstConversation() {
        let items = [
            item(conversation("c-1", bot: "coach", hoursAgo: 2)),
            item(conversation("c-2", bot: "cobot", hoursAgo: 1)),
            item(conversation("c-3", bot: "cobot", hoursAgo: 9)),
        ]
        let sections = ThreadArrangement(grouping: .bot).sections(items, now: now, calendar: calendar)
        #expect(sections.map(\.title) == ["Cobot", "Coach"])
        #expect(sections.map { $0.items.map(\.id) } == [["c-2", "c-3"], ["c-1"]])
    }

    @Test func twoFoldersOfTheSameNameAreToldApartAndNoFolderComesLast() {
        let items = [
            item(conversation("c-none", hoursAgo: 1)),
            item(conversation("c-shop", hoursAgo: 2), folder: "/Users/julie/lumen-shop/api"),
            item(conversation("c-bank", hoursAgo: 3), folder: "/Users/julie/lumen-bank/api"),
            item(conversation("c-site", hoursAgo: 4), folder: "/Users/julie/site"),
        ]
        let sections = ThreadArrangement(grouping: .folder).sections(items, now: now, calendar: calendar)
        #expect(sections.map { $0.items.map(\.id) } == [["c-shop"], ["c-bank"], ["c-site"], ["c-none"]])
        #expect(sections.prefix(3).map(\.title) == ["api (lumen-shop)", "api (lumen-bank)", "site"])
    }

    @Test func groupsByProjectInTheOrderOfTheirFirstConversationThoseInNoneLast() {
        let shop = ThreadProject(id: "pr-lumen", name: "Boutique Lumen"), trip = ThreadProject(id: "pr-japon", name: "Voyage au Japon")
        let items = [
            item(conversation("menu", hoursAgo: 0.5)), item(conversation("flights", hoursAgo: 1), project: trip),
            item(conversation("refund", hoursAgo: 2), project: shop), item(conversation("hotels", hoursAgo: 3), project: trip),
        ]
        let arrangement = ThreadArrangement(sort: .activity, grouping: .project)
        #expect(layout(arrangement, items) == [["flights", "hotels"], ["refund"], ["menu"]])
        #expect(arrangement.sections(items, now: now, calendar: calendar).prefix(2).map(\.title) == ["Voyage au Japon", "Boutique Lumen"])
    }

    @Test func filtersByProjectOrByNone() {
        let filed = item(conversation("refund"), project: ThreadProject(id: "pr-lumen", name: "Boutique Lumen"))
        let loose = item(conversation("menu"))
        #expect([filed, loose].filter(ThreadFilter(projects: ["pr-lumen"]).keeps).map(\.id) == ["refund"])
        #expect([filed, loose].filter(ThreadFilter(projects: [ThreadFilter.noProject]).keeps).map(\.id) == ["menu"])
        #expect([filed, loose].filter(ThreadFilter(projects: ["pr-lumen", ThreadFilter.noProject]).keeps).count == 2)
    }

    @Test func aConversationMovesFromOneProjectToAnotherOrToNone() {
        let filed = conversation("refund") { $0.projectId = "pr-lumen" }
        #expect(filed.applying(ConversationChange(projectId: .some("pr-support"))).projectId == "pr-support")
        #expect(filed.applying(ConversationChange(projectId: .some(nil))).projectId == nil)
        #expect(filed.applying(ConversationChange(pinned: true)).projectId == "pr-lumen")
    }

    @Test func filtersByBotAndStatus() {
        let running = item(conversation("c-1", bot: "cobot"), live: .working)
        let idle = item(conversation("c-2", bot: "cobot"))
        let coach = item(conversation("c-3", bot: "coach"), live: .working)
        #expect([running, idle, coach].filter(ThreadFilter(bots: ["cobot"]).keeps).map(\.id) == ["c-1", "c-2"])
        #expect([running, idle, coach].filter(ThreadFilter(bots: ["cobot"], kinds: [.running]).keeps).map(\.id) == ["c-1"])
        #expect([running, idle, coach].filter(ThreadFilter().keeps).count == 3)
    }

    @Test func theArrangementIsRememberedOnThisDevice() {
        let defaults = UserDefaults(suiteName: "ThreadsTests-\(UUID().uuidString)")!
        #expect(ThreadPreferences(defaults: defaults).load() == ThreadArrangement(sort: .activity, grouping: .date))
        ThreadPreferences(defaults: defaults).save(ThreadArrangement(sort: .name, grouping: .folder))
        #expect(ThreadPreferences(defaults: defaults).load() == ThreadArrangement(sort: .name, grouping: .folder))
        defaults.set("by-moon-phase", forKey: "nuo.threads.grouping")
        #expect(ThreadPreferences(defaults: defaults).load() == ThreadArrangement(sort: .name, grouping: .date))
    }

    // MARK: Folder

    @Test func theWorktreeThenTheMacFolderThenTheBotsFolder() throws {
        let json = ##"{"name":"Cobot","emoji":"🦊","color":"#FFE8D9","description":"","agent":"claude","model":"claude-opus-5-5","instructions":"","toolServers":[],"permissionPolicy":"ask","workdir":"/home/julie/lumen-shop"}"##
        let bot = try JSONDecoder().decode(BotConfig.self, from: Data(json.utf8))
        var conversation = conversation("c-1")
        #expect(ThreadFolder(conversation, mac: nil, bot: bot) == ThreadFolder(path: "/home/julie/lumen-shop", kind: .bot))
        conversation.folder = PromptFolder(name: "site", path: "/Users/julie/site")
        #expect(ThreadFolder(conversation, mac: nil, bot: bot)?.name == "site")
        #expect(ThreadFolder(conversation, mac: PromptFolder(name: "app", path: "/Users/julie/app"), bot: bot)?.name == "app")
        conversation.worktree = ConversationWorktree(projectId: "p-1", path: "/Users/julie/worktrees/fix-refund-reason")
        #expect(ThreadFolder(conversation, mac: nil, bot: bot) == ThreadFolder(path: "/Users/julie/worktrees/fix-refund-reason", kind: .worktree))
        #expect(ThreadFolder(self.conversation("c-2"), mac: nil, bot: nil) == nil)
    }

    // MARK: Ledger

    @Test func whatChangedWhileAListWasOnItsWayWins() {
        var ledger = ThreadLedger([conversation("c-1", title: "The refund of ORD-2026-104857 was"), conversation("c-2"), conversation("c-gone")])
        let mark = ledger.mark
        ledger.set(conversation("c-1", title: "Missing reason in refunds"))
        ledger.set(conversation("c-3", title: "Sign in with a passkey"))
        ledger.remove("c-2")
        // Read on the gateway before all that.
        ledger.merge([conversation("c-1", title: "The refund of ORD-2026-104857 was"), conversation("c-2")], archived: false, since: mark)
        #expect(Set(ledger.conversations.keys) == ["c-1", "c-3"])
        #expect(ledger.conversations["c-1"]?.title == "Missing reason in refunds")
        // The next list is newer than them.
        ledger.merge([conversation("c-1", title: "Refund reasons")], archived: false, since: ledger.mark)
        #expect(ledger.conversations.mapValues(\.title) == ["c-1": "Refund reasons"])
    }

    @Test func eachListLeavesTheOtherOneAlone() {
        let archived = conversation("c-archived") { $0.archivedAt = now }
        var ledger = ThreadLedger([conversation("c-1"), archived])
        ledger.merge([], archived: false, since: ledger.mark)
        #expect(Set(ledger.conversations.keys) == ["c-archived"])
        // An older gateway ignores the filter and answers with its whole list.
        ledger.merge([conversation("c-1"), conversation("c-2")], archived: true, since: ledger.mark)
        #expect(ledger.conversations.isEmpty)
    }

    @Test func aRefusedChangeIsUndoneUnlessSomethingNewerCame() {
        let original = conversation("c-1")
        var ledger = ThreadLedger([original])
        var change = ledger.set(original.applying(ConversationChange(pinned: true)))
        ledger.restore(original, ifStill: change)
        #expect(ledger.conversations["c-1"]?.pinnedAt == nil)
        change = ledger.set(original.applying(ConversationChange(pinned: true)))
        ledger.set(conversation("c-1", title: "Refund reasons"))
        ledger.restore(original, ifStill: change)
        #expect(ledger.conversations["c-1"]?.title == "Refund reasons")
    }

    @Test func aDeletedConversationIsGoneUntilItComesBack() {
        var ledger = ThreadLedger([conversation("c-1")])
        #expect(!ledger.isGone("c-1") && !ledger.isGone("c-never-seen"))
        let number = ledger.remove("c-1")
        #expect(ledger.isGone("c-1"))
        ledger.restore(conversation("c-1"), ifStill: number)
        #expect(!ledger.isGone("c-1"))
    }

    @Test func anArchivedConversationIsNeitherPinnedNorUnread() {
        let busy = conversation("c-1") { $0.pinnedAt = now; $0.unread = true }
        let archived = busy.applying(ConversationChange(archived: true))
        #expect(archived.archivedAt != nil && archived.pinnedAt == nil && archived.unread == false)
        #expect(archived.applying(ConversationChange(archived: false)).archivedAt == nil)
        #expect(busy.applying(ConversationChange(title: "Refund reasons")).pinnedAt == now)
    }

    @Test func onlySomethingNewIsReadByTheChatOnScreen() {
        func finished(_ message: String, unread: Bool) -> Conversation {
            conversation("c-1") { $0.unread = unread; $0.lastTurn = EndedTurn(messageId: message, outcome: .done, endedAt: now) }
        }
        let read = finished("m-1", unread: false)
        let markedUnread = read.applying(ConversationChange(unread: true))
        #expect(!finished("m-1", unread: true).hasNews(since: markedUnread))
        #expect(finished("m-2", unread: true).hasNews(since: markedUnread))
        #expect(finished("m-2", unread: true).hasNews(since: read) && finished("m-1", unread: true).hasNews(since: nil))
        #expect(!read.hasNews(since: nil))
    }

    @Test func onlyATypedTitleRenames() {
        var draft = TitleDraft()
        draft.receive("The bank refused the refund of ORD-2026-104857")
        #expect(draft.take(current: draft.text) == nil)
        draft.receive("Missing reason in refunds")
        #expect(draft.text == "Missing reason in refunds" && draft.take(current: draft.text) == nil)

        draft.text = "Refund reasons\n"
        draft.receive("Refunds without a reason")
        #expect(draft.take(current: "Refunds without a reason") == "Refund reasons")
        #expect(draft.text == "Refund reasons" && draft.take(current: "Refund reasons") == nil)

        draft.text = "  "
        #expect(draft.take(current: "Refund reasons") == nil && draft.text == "Refund reasons")
    }

    @Test func aRenamedConversationKeepsItsPlaceAndState() {
        let refunds = conversation("c-1") { $0.pinnedAt = now; $0.unread = true }
        let renamed = refunds.applying(ConversationChange(title: "Refund reasons"))
        #expect(renamed.title == "Refund reasons" && renamed.updatedAt == refunds.updatedAt)
        #expect(renamed.pinnedAt == now && renamed.unread == true)
    }

    // MARK: Wire

    private let legacy = #""id":"c-1","botId":"cobot","title":"Refunds","useDraft":false,"createdAt":"2026-11-16T10:00:00.000Z","updatedAt":"2026-11-16T11:00:00.000Z""#

    @Test func decodesWhatTheGatewaySends() throws {
        let json = "{\(legacy)," + #""unread":true,"pinnedAt":"2026-11-16T11:05:00.000Z","waiting":2,"folder":{"name":"shop","path":"/Users/julie/shop"},"worktree":{"projectId":"p-1","path":"/w/fix-refund"},"stats":{"messages":8,"workedMs":214000},"lastTurn":{"messageId":"m-9","stopReason":"error","endedAt":"2026-11-16T11:00:00.000Z","error":"Rate limit reached"}}"#
        let conversation = try NuoJSON.decoder().decode(Conversation.self, from: Data(json.utf8))
        #expect(conversation.keepsThreads && conversation.unread == true && conversation.pinnedAt != nil)
        #expect(conversation.waiting == 2 && conversation.folder?.name == "shop" && conversation.worktree?.folder == "fix-refund")
        #expect(conversation.stats == ConversationStats(messages: 8, workedMs: 214_000))
        #expect(conversation.lastTurn?.outcome == .error && conversation.lastTurn?.error == "Rate limit reached")
        let cached = try NuoJSON.decoder().decode(Conversation.self, from: NuoJSON.encoder().encode(conversation))
        #expect(cached == conversation)
    }

    @Test func anOlderGatewayKeepsNothingOfIt() throws {
        let conversation = try NuoJSON.decoder().decode(Conversation.self, from: Data("{\(legacy)}".utf8))
        #expect(!conversation.keepsThreads)
        #expect(ThreadStatus(conversation, live: nil) == .idle)
    }

    @Test func anOutcomeOfALaterGatewayDoesNotTakeTheListAway() throws {
        let json = "{\(legacy)," + #""unread":false,"lastTurn":{"messageId":"m-9","stopReason":"out_of_credits","endedAt":"2026-11-16T11:00:00.000Z"}}"#
        #expect(try NuoJSON.decoder().decode(Conversation.self, from: Data(json.utf8)).lastTurn?.outcome == .done)
    }

    @Test func decodesTheEventsOfTheList() throws {
        let changed = try NuoJSON.decoder().decode(ServerEvent.self, from: Data("{\"type\":\"conversation\",\"conversation\":{\(legacy),\"unread\":true}}".utf8))
        guard case let .conversationChanged(conversation) = changed else { Issue.record("not a change: \(changed)"); return }
        #expect(conversation.id == "c-1" && conversation.unread == true)
        // Nothing that happens inside the open chat.
        #expect(changed.conversationId == nil)
        let deleted = try NuoJSON.decoder().decode(ServerEvent.self, from: Data(#"{"type":"conversation.deleted","conversationId":"c-1"}"#.utf8))
        guard case .conversationDeleted("c-1") = deleted else { Issue.record("not a deletion: \(deleted)"); return }
    }

    @Test func sendsOnlyWhatChanges() throws {
        let body = try NuoJSON.encoder().encode(ConversationChange(pinned: true))
        #expect(String(decoding: body, as: UTF8.self) == #"{"pinned":true}"#)
    }

    @Test func leavingAProjectIsSentAsNull() throws {
        func json(_ change: ConversationChange) throws -> String { String(decoding: try NuoJSON.encoder().encode(change), as: UTF8.self) }
        #expect(try json(ConversationChange(projectId: .some(nil))) == #"{"projectId":null}"#)
        #expect(try json(ConversationChange(projectId: .some("pr-lumen"))) == #"{"projectId":"pr-lumen"}"#)
        #expect(try json(ConversationChange(unread: false)) == #"{"unread":false}"#)
    }

    @Test func decodesTheEventsOfTheProjects() throws {
        let changed = """
        {"type":"project","project":{"id":"pr-lumen","name":"Boutique Lumen","instructions":"Prix TTC.","createdAt":"2026-11-16T10:00:00.000Z","updatedAt":"2026-11-16T11:00:00.000Z",
        "files":[{"id":"f-1","name":"contacts.csv","mime":"text/csv","size":120,"createdAt":"2026-11-16T10:30:00.000Z"}],
        "repositories":[{"id":"lumen-shop","name":"lumen-shop","path":"/Users/julie/lumen-shop","targetName":"MacBook Pro"}]}}
        """
        guard case let .projectChanged(project) = try NuoJSON.decoder().decode(ServerEvent.self, from: Data(changed.utf8)) else { Issue.record("not a project"); return }
        #expect(project.name == "Boutique Lumen")
        #expect(project.files.map(\.name) == ["contacts.csv"])
        #expect(project.repositories.map(\.targetName) == ["MacBook Pro"])
        guard case .projectDeleted("pr-lumen") = try NuoJSON.decoder().decode(ServerEvent.self, from: Data(#"{"type":"project.deleted","projectId":"pr-lumen"}"#.utf8)) else {
            Issue.record("not a deletion")
            return
        }
    }
}
