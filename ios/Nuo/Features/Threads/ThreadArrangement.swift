import Foundation

enum ThreadSort: String, CaseIterable, Identifiable, Sendable {
    case activity, created, name, status
    var id: Self { self }

    var title: String {
        switch self {
        case .activity: String(localized: "Last Activity")
        case .created: String(localized: "Creation Date")
        case .name: String(localized: "thread.sort.name", defaultValue: "Name")
        case .status: String(localized: "thread.sort.status", defaultValue: "Status")
        }
    }
}

enum ThreadGrouping: String, CaseIterable, Identifiable, Sendable {
    case none, date, bot, project, folder, status
    var id: Self { self }

    var title: String {
        switch self {
        case .none: String(localized: "thread.group.none", defaultValue: "None")
        case .date: String(localized: "thread.group.date", defaultValue: "Date")
        case .bot: String(localized: "thread.group.bot", defaultValue: "Bot")
        case .project: String(localized: "Project")
        case .folder: String(localized: "thread.group.folder", defaultValue: "Folder")
        case .status: String(localized: "thread.group.status", defaultValue: "Status")
        }
    }
}

/// Where a conversation works.
struct ThreadFolder: Hashable, Sendable {
    enum Kind: Sendable { case worktree, mac, bot }

    let path: String
    let kind: Kind

    var name: String { URL(filePath: path).lastPathComponent }
    /// A bot given its whole home folder works nowhere in particular.
    var isHome: Bool { path == "/root" || ["/home", "/Users"].contains(URL(filePath: path).deletingLastPathComponent().path) }
    private var parent: String { URL(filePath: path).deletingLastPathComponent().lastPathComponent }

    /// The narrowest one wins: the conversation's git worktree, the folder of the Mac it was given, the bot's own.
    init?(_ conversation: Conversation, mac: PromptFolder?, bot: BotConfig?) {
        if let worktree = conversation.worktree {
            self.init(path: worktree.path, kind: .worktree)
        } else if let folder = mac ?? conversation.folder {
            self.init(path: folder.path, kind: .mac)
        } else if let workdir = bot?.workdir, !workdir.isEmpty {
            self.init(path: workdir, kind: .bot)
        } else {
            return nil
        }
    }

    init(path: String, kind: Kind) {
        self.path = path
        self.kind = kind
    }

    /// Two projects often share a folder name (`api`): their parent tells them apart.
    static func titles(_ folders: Set<ThreadFolder>) -> [String: String] {
        let byName = Dictionary(grouping: Set(folders.map(\.path)).map { ThreadFolder(path: $0, kind: .bot) }, by: \.name)
        return Dictionary(uniqueKeysWithValues: byName.values.flatMap { same in
            same.map { ($0.path, same.count > 1 ? "\($0.name) (\($0.parent))" : $0.name) }
        })
    }
}

struct ThreadProject: Hashable, Sendable {
    let id: String
    let name: String
}

/// A conversation with all a list needs to place it.
struct ThreadItem: Identifiable, Hashable, Sendable {
    let conversation: Conversation
    let status: ThreadStatus
    let folder: ThreadFolder?
    let botName: String
    var project: ThreadProject?

    var id: String { conversation.id }

    var title: String { conversation.title.isEmpty ? String(localized: "Conversation") : conversation.title }
}

struct ThreadSection: Identifiable, Hashable, Sendable {
    let id: String
    /// Nil when the list has a single, unnamed part.
    let title: String?
    let items: [ThreadItem]
}

struct ThreadFilter: Hashable, Sendable {
    var bots: Set<String> = []
    var kinds: Set<ThreadStatus.Kind> = []
    var projects: Set<String> = []

    /// Stands in `projects` for the conversations in none.
    static let noProject = ""

    var isEmpty: Bool { bots.isEmpty && kinds.isEmpty && projects.isEmpty }

    func keeps(_ item: ThreadItem) -> Bool {
        (bots.isEmpty || bots.contains(item.conversation.botId)) && (kinds.isEmpty || kinds.contains(item.status.kind))
            && (projects.isEmpty || projects.contains(item.project?.id ?? Self.noProject))
    }
}

struct ThreadArrangement: Hashable, Sendable {
    var sort = ThreadSort.activity
    var grouping = ThreadGrouping.date

