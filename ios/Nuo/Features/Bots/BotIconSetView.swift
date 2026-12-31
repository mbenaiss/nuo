import SwiftUI

/// Settings › Bot Icons: one set for every bot, seen on the user's own bots before it is applied.
struct BotIconSetView: View {
    @Environment(BotsStore.self) private var store
    @State private var picked: BotIconSet?
    @State private var replacesImages = true
    @State private var applying = false
    @State private var error: String?

    private var bots: [Bot] { store.pinnedFirst }
    private var choice: BotIconSet? { picked ?? BotIconSet.shared(by: bots) }
    private var hasImages: Bool { bots.contains { $0.published?.config.logo != nil || $0.draft?.logo != nil } }

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 12) {
                preview
                if hasImages {
                    Toggle(isOn: $replacesImages) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text("Replace custom images")
                            Text("Bots with their own image take the set too.").font(.footnote).foregroundStyle(Color.text2)
                        }
                    }
                    .tint(Color.accent)
                    .padding(16)
                    .background(Color.card, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
                }
                SectionHeader(title: "Sets").padding(.top, 12).padding(.horizontal, 4)
                ForEach(BotIconSet.all, id: \.self) { set in
                    BotIconSetRow(set: set, selected: set == choice) {
                        Haptics.selection()
                        picked = set
                    }
                }
            }
            .padding(16)
            .frame(maxWidth: 720)
            .frame(maxWidth: .infinity)
        }
        .background(Color.canvas)
        .floatingBar { footer }
        .navigationTitle("Bot Icons")
        .navigationBarTitleDisplayMode(.inline)
        .task { if store.bots.isEmpty { await store.load() } }
    }

    private var preview: some View {
        let cast = choice?.cast(for: bots)
        return VStack(alignment: .leading, spacing: 12) {
            SectionHeader(title: "Your bots")
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 76), spacing: 8)], spacing: 14) {
                ForEach(bots) { bot in
                    VStack(spacing: 6) {
                        BotAvatar(config: look(bot, cast: cast), size: 56)
                        Text(bot.config?.name ?? "").font(.caption).foregroundStyle(Color.text2).lineLimit(1)
                    }
                    .frame(maxWidth: .infinity)
                    .accessibilityElement(children: .combine)
                }
            }
            Text("You can still pick another character for one bot in its editor.").font(.footnote).foregroundStyle(Color.text2)
        }
        .padding(16)
        .background(Color.card, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
    }

    private var footer: some View {
        VStack(spacing: 8) {
            if let error { Text(error).font(.footnote).foregroundStyle(Color.bad).multilineTextAlignment(.center) }
            // Mixed bots and nothing picked yet: there is nothing to apply.
            if choice != nil {
                Button {
                    Task { await apply() }
                } label: {
                    if applying { ProgressView().tint(Color.onAccent) } else { Text(changesSomething ? "Apply to All Bots" : "Applied to All Bots") }
                }
                // Glass ignores the opacity of a disabled button, so what has nothing to do loses the orange instead.
                .buttonStyle(InkButtonStyle(prominent: changesSomething || applying))
                .disabled(!changesSomething || applying)
            }
        }
        .frame(maxWidth: 720)
        .padding(.horizontal, 16)
        .padding(.vertical, Spacing.xs)
    }

    /// nil cast: the bots are mixed and nothing is picked yet, so they show as they are.
    private func look(_ bot: Bot, cast: [String: BotIcon]?) -> BotConfig? {
        guard let cast, var config = bot.config else { return bot.config }
        config.icon = cast[bot.id]?.id
        if replacesImages { config.logo = nil }
        return config
    }

    private var changesSomething: Bool {
        guard let choice else { return false }
        let cast = choice.cast(for: bots)
        return bots.contains { bot in
            [bot.published?.config, bot.draft].compactMap(\.self).contains { config in
                config.icon != cast[bot.id]?.id || (replacesImages && config.logo != nil)
            }
        }
    }

    private func apply() async {
        guard let choice else { return }
        applying = true
        defer { applying = false }
        do {
            try await store.apply(choice, replacingImages: replacesImages && hasImages)
            picked = nil
            error = nil
            Haptics.success()
        } catch {
            self.error = error.localizedDescription
            Haptics.error()
        }
    }
}

/// `-demo -demoScreen settings -demoBotIcons`, for scripted screenshots.
enum BotIconSetDemo {
    static var opensScreen: Bool {
        let arguments = ProcessInfo.processInfo.arguments
        return arguments.contains("-demo") && arguments.contains("-demoBotIcons")
    }
}

private struct BotIconSetRow: View {
    let set: BotIconSet
    let selected: Bool
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 10) {
                HStack {
                    Text(set.label).font(.body.weight(.medium)).foregroundStyle(Color.ink)
                    Spacer()
                    Image(systemName: selected ? "checkmark.circle.fill" : "circle")
                        .font(.title3)
                        .foregroundStyle(selected ? Color.ink : Color.text3)
                }
                HStack(spacing: 4) {
                    ForEach(set.samples, id: \.self) { character in
                        BotCharacterView(character: character, size: 36).frame(maxWidth: .infinity)
                    }
                }
                .accessibilityHidden(true)
            }
            .padding(16)
            .background(Color.card, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
            .contentShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
        }
        .buttonStyle(PressableStyle())
        .accessibilityAddTraits(selected ? .isSelected : [])
    }
}

extension BotIconSet {
    var label: LocalizedStringKey {
        switch self {
        case .silhouettes: "Silhouettes"
        case let .series(series): series.label
        }
    }

    fileprivate var samples: [BotCharacter] {
        BotCharacter.Shape.allCases.compactMap { shape in
            guard let role = shape.role else { return nil }
            var character = BotCharacter(shape: shape)
            if case let .series(series) = self { character.icon = BotIcon(series: series, role: role) }
            return character
        }
    }
}
