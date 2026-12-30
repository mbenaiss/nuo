import SwiftUI

/// `::ideas`: ideas the user saved, brought back because they fit what they asked. A tap opens the idea.
struct IdeasCard: View {
    let payload: IdeasPayload
    @Environment(\.openURL) private var openURL

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.sm) {
            if let title = payload.title {
                Text(inlineMarkdown(title))
                    .font(.subheadline)
                    .foregroundStyle(Color.text2)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.horizontal, CardMetrics.textInset)
            }
            VStack(spacing: 0) {
                ForEach(Array(payload.items.enumerated()), id: \.offset) { index, idea in
                    if index > 0 { Divider().overlay(Color.line).padding(.leading, 84) }
                    HStack(spacing: 0) {
                        Button {
                            Haptics.tap()
                            if let link = idea.link { openURL(link) }
                        } label: { row(idea) }
                            .buttonStyle(.plain)
                        FavoriteButton(favorite: idea.favorite).padding(.trailing, Spacing.sm)
                    }
                }
            }
            .card(padding: 0)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func row(_ idea: IdeaPayload) -> some View {
        HStack(spacing: Spacing.sm) {
            IdeaCover(image: idea.image, pixels: 240)
                .frame(width: 60, height: 80)
                .clipShape(RoundedRectangle(cornerRadius: Radius.xs, style: .continuous))
            VStack(alignment: .leading, spacing: 2) {
                if let subject = idea.subject { Text(subject).font(.caption.weight(.semibold)).foregroundStyle(Color.accentInk) }
                Text(idea.title).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink).lineLimit(2)
                if let why = idea.why { Text(why).font(.footnote).foregroundStyle(Color.text2).lineLimit(3) }
            }
            .multilineTextAlignment(.leading)
            Spacer(minLength: 0)
            Image(systemName: "chevron.right").font(.caption.weight(.semibold)).foregroundStyle(Color.text3)
        }
        .padding(Spacing.sm)
        .contentShape(Rectangle())
    }
}
