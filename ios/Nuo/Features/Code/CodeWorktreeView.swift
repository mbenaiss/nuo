import SwiftUI

/// A worktree: its pull request, what changed in it, and what can be started there.
struct CodeWorktreeView: View {
    @Environment(SessionStore.self) private var session
    @Environment(BotsStore.self) private var bots
    @Environment(WorkspaceRouter.self) private var workspace
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.openURL) private var openURL
    let worktree: ConversationWorktree
    /// Called before a conversation opens elsewhere.
    let onLeave: () -> Void
    @State private var store = CodeStore.shared
    @State private var computers = ComputersStore.shared
    @State private var model: WorktreeModel?
    @State private var busy: String?
    @State private var error: String?
    @State private var asksPreview = false
    @State private var setsPreview = false
    @State private var showsChecks = false
    #if os(iOS)
    @State private var cover: Cover?

    private enum Cover: Identifiable {
        case terminal, browser
        var id: Self { self }
    }
    #endif

    private var project: CodeProject? { store.project(worktree.projectId) }
    private var api: (any NuoCodeAPI)? { session.api as? any NuoCodeAPI }

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 0, pinnedViews: []) {
                if let model {
                    header(model).padding(.horizontal, Spacing.gutter).padding(.vertical, Spacing.sm)
                    ChangeList(model: model)
                }
            }
        }
        .background(Color.canvas)
        .overlay { if model?.changes == nil, model?.error == nil { ProgressView() } }
        .navigationTitle(model?.worktree?.title ?? worktree.folder)
        #if os(iOS)
        .navigationBarTitleDisplayMode(.inline)
        .fullScreenCover(item: $cover) { cover in
            switch cover {
            case .terminal: TerminalScreen { self.cover = nil }.appLock()
            case .browser: BrowserScreen { self.cover = nil }
            }
        }
        #else
        .navigationSubtitle(project?.name ?? "")
        #endif
        .toolbar { toolbar }
        .task(id: scenePhase == .background) {
            guard scenePhase != .background else { return }
            let model = model ?? WorktreeModel(projectId: worktree.projectId, path: worktree.path, api: api)
            self.model = model
            if !store.loaded { await store.load(session) }
            await model.follow()
        }
        .refreshable {
            await model?.refresh()
            await model?.refreshPullRequest()
        }
        .alert("Code", isPresented: Binding(get: { error != nil }, set: { if !$0 { error = nil } })) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(error ?? "")
        }
        .confirmationDialog("Something already answers at this address", isPresented: $asksPreview, titleVisibility: .visible) {
            Button("Open It") { showBrowser() }
            if project?.preview?.command != nil { Button("Start the Server Here Too") { Task { await startPreview() } } }
        } message: {
            Text("It may be the server of another worktree.")
        }
        .sheet(isPresented: $setsPreview) { if let project { PreviewSheet(project: project) } }
    }

    @ToolbarContentBuilder
    private var toolbar: some ToolbarContent {
        ToolbarItemGroup(placement: .primaryAction) {
            if let busy {
                HStack(spacing: 6) {
                    ProgressView().controlSize(.small)
                    Text(busy).font(.caption).foregroundStyle(Color.text2)
                }
            }
            Menu {
                Section("New conversation here") {
                    ForEach(bots.pinnedFirst.filter { $0.published != nil }) { bot in
                        Button("\(bot.published?.config.emoji ?? "") \(bot.published?.config.name ?? "")") { Task { await converse(with: bot) } }
                    }
                }
            } label: {
                Label("New conversation here", systemImage: "square.and.pencil")
            }
            .help("New conversation here")
            Menu {
                Button { Task { await preview() } } label: { Label("Preview", systemImage: "play") }
                Button { Task { await openTerminal() } } label: { Label("Terminal", systemImage: "terminal") }
                Button { setsPreview = true } label: { Label("Preview Settings", systemImage: "slider.horizontal.3") }
                Divider()
                Button { PlatformPasteboard.copy(worktree.path) } label: { Label("Copy Path", systemImage: "doc.on.doc") }
            } label: {
                Label("Run", systemImage: "play")
            }
            .help("Run")
            .disabled(busy != nil || project == nil)
        }
    }

    // MARK: Header

    @ViewBuilder
    private func header(_ model: WorktreeModel) -> some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            if let error = model.error { Text(error).font(.callout).foregroundStyle(Color.bad) }
            if let reply = model.pullRequest { pullRequest(reply) }
            if let state = model.worktree { Text(WorktreeSummary.text(state)).font(.footnote).foregroundStyle(Color.text2) }
            Picker("Compare to", selection: Binding(get: { model.scope }, set: { scope in Task { await model.show(scope) } })) {
                Text("Whole branch").tag(ChangeScope.branch)
                Text("Not committed").tag(ChangeScope.uncommitted)
            }
            .pickerStyle(.segmented)
            .labelsHidden()
            if let changes = model.changes {
                HStack(spacing: 8) {
                    Text("\(changes.files.count) files").foregroundStyle(Color.ink)
                    ChangeCounts(added: changes.added, removed: changes.removed)
                    if model.scope == .branch, let base = changes.base { Text("since \(base)").foregroundStyle(Color.text2).lineLimit(1) }
                }
                .font(.footnote)
                if changes.truncated == true { Text("Too many files: the first ones only.").font(.footnote).foregroundStyle(Color.text2) }
            }
        }
    }

    @ViewBuilder
    private func pullRequest(_ reply: PullRequestReply) -> some View {
        if let pull = reply.pullRequest {
            VStack(alignment: .leading, spacing: Spacing.xs) {
                Button { open(pull.url) } label: {
                    HStack(alignment: .firstTextBaseline, spacing: 8) {
                        Image(systemName: "arrow.triangle.pull").foregroundStyle(pull.state.tint)
                        VStack(alignment: .leading, spacing: 3) {
                            Text(pull.title).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink).multilineTextAlignment(.leading)
                            Text("#\(String(pull.number)) · \(pull.state.label)").font(.footnote).foregroundStyle(Color.text2)
                        }
                        Spacer(minLength: 0)
                        Image(systemName: "arrow.up.right").font(.footnote).foregroundStyle(Color.text3)
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                if pull.conflicts { Label("Conflicts with \(pull.base)", systemImage: "exclamationmark.triangle.fill").font(.footnote).foregroundStyle(Color.bad) }
                if let review = pull.review { Label(review.label, systemImage: review.symbol).font(.footnote).foregroundStyle(review.tint) }
                if let state = pull.checksState {
                    Button { withAnimation { showsChecks.toggle() } } label: {
                        HStack(spacing: 6) {
                            Image(systemName: state.symbol).foregroundStyle(state.tint)
                            Text(checksText(pull, state)).foregroundStyle(Color.ink)
                            Image(systemName: "chevron.right").font(.caption2.weight(.bold)).foregroundStyle(Color.text3).rotationEffect(.degrees(showsChecks ? 90 : 0))
                        }
                        .font(.footnote)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    if showsChecks {
                        ForEach(Array(pull.checks.enumerated()), id: \.offset) { _, check in
                            Button { if let url = check.url { open(url) } } label: {
                                HStack(spacing: 6) {
                                    Image(systemName: check.state.symbol).foregroundStyle(check.state.tint)
                                    Text(check.name).foregroundStyle(Color.text2).lineLimit(1)
                                }
                                .font(.footnote)
                                .padding(.leading, Spacing.md)
                            }
                            .buttonStyle(.plain)
                            .disabled(check.url == nil)
                        }
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .card()
        } else if let reason = reply.reason, let text = Self.reasons[reason] {
            Text(text).font(.footnote).foregroundStyle(Color.text2)
        }
    }

    private static let reasons: [String: LocalizedStringKey] = [
        "gh_missing": "Install GitHub's `gh` on that machine to see pull requests here.",
        "gh_login": "Sign in with `gh auth login` on that machine to see pull requests here.",
    ]

    private func checksText(_ pull: PullRequest, _ state: PullRequest.Check.State) -> String {
        switch state {
        case .failed: String(localized: "\(pull.count(.failed)) checks failed")
        case .pending: String(localized: "\(pull.count(.pending)) checks running")
        case .passed, .skipped: String(localized: "All checks passed")
        }
    }

    private func open(_ link: String) {
        guard let url = URL(string: link), ["http", "https"].contains(url.scheme) else { return }
        openURL(url)
    }

    // MARK: Actions

    private func converse(with bot: Bot) async {
        do {
            let created = try await session.api.createConversation(botId: bot.id, useDraft: false)
            _ = try await api?.attachWorktree(worktree, conversation: created.id)
            onLeave()
            AppRouter.shared.openNotification(conversationId: created.id, botId: bot.id)
        } catch {
            self.error = error.localizedDescription
        }
    }

    private func openTerminal(run: String? = nil) async {
        guard let project, let api = session.api as? any NuoComputersAPI else { return }
        do {
            let terminal = try await api.openTerminal(target: project.target, folder: worktree.path, run: run)
            workspace.terminal = terminal.id
            if run == nil { showTerminal() }
        } catch NuoError.stepUpCancelled {
        } catch {
            self.error = error.localizedDescription
        }
    }

    private func preview() async {
        guard let project, let api else { return }
        guard project.preview != nil else { return setsPreview = true }
        if project.target != TerminalInfo.gateway {
            await computers.load(session)
            guard computers.computer(project.target)?.access.browser == true else {
                return error = String(localized: "Turn on the browser of \(project.targetName) in Settings, under Computers: its localhost only opens there.")
            }
        }
        busy = String(localized: "Looking…")
        defer { busy = nil }
        do {
            if try await api.codePreviewAnswers(project: project.id, wait: false) { asksPreview = true } else { await startPreview() }
        } catch {
            self.error = error.localizedDescription
        }
    }

    private func startPreview() async {
        guard let project, let api, let command = project.preview?.command else {
            return error = String(localized: "Nothing answers at this address. Start the server, or give its command in the preview settings.")
        }
        workspace.terminal = nil
        await openTerminal(run: command)
        guard workspace.terminal != nil else { return }
        busy = String(localized: "Starting…")
        defer { busy = nil }
        if (try? await api.codePreviewAnswers(project: project.id, wait: true)) == true {
            showBrowser()
        } else {
            // The terminal says why.
            showTerminal()
        }
    }

    private func showTerminal() {
        #if os(iOS)
        cover = .terminal
        #else
        workspace.showsTerminal = true
        #endif
    }

    private func showBrowser() {
        guard let project, let url = project.preview?.url else { return }
        workspace.browserComputer = project.target == TerminalInfo.gateway ? nil : project.target
        workspace.browserAddress = url
        #if os(iOS)
        cover = .browser
        #else
        workspace.showsBrowser = true
        #endif
    }
}

struct ChangeCounts: View {
    let added: Int?
    let removed: Int?

    var body: some View {
        HStack(spacing: 5) {
            if let added, added > 0 { Text(verbatim: "+\(added)").foregroundStyle(Color.good) }
            if let removed, removed > 0 { Text(verbatim: "-\(removed)").foregroundStyle(Color.bad) }
        }
        .monospacedDigit()
    }
}

/// The changed files, each unfolding into its diff.
private struct ChangeList: View {
    let model: WorktreeModel

    var body: some View {
        if let files = model.changes?.files {
            if files.isEmpty {
                Text("No change").font(.callout).foregroundStyle(Color.text2).frame(maxWidth: .infinity).padding(.vertical, 60)
            }
            ForEach(files) { file in
                header(file)
                if let diff = model.diffs[file.path] { DiffLines(diff: diff) }
            }
        }
    }

    private func header(_ file: CodeChange) -> some View {
        let open = model.diffs[file.path] != nil
        return Button { Task { await model.toggle(file) } } label: {
            HStack(spacing: 8) {
                Image(systemName: "chevron.right").font(.caption2.weight(.bold)).foregroundStyle(Color.text3).rotationEffect(.degrees(open ? 90 : 0))
                    .opacity(file.binary == true ? 0 : 1)
                Text(verbatim: file.kind.letter).font(.system(.caption, design: .monospaced).weight(.bold)).foregroundStyle(file.kind.tint)
                    .accessibilityLabel(file.kind.label)
                VStack(alignment: .leading, spacing: 1) {
                    Text(file.name).font(.system(.footnote, design: .monospaced).weight(.medium)).foregroundStyle(Color.ink).lineLimit(1).truncationMode(.middle)
                    if let old = file.oldPath {
                        Text("was \(old)").font(.caption2).foregroundStyle(Color.text2).lineLimit(1).truncationMode(.head)
                    } else if !file.folder.isEmpty {
                        Text(file.folder).font(.caption2).foregroundStyle(Color.text2).lineLimit(1).truncationMode(.head)
                    }
                }
                Spacer(minLength: 8)
                if file.binary == true { Text("Binary").font(.caption).foregroundStyle(Color.text2) }
                ChangeCounts(added: file.added, removed: file.removed).font(.caption)
            }
            .padding(.horizontal, Spacing.gutter)
            .padding(.vertical, 9)
            .background(Color.card)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .disabled(file.binary == true)
        .contextMenu { Button { PlatformPasteboard.copy(file.path) } label: { Label("Copy Path", systemImage: "doc.on.doc") } }
        .overlay(alignment: .bottom) { Color.line.frame(height: 0.5) }
    }
}

/// Loose rows rather than one block: the list builds only those on screen, even in a diff of thousands of lines.
private struct DiffLines: View {
    let diff: WorktreeModel.Diff

    var body: some View {
        switch diff {
        case .loading:
            ProgressView().controlSize(.small).frame(maxWidth: .infinity).padding(12)
        case let .failed(message):
            Text(message).font(.footnote).foregroundStyle(Color.bad).padding(12)
        case let .lines(lines, truncated):
            if lines.isEmpty { note("No text to compare") }
            ForEach(lines) { DiffRow(line: $0) }
            if truncated { note("The rest of this diff is too long to show") }
        }
    }

    private func note(_ text: LocalizedStringKey) -> some View {
        Text(text).font(.footnote).foregroundStyle(Color.text2).padding(12)
    }
}

private struct DiffRow: View {
    let line: PatchLine

    var body: some View {
        switch line.kind {
        case .hunk, .note:
            Text(line.text)
                .font(.system(.caption2, design: .monospaced))
                .foregroundStyle(Color.text2)
                .padding(.horizontal, Spacing.gutter)
                .padding(.vertical, 5)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(Color.chip.opacity(0.6))
        case .added, .removed, .context:
            HStack(alignment: .firstTextBaseline, spacing: 0) {
                Text(verbatim: (line.new ?? line.old).map(String.init) ?? "")
                    .foregroundStyle(Color.text3)
                    .monospacedDigit()
                    .frame(width: 38, alignment: .trailing)
                Text(verbatim: mark).foregroundStyle(tint).frame(width: 18)
                Text(verbatim: line.text.isEmpty ? " " : line.text)
                    .foregroundStyle(Color.ink)
                    .textSelection(.enabled)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            .font(.system(.caption, design: .monospaced))
            .padding(.trailing, 8)
            .padding(.vertical, 1)
            .background(tint.opacity(line.kind == .context ? 0 : 0.13))
            .accessibilityElement(children: .combine)
        }
    }

    private var mark: String { line.kind == .added ? "+" : line.kind == .removed ? "-" : "" }
    private var tint: Color { line.kind == .added ? .good : line.kind == .removed ? .bad : .text3 }
}

private extension CodeChange.Kind {
    var letter: String {
        switch self {
        case .added, .untracked: "A"
        case .modified: "M"
        case .deleted: "D"
        case .renamed: "R"
        }
    }

    var tint: Color {
        switch self {
        case .added, .untracked: .good
        case .deleted: .bad
        case .modified, .renamed: .accentInk
        }
    }

    var label: LocalizedStringKey {
        switch self {
        case .added, .untracked: "Added"
        case .modified: "Modified"
        case .deleted: "Deleted"
        case .renamed: "Renamed"
        }
    }
}

private extension PullRequest.State {
    var label: String {
        switch self {
        case .open: String(localized: "pullRequest.open", defaultValue: "Open")
        case .draft: String(localized: "Draft")
        case .merged: String(localized: "Merged")
        case .closed: String(localized: "Closed")
        }
    }

    var tint: Color {
        switch self {
        case .open: .good
        case .draft: .text2
        case .merged: .purple
        case .closed: .bad
        }
    }
}

private extension PullRequest.Review {
    var label: String {
        switch self {
        case .approved: String(localized: "Approved")
        case .required: String(localized: "Review required")
        case .changesRequested: String(localized: "Changes requested")
        }
    }

    var symbol: String {
        switch self {
        case .approved: "checkmark.seal.fill"
        case .required: "eye"
        case .changesRequested: "arrow.uturn.left.circle.fill"
        }
    }

    var tint: Color {
        switch self {
        case .approved: .good
        case .required: .text2
        case .changesRequested: .bad
        }
    }
}

private extension PullRequest.Check.State {
    var symbol: String {
        switch self {
        case .pending: "clock"
        case .passed: "checkmark.circle.fill"
        case .failed: "xmark.circle.fill"
        case .skipped: "minus.circle"
        }
    }

    var tint: Color {
        switch self {
        case .pending: .accentInk
        case .passed: .good
        case .failed: .bad
        case .skipped: .text3
        }
    }
}
