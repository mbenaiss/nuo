import SwiftUI

/// A post's picture, or its subject's emoji when it has none yet.
struct IdeaCover: View {
    let image: String?
    var emoji: String?
    var pixels: CGFloat = 640

    var body: some View {
        Color.chip
            .overlay {
                if let image {
                    RemoteImage(url: image, maxPixel: pixels)
                } else {
                    Text(emoji ?? "💡").font(.title)
                }
            }
            .clipped()
            .accessibilityHidden(true)
    }
}

/// An idea in a list: its picture, its title and what it is about.
struct IdeaRow: View {
    let idea: IdeaSummary
    var emoji: String?
    /// Said in place of the summary, for a list that mixes subjects.
    var detail: String?

    var body: some View {
        HStack(spacing: Spacing.sm) {
            IdeaCover(image: idea.image, emoji: emoji, pixels: 240)
                .frame(width: 56, height: 72)
                .clipShape(RoundedRectangle(cornerRadius: Radius.xs, style: .continuous))
            VStack(alignment: .leading, spacing: 2) {
                Text(idea.title).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink).lineLimit(2)
                if let text = detail ?? idea.summary ?? idea.author {
                    Text(text).font(.footnote).foregroundStyle(Color.text2).lineLimit(2)
                }
            }
            .multilineTextAlignment(.leading)
            Spacer(minLength: 0)
            if idea.doneOn != nil {
                Image(systemName: "checkmark.circle.fill").foregroundStyle(Color.good).accessibilityLabel("Done")
            }
            Image(systemName: "chevron.right").font(.caption.weight(.semibold)).foregroundStyle(Color.text3)
        }
        .padding(.horizontal, Spacing.sm)
        .padding(.vertical, Spacing.xs)
        .contentShape(Rectangle())
    }
}

/// Rows of ideas in one card, each opening its sheet.
struct IdeaRows: View {
    let ideas: [IdeaSummary]
    /// The subject under each title, for a list that mixes them.
    var showsSubject = false
    private let store = IdeasStore.shared

    init(ideas: [IdeaSummary], showsSubject: Bool = false) {
        self.ideas = ideas
        self.showsSubject = showsSubject
    }

    var body: some View {
        LazyVStack(spacing: 0) {
            ForEach(ideas) { idea in
                let subject = store.subject(of: idea)
                NavigationLink(value: Route.idea(idea.id)) {
                    IdeaRow(idea: idea, emoji: subject?.emoji, detail: showsSubject ? subject.map { "\($0.emoji) \($0.name)" } : nil)
                }
                .buttonStyle(.plain)
                if idea.id != ideas.last?.id { Divider().overlay(Color.line).padding(.leading, 80) }
            }
        }
        .groupCard()
    }
}

/// The one question Nuo asks when two subjects fit as well as each other.
struct IdeaQuestionCard: View {
    let idea: IdeaSummary
    @State private var sending = false

    var body: some View {
        if let question = idea.question {
            VStack(alignment: .leading, spacing: Spacing.sm) {
                HStack(alignment: .top, spacing: Spacing.sm) {
                    IdeaCover(image: idea.image, pixels: 240)
                        .frame(width: 48, height: 64)
                        .clipShape(RoundedRectangle(cornerRadius: Radius.xs, style: .continuous))
                    VStack(alignment: .leading, spacing: 2) {
                        Text(idea.title).font(.footnote).foregroundStyle(Color.text2).lineLimit(2)
                        Text(question.text).font(.headline).foregroundStyle(Color.ink)
                    }
                    .fixedSize(horizontal: false, vertical: true)
                }
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: Spacing.xs) { options(question) }
                    VStack(alignment: .leading, spacing: Spacing.xs) { options(question) }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .card()
            .disabled(sending)
        }
    }

    private func options(_ question: IdeaQuestion) -> some View {
        ForEach(question.options, id: \.self) { option in
            Button {
                Haptics.selection()
                sending = true
                Task {
                    await IdeasStore.shared.change { _ = try await $0.placeIdea(id: idea.id, subject: option.subject) }
                    sending = false
                }
            } label: {
                ChipButtonLabel(title: option.label)
            }
            .buttonStyle(.plain)
        }
    }
}

/// What the shops have for one garment of a post; a tap opens the article.
struct IdeaFoundRow: View {
    let garment: IdeaDetails.Garment
    let piece: Idea.Finds.Piece
    let open: (ArticlePayload) -> Void

