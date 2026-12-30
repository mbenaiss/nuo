import SwiftUI

/// `::inspirations`: a board of photos (Pinterest, Instagram…); the user taps the ones they like, adds a word, and the
/// bot searches from there. Answered like a question card, and frozen once it is.
struct InspirationsCard: View {
    let payload: InspirationsPayload
    @Environment(\.sendCardPrompt) private var sendPrompt
    @Environment(\.questionContext) private var context
    @Environment(\.openURL) private var openURL
    @State private var picked: Set<String> = []
    @State private var comment = ""
    @State private var enlarged: InspirationPayload?

    var body: some View {
        VStack(alignment: .leading, spacing: CardMetrics.headerGap) {
            header
            Text(inlineMarkdown(payload.question.question))
                .font(.headline)
                .foregroundStyle(Color.ink)
                .fixedSize(horizontal: false, vertical: true)
            board
            if reply == nil { answerBar }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .card()
        .fullScreenCover(item: $enlarged) { ImageViewer(url: $0.image) }
    }

    /// The user's message that answered this card.
    private var reply: String? {
        QuestionReply.reply(to: [payload.question], among: context.cards, in: context.replies, queued: context.queued)
    }

    private var interactive: Bool { context.canAnswer && reply == nil && sendPrompt != nil }

    /// What is highlighted: the taps, or what the sent answer says.
    private var chosen: Set<String> { reply.map { payload.picked(in: $0, among: context.cards) } ?? picked }

    private var header: some View {
        HStack(spacing: Spacing.xs) {
            Kicker(text: String(localized: "Inspirations"), symbol: "sparkles")
            Spacer(minLength: 0)
            if reply != nil {
                Label("Answered", systemImage: "checkmark.circle.fill")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(Color.good)
            }
        }
    }

    private var board: some View {
        LazyVGrid(columns: [GridItem(.adaptive(minimum: CardMetrics.inspirationMinWidth), spacing: Spacing.xs, alignment: .top)], spacing: Spacing.sm) {
            ForEach(payload.items, id: \.id) { idea in
                tile(idea)
            }
        }
    }

    private func tile(_ idea: InspirationPayload) -> some View {
        let isChosen = chosen.contains(idea.id)
        return VStack(alignment: .leading, spacing: Spacing.xxs) {
            Button { toggle(idea) } label: {
                Color.clear
                    .aspectRatio(CardMetrics.inspirationRatio, contentMode: .fit)
                    .overlay { RemoteImage(url: idea.image) }
                    .clipShape(RoundedRectangle(cornerRadius: Radius.sm, style: .continuous))
                    .overlay(alignment: .topTrailing) { mark(isChosen) }
                    .overlay(RoundedRectangle(cornerRadius: Radius.sm, style: .continuous)
                        .strokeBorder(isChosen ? Color.accent : Color.line, lineWidth: isChosen ? 3 : 1))
                    .contentShape(RoundedRectangle(cornerRadius: Radius.sm, style: .continuous))
            }
            .buttonStyle(PressableStyle())
            .disabled(!interactive)
            .accessibilityLabel(idea.caption ?? String(localized: "Photo \(idea.id)"))
            .accessibilityAddTraits(isChosen ? .isSelected : [])
            .overlay(alignment: .bottomTrailing) { enlargeButton(idea) }
            .overlay(alignment: .bottomLeading) { FavoriteButton(favorite: idea.favorite, look: .photo) }
            .contextMenu {
                if let link = idea.link {
                    Button { openURL(link) } label: {
                        Label(idea.source.map { String(localized: "Open in \($0)") } ?? String(localized: "Open the page"), systemImage: "arrow.up.right.square")
                    }
                }
            }
            if let caption = idea.caption {
                Text(caption).font(.caption).foregroundStyle(Color.text2).lineLimit(2)
            }
        }
        .opacity(reply != nil && !chosen.isEmpty && !isChosen ? 0.45 : 1)
    }

    private func mark(_ isChosen: Bool) -> some View {
        Image(systemName: isChosen ? "checkmark.circle.fill" : "circle")
            .font(.title3.weight(.semibold))
            .symbolRenderingMode(.palette)
            .foregroundStyle(Color.white, isChosen ? Color.accent : Color.white)
            .shadow(color: .black.opacity(0.4), radius: 2)
            .padding(Spacing.xs)
            .opacity(reply == nil || isChosen ? 1 : 0)
    }

    private func enlargeButton(_ idea: InspirationPayload) -> some View {
        Button { enlarged = idea } label: {
            Image(systemName: "arrow.up.left.and.arrow.down.right")
                .font(.caption.weight(.bold))
                .foregroundStyle(Color.white)
                .padding(Spacing.xs)
                .background(Color.black.opacity(0.45), in: Circle())
                .padding(Spacing.xxs)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Enlarge the photo")
    }

    private var answerBar: some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            TextField("What you like, what you don't…", text: $comment, axis: .vertical)
                .font(.subheadline)
                .lineLimit(1...4)
                .textFieldStyle(.plain)
                .padding(.horizontal, Spacing.sm)
                .padding(.vertical, Spacing.xs + 2)
                .background(Color.canvas, in: RoundedRectangle(cornerRadius: Radius.sm, style: .continuous))
            HStack(spacing: Spacing.xs) {
                Button { send(others: true) } label: {
                    ChipButtonLabel(title: String(localized: "Other ideas"), symbol: "arrow.triangle.2.circlepath")
                }
                .buttonStyle(.plain)
                Spacer(minLength: 0)
                Button { send(others: false) } label: {
                    ChipButtonLabel(title: picked.isEmpty ? String(localized: "Send") : String(localized: "Search (\(picked.count))"), symbol: "paperplane.fill", prominent: true)
                }
                .buttonStyle(.plain)
                .disabled(isEmpty)
                .opacity(isEmpty ? 0.5 : 1)
            }
        }
        .disabled(!interactive)
        .opacity(interactive ? 1 : 0.6)
    }

    private var isEmpty: Bool { picked.isEmpty && comment.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }

    private func toggle(_ idea: InspirationPayload) {
        Haptics.selection()
        if picked.contains(idea.id) { picked.remove(idea.id) } else { picked.insert(idea.id) }
    }

    private func send(others: Bool) {
        Haptics.send()
        sendPrompt?.answer(payload.message(picked: picked, comment: comment, others: others ? String(localized: "Show me other ideas") : nil))
    }
}
