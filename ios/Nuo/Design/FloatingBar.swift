import SwiftUI

extension EnvironmentValues {
    /// True in a bar that floats over what scrolls: its buttons are glass there, and plain fills inside a card.
    @Entry var inFloatingBar = false
}

extension View {
    /// A bar over the end of what scrolls. It has no ground of its own: the content blurs and fades under it.
    func floatingBar<Bar: View>(spacing: CGFloat? = nil, @ViewBuilder bar: () -> Bar) -> some View {
        safeAreaBar(edge: .bottom, spacing: spacing) {
            // One container: pieces of glass cannot sample each other, and those side by side look alike.
            GlassEffectContainer(spacing: 0) { bar() }
                .environment(\.inFloatingBar, true)
        }
        // Built with the iOS 27 SDK, the automatic style draws a hard line over the bar.
        .scrollEdgeEffectStyle(.soft, for: .bottom)
    }

    /// Glass of a control that floats: the composer, a palette, a chip over the transcript. Interactive glass takes the
    /// touches over its whole area, including those meant for a menu drawn on top of it. `dense` is for a field over a
    /// list of text: its placeholder has to stand out from the rows passing under it.
    func glassSurface(radius: CGFloat, interactive: Bool = true, dense: Bool = false) -> some View {
        glassEffect(.regular.tint(dense ? Color.card.opacity(0.6) : nil).interactive(interactive), in: .rect(cornerRadius: radius))
    }

    /// Ground of a wide button: glass in a floating bar, where only the main action takes the orange.
    func actionSurface(prominent: Bool) -> some View { modifier(ActionSurface(prominent: prominent)) }

    /// Ground of a chip: glass in a floating bar.
    func chipSurface() -> some View { modifier(ChipSurface()) }
}

private struct ActionSurface: ViewModifier {
    let prominent: Bool
    @Environment(\.inFloatingBar) private var floats

    func body(content: Content) -> some View {
        if floats {
            content
                .contentShape(Capsule())
                .glassEffect(prominent ? .regular.tint(Color.accent).interactive() : .regular.interactive(), in: .capsule)
        } else {
            content.background(prominent ? Color.accent : Color.chip, in: Capsule())
        }
    }
}

private struct ChipSurface: ViewModifier {
    @Environment(\.inFloatingBar) private var floats

    func body(content: Content) -> some View {
        if floats {
            content.contentShape(Capsule()).glassEffect(.regular.interactive(), in: .capsule)
        } else {
            content.background(CardFill(), in: Capsule()).contentShape(Capsule())
        }
    }
}