    var body: some View {
        Group {
            if !piece.searched {
                HStack(spacing: Spacing.xs) {
                    ProgressView().controlSize(.small)
                    Text("Nuo is looking in the shops…")
                }
            } else if piece.failed == true {
                Text("The search didn't work. Try again from the menu.")
            } else if piece.articles.isEmpty {
                Text("Nothing close enough in the shops")
            } else {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(alignment: .top, spacing: Spacing.sm) {
                        ForEach(piece.articles, id: \.url) { article in
                            IdeaFoundTile(article: article.card(for: garment), gone: article.available == false, exact: article.exact, open: open)
                        }
                    }
                    .fixedSize(horizontal: false, vertical: true)
                }
            }
        }
        .font(.footnote)
        .foregroundStyle(Color.text2)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.bottom, Spacing.sm)
    }
}

private struct IdeaFoundTile: View {
    let article: ArticlePayload
    let gone: Bool
    let exact: Bool
    let open: (ArticlePayload) -> Void

    private static let width: CGFloat = 156

    var body: some View {
        Button { Haptics.tap(); open(article) } label: {
            VStack(alignment: .leading, spacing: Spacing.xxs) {
                ArticlePhoto(url: article.image, maxPixel: Self.width * 3)
                    .frame(width: Self.width, height: 190)
                    .clipShape(RoundedRectangle(cornerRadius: Radius.sm, style: .continuous))
                    .overlay(RoundedRectangle(cornerRadius: Radius.sm, style: .continuous).strokeBorder(Color.line))
                if let badge = article.badge {
                    Text(badge).font(.footnote.weight(.semibold)).foregroundStyle(exact ? Color.good : Color.text2)
                }
                Text(verbatim: [article.brand, article.name].compactMap { $0 }.joined(separator: " · "))
                    .font(.footnote).foregroundStyle(Color.ink).lineLimit(2)
                ArticlePrice(article: article, font: .subheadline)
                if gone { Text("Out of stock").font(.footnote.weight(.semibold)).foregroundStyle(Color.bad) }
                Spacer(minLength: 0)
                Label("Preview", systemImage: "eye")
                    .font(.footnote.weight(.semibold)).foregroundStyle(Color.ink)
                    .frame(maxWidth: .infinity, minHeight: 36)
                    .background(Color.chip, in: RoundedRectangle(cornerRadius: Radius.xs, style: .continuous))
            }
            .multilineTextAlignment(.leading)
            .frame(width: Self.width, alignment: .leading)
            .contentShape(Rectangle())
        }
        .buttonStyle(PressableStyle())
    }
}

/// What to ask a bot about the ideas; the sheet lets the user choose which bot, and change the words.
struct IdeaAsk: Identifiable {
    let id = UUID()
    let text: String
}

extension View {
    func ideaAsk(_ ask: Binding<IdeaAsk?>) -> some View {
        sheet(item: ask) { ask in
            NewThreadSheet(prompt: ask.text) { conversation in
                AppRouter.shared.openChat(botId: conversation.botId, conversationId: conversation.id)
            }
        }
    }

    func ideaFailure() -> some View {
        let store = IdeasStore.shared
        return alert("That didn't work", isPresented: Binding(get: { store.failure != nil }, set: { if !$0 { store.failure = nil } })) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(store.failure ?? "")
        }
    }
}

/// In the home: how many ideas wait, and whether one of them asks something.
struct IdeasHomeCard: View {
    @Environment(\.scenePhase) private var scenePhase
    private let store = IdeasStore.shared

    var body: some View {
        if store.available {
            NavigationLink(value: Route.ideas) {
                HStack(spacing: 12) {
                    Image(systemName: "lightbulb")
                        .font(.body.weight(.medium))
                        .foregroundStyle(Color.accentInk)
                        .frame(width: 38, height: 38)
                        .background(Color.accentSoft, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                    VStack(alignment: .leading, spacing: 2) {
                        Text("Ideas").font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                        Text(line).font(.subheadline).foregroundStyle(Color.text2).lineLimit(2).multilineTextAlignment(.leading)
                    }
                    Spacer(minLength: 0)
                    Image(systemName: "chevron.right").font(.caption.weight(.semibold)).foregroundStyle(Color.text3)
                }
                .padding(12)
                .background(Color.card, in: RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: Radius.md, style: .continuous).strokeBorder(Color.line))
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .task(id: store.session(active: scenePhase != .background)) { if scenePhase != .background { await store.follow() } }
        }
    }

    private var line: String {
        guard let list = store.list, !list.ideas.isEmpty else { return String(localized: "The Reels you save, sorted") }
        if !list.asking.isEmpty { return String(localized: "\(list.asking.count) questions for you") }
        if !list.reading.isEmpty { return String(localized: "Nuo is reading \(list.reading.count) posts…") }
        if let moment = list.moment, let idea = store.idea(moment.id) { return "\(moment.title) \(idea.title)" }
        return String(localized: "\(list.filed.count) ideas")
    }
}

extension IdeaList.Moment {
    var title: String {
        switch when {
        case "evening": String(localized: "For tonight?")
        case "weekend": String(localized: "For this weekend?")
        default: String(localized: "Remember this one?")
        }
    }
}
