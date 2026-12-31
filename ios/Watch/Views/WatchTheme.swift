import SwiftUI

extension Color {
    init(hex: UInt32, opacity: Double = 1) {
        self.init(.sRGB, red: Double((hex >> 16) & 0xFF) / 255, green: Double((hex >> 8) & 0xFF) / 255, blue: Double(hex & 0xFF) / 255, opacity: opacity)
    }

    /// What can be done or needs attention, nothing else. One filled orange button per screen.
    static let accent = Color(hex: 0xFF6A2B)
    static let surface = Color(hex: 0x1C1C1C)
    static let surface2 = Color(hex: 0x2A2A2A)
    static let userBubble = Color(hex: 0x333333)
    static let good = Color(hex: 0x43C27A)
    static let bad = Color(hex: 0xF0585D)
}

extension Font {
    #if os(watchOS)
    static let watchTitle = Font.headline
    static let watchText = Font.body
    static let watchDetail = Font.footnote
    #else
    // The Mac tests draw these screens: at the watch's sizes, not the Mac's.
    static let watchTitle = Font.system(size: 16, weight: .semibold)
    static let watchText = Font.system(size: 16)
    static let watchDetail = Font.system(size: 13)
    #endif
}

/// A button as wide as the screen: orange with black text for its one main action, grey for the others, glass in a
/// `watchBar`.
struct WatchButtonStyle: ButtonStyle {
    var prominent = false
    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.inWatchBar) private var inBar

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.watchTitle)
            .foregroundStyle(prominent ? Color.black : configuration.role == .destructive ? Color.bad : Color.white)
            .multilineTextAlignment(.center)
            .lineLimit(2)
            .minimumScaleFactor(0.75)
            .padding(.horizontal, 10)
            .frame(maxWidth: .infinity, minHeight: 44)
            .watchSurface(prominent ? .accent : .surface2, glass: inBar, in: Capsule())
            .contentShape(Capsule())
            .opacity(isEnabled ? 1 : 0.45)
            .modifier(PressEffect(isPressed: configuration.isPressed))
    }
}

/// A light press under the finger, so a tap on a small screen feels taken.
struct PillPressStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.modifier(PressEffect(isPressed: configuration.isPressed))
    }
}

private struct PressEffect: ViewModifier {
    let isPressed: Bool

    func body(content: Content) -> some View {
        content
            .scaleEffect(isPressed ? 0.95 : 1)
            .opacity(isPressed ? 0.8 : 1)
            .animation(.easeOut(duration: 0.12), value: isPressed)
    }
}

extension EnvironmentValues {
    @Entry var inWatchBar = false
}

extension View {
    /// Glass over scrolling content, a plain fill elsewhere. The glass takes the colour only of the orange action.
    @ViewBuilder func watchSurface<S: Shape>(_ color: Color, glass: Bool, in shape: S) -> some View {
        if glass {
            glassEffect(.regular.tint(color == .accent ? color : nil).interactive(), in: shape)
        } else {
            background(color, in: shape)
        }
    }

    /// The buttons of a screen that stay in reach: they float over its content, which fades under them.
    func watchBar<Bar: View>(@ViewBuilder _ bar: () -> Bar) -> some View {
        safeAreaBar(edge: .bottom) {
            bar().padding(.horizontal, 4).environment(\.inWatchBar, true)
        }
        .scrollEdgeEffectStyle(.soft, for: .bottom)
    }

    /// The ground of a row or a card outside a List.
    func watchRow() -> some View {
        frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
            .padding(.horizontal, 12)
            .background(Color.surface, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
            .contentShape(Rectangle())
    }
}

/// Three dots breathing while a bot works.
struct PulsingDots: View {
    @State private var phase = false

    var body: some View {
        HStack(spacing: 4) {
            ForEach(0..<3, id: \.self) { index in
                Circle()
                    .fill(.secondary)
                    .frame(width: 6, height: 6)
                    .scaleEffect(phase ? 1 : 0.5)
                    .opacity(phase ? 1 : 0.35)
                    .animation(.easeInOut(duration: 0.6).repeatForever().delay(Double(index) * 0.18), value: phase)
            }
        }
        .onAppear { phase = true }
    }
}

enum WorkSummary {
    static func label(durationMs: Int?, steps: Int) -> String? {
        guard durationMs != nil || steps > 0 else { return nil }
        var parts: [String] = []
        if let durationMs {
            let seconds = max(1, durationMs / 1000)
            parts.append(seconds < 60 ? String(localized: "Worked \(seconds) s") : String(localized: "Worked \(seconds / 60) min \(seconds % 60) s"))
        }
        if steps > 0 { parts.append(String(localized: "\(steps) steps")) }
        return parts.joined(separator: " · ")
    }
}