    /// The pinned conversations first, whatever the grouping; then each group where its first conversation puts it,
    /// except dates and states, which keep their own order.
    func sections(_ items: [ThreadItem], now: Date = Date(), calendar: Calendar = .current) -> [ThreadSection] {
        let sorted = items.sorted(by: comesBefore)
        let pinned = sorted.filter { $0.conversation.pinnedAt != nil }
        let others = sorted.filter { $0.conversation.pinnedAt == nil }
        var sections: [ThreadSection] = []
        if !pinned.isEmpty { sections.append(ThreadSection(id: "pinned", title: String(localized: "thread.pinned", defaultValue: "Pinned"), items: pinned)) }
        guard !others.isEmpty else { return sections }
        switch grouping {
        case .none:
            sections.append(ThreadSection(id: "all", title: pinned.isEmpty ? nil : String(localized: "Other conversations"), items: others))
        case .date:
            let groups = Dictionary(grouping: others) { ThreadPeriod(date($0), now: now, calendar: calendar) }
            sections += ThreadPeriod.allCases.compactMap { period in
                groups[period].map { ThreadSection(id: "date-\(period)", title: period.title, items: $0) }
            }
        case .status:
            let groups = Dictionary(grouping: others, by: \.status.kind)
            sections += ThreadStatus.Kind.allCases.compactMap { kind in
                groups[kind].map { ThreadSection(id: "status-\(kind)", title: kind.title, items: $0) }
            }
        case .bot:
            sections += inOrder(others) { ("bot-\($0.conversation.botId)", $0.botName) }
        case .project:
            let grouped = inOrder(others) { item in
                item.project.map { ("project-\($0.id)", $0.name) } ?? (Self.noProject, String(localized: "No project"))
            }
            sections += grouped.filter { $0.id != Self.noProject } + grouped.filter { $0.id == Self.noProject }
        case .folder:
            let titles = ThreadFolder.titles(Set(others.compactMap(\.folder)))
            let grouped = inOrder(others) { item in
                guard let folder = item.folder else { return (Self.noFolder, String(localized: "No folder")) }
                return ("folder-\(folder.path)", titles[folder.path] ?? folder.name)
            }
            sections += grouped.filter { $0.id != Self.noFolder } + grouped.filter { $0.id == Self.noFolder }
        }
        return sections
    }

    private static let noFolder = "folder"
    private static let noProject = "project"

    private func date(_ item: ThreadItem) -> Date {
        sort == .created ? item.conversation.createdAt : item.conversation.updatedAt
    }

    private func comesBefore(_ a: ThreadItem, _ b: ThreadItem) -> Bool {
        switch sort {
        case .name:
            let order = a.title.localizedStandardCompare(b.title)
            if order != .orderedSame { return order == .orderedAscending }
        case .status:
            let kinds = ThreadStatus.Kind.allCases
            let (x, y) = (kinds.firstIndex(of: a.status.kind)!, kinds.firstIndex(of: b.status.kind)!)
            if x != y { return x < y }
        case .activity, .created:
            break
        }
        let (x, y) = (date(a), date(b))
        return x == y ? a.id < b.id : x > y
    }

    private func inOrder(_ items: [ThreadItem], by group: (ThreadItem) -> (id: String, title: String)) -> [ThreadSection] {
        var order: [(id: String, title: String)] = []
        var buckets: [String: [ThreadItem]] = [:]
        for item in items {
            let key = group(item)
            if buckets[key.id] == nil { order.append(key) }
            buckets[key.id, default: []].append(item)
        }
        return order.map { ThreadSection(id: $0.id, title: $0.title, items: buckets[$0.id] ?? []) }
    }
}

private enum ThreadPeriod: CaseIterable {
    case today, yesterday, week, month, older

    init(_ date: Date, now: Date, calendar: Calendar) {
        let days = calendar.dateComponents([.day], from: calendar.startOfDay(for: date), to: calendar.startOfDay(for: now)).day ?? 0
        self = switch days {
        case ...0: .today
        case 1: .yesterday
        case ..<7: .week
        case ..<31: .month
        default: .older
        }
    }

    var title: String {
        switch self {
        case .today: String(localized: "Today")
        case .yesterday: String(localized: "Yesterday")
        case .week: String(localized: "This week")
        case .month: String(localized: "This month")
        case .older: String(localized: "Older")
        }
    }
}

/// How this device orders its conversations; pins and archives are the gateway's, the same on every device.
struct ThreadPreferences {
    private static let sortKey = AppIdentity.local(.threadsSort)
    private static let groupingKey = AppIdentity.local(.threadsGrouping)

    private let defaults: UserDefaults

    init(defaults: UserDefaults = .standard) { self.defaults = defaults }

    func load() -> ThreadArrangement {
        let standard = ThreadArrangement()
        return ThreadArrangement(
            sort: defaults.string(forKey: Self.sortKey).flatMap(ThreadSort.init) ?? standard.sort,
            grouping: defaults.string(forKey: Self.groupingKey).flatMap(ThreadGrouping.init) ?? standard.grouping)
    }

    func save(_ arrangement: ThreadArrangement) {
        defaults.set(arrangement.sort.rawValue, forKey: Self.sortKey)
        defaults.set(arrangement.grouping.rawValue, forKey: Self.groupingKey)
    }
}
