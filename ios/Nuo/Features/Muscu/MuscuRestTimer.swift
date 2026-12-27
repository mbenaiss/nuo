import SwiftUI

/// The rest on the whole screen, to read from the bench: it opens when a rest starts in the Coach's chat, or from a tap
/// on the chat's bar or on the rest's lock screen activity. It closes by itself once the rest is over.
struct MuscuRestTimer: View {
    let onClose: () -> Void

    /// Kept once the store has none, for « Back to it ».
    @State private var shown: MuscuRestLink.Rest?

    private var store: MuscuStore { .shared }

    var body: some View {
        VStack(spacing: Spacing.lg) {
            Button(action: onClose) {
                Label("Reduce the timer", systemImage: "chevron.down")
                    .labelStyle(.iconOnly)
                    .font(.headline)
                    .foregroundStyle(Color.ink)
                    .frame(width: 44, height: 44)
                    .background(Color.card, in: Circle())
                    .contentShape(Circle())
            }
            .buttonStyle(.plain)
            .frame(maxWidth: .infinity, alignment: .leading)
            Spacer(minLength: 0)
            if let rest = store.rest ?? shown {
                countdown(rest)
                Spacer(minLength: 0)
                controls.opacity(store.rest == nil ? 0 : 1).disabled(store.rest == nil)
            }
        }
        .padding(.horizontal, Spacing.gutter)
        .padding(.vertical, Spacing.sm)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color.canvas.ignoresSafeArea())
        .onChange(of: store.rest, initial: true) { _, rest in
            if let rest { shown = rest }
        }
        .task(id: store.rest) {
            guard store.rest == nil else { return }
            // Skipped, here or on the watch: nothing left to say.
            if let shown, shown.until <= .now {
                try? await Task.sleep(for: .seconds(4))
                guard !Task.isCancelled else { return }
            }
            onClose()
        }
    }

    private func countdown(_ rest: MuscuRestLink.Rest) -> some View {
        TimelineView(.periodic(from: .now, by: 0.2)) { context in
            let left = rest.left(at: context.date)
            VStack(spacing: Spacing.xl) {
                Text(left > 0 ? rest.title : String(localized: "Rest over"))
                    .font(.title2.weight(.semibold))
                    .foregroundStyle(Color.accentInk)
                ZStack {
                    Circle().stroke(Color.accentSoft, lineWidth: 18)
                    Circle()
                        .trim(from: 0, to: rest.fractionLeft(at: context.date))
                        .stroke(Color.accent, style: StrokeStyle(lineWidth: 18, lineCap: .round))
                        .rotationEffect(.degrees(-90))
                        .animation(.linear(duration: 0.2), value: context.date)
                    Text(left > 0 ? MuscuFormat.clock(left) : String(localized: "Back to it"))
                        .font(.system(size: left > 0 ? 116 : 44, weight: .heavy, design: .rounded))
                        .monospacedDigit()
                        .foregroundStyle(Color.ink)
                        .multilineTextAlignment(.center)
                        .lineLimit(left > 0 ? 1 : 2)
                        .minimumScaleFactor(0.4)
                        .padding(.horizontal, 30)
                }
                .aspectRatio(1, contentMode: .fit)
                .frame(maxWidth: 420)
                .padding(.horizontal, Spacing.xs)
                Text("Up next: \(rest.next)")
                    .font(.title3)
                    .foregroundStyle(Color.text2)
                    .multilineTextAlignment(.center)
                    .lineLimit(2)
            }
            .accessibilityElement(children: .combine)
            .accessibilityAddTraits(.updatesFrequently)
        }
    }

    private var controls: some View {
        HStack(spacing: Spacing.sm) {
            Button {
                store.addRest(MuscuRestLink.moreRestSeconds)
            } label: {
                Text(verbatim: "+\(MuscuRestLink.moreRestSeconds) s").frame(maxWidth: .infinity, minHeight: 44)
            }
            Button {
                store.endRest()
            } label: {
                Text("Skip").frame(maxWidth: .infinity, minHeight: 44)
            }
        }
        .font(.title3.weight(.semibold))
        .buttonStyle(.bordered)
        .tint(Color.accentInk)
    }
}
