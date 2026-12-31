import SwiftUI

extension Color {
    init(hex: UInt32, opacity: Double = 1) {
        let r = Double((hex >> 16) & 0xFF) / 255
        let g = Double((hex >> 8) & 0xFF) / 255
        let b = Double(hex & 0xFF) / 255
        self.init(.sRGB, red: r, green: g, blue: b, opacity: opacity)
    }

    /// Parses `#RRGGBB` (bot colors come from the gateway as hex strings).
    init?(hexString: String) {
        var text = hexString.trimmingCharacters(in: .whitespaces)
        if text.hasPrefix("#") { text.removeFirst() }
        guard text.count == 6, let value = UInt32(text, radix: 16) else { return nil }
        self.init(hex: value)
    }

    static func adaptive(light: UInt32, dark: UInt32, lightAlpha: Double = 1, darkAlpha: Double = 1) -> Color {
        Color.dynamic { isDark in
            let hex = isDark ? dark : light
            return PlatformColor(
                red: CGFloat((hex >> 16) & 0xFF) / 255,
                green: CGFloat((hex >> 8) & 0xFF) / 255,
                blue: CGFloat(hex & 0xFF) / 255,
                alpha: isDark ? darkAlpha : lightAlpha
            )
        }
    }
}

/// Pure neutral greys: no blue or violet tint, in light or dark. Orange marks what can be done or needs attention.
extension Color {
    #if os(macOS)
    static let canvas = Color.adaptive(light: 0xFFFFFF, dark: 0x1B1B1B)
    static let card = Color.adaptive(light: 0xF4F4F4, dark: 0x262626)
    static let chip = Color.adaptive(light: 0xE8E8E8, dark: 0x333333)
    /// A tile inside a card.
    static let well = Color.adaptive(light: 0xEBEBEB, dark: 0x303030)
    static let line = Color.adaptive(light: 0xDDDDDD, dark: 0x363636)
    static let sidebar = Color.adaptive(light: 0xEDEDED, dark: 0x131313)
    static let page = canvas
    static let pageCard = card
    #else
    static let canvas = Color.adaptive(light: 0xF2F2F2, dark: 0x000000)
    static let card = Color.adaptive(light: 0xFFFFFF, dark: 0x191919)
    static let chip = Color.adaptive(light: 0xE8E8E8, dark: 0x2A2A2A)
    /// A tile inside a card.
    static let well = Color.adaptive(light: 0xF0F0F0, dark: 0x242424)
    static let line = Color.adaptive(light: 0xDDDDDD, dark: 0x2C2C2C)
    /// Ground of a screen that is read rather than browsed (a chat, a gym session), and its cards (`CardFill`).
    static let page = Color.adaptive(light: 0xFFFFFF, dark: 0x000000)
    static let pageCard = Color.adaptive(light: 0xF4F4F4, dark: 0x191919)
    #endif
    static let ink = Color.adaptive(light: 0x151515, dark: 0xF4F4F4)
    static let text2 = Color.adaptive(light: 0x5F5F5F, dark: 0xA1A1A1)
    static let text3 = Color.adaptive(light: 0x767676, dark: 0x8C8C8C)
    static let accent = Color(hex: 0xFF6A2B)
    static let accent2 = Color(hex: 0xFFB36B)
    static let accentSoft = Color.adaptive(light: 0xFBE3D5, dark: 0x3A2415)
    /// Orange text and symbols: readable on every ground, unlike `accent`.
    static let accentInk = Color.adaptive(light: 0xB8430F, dark: 0xFF7A3C)
    /// Text on an `accent` fill.
    static let onAccent = Color.black
    static let good = Color.adaptive(light: 0x1C7A44, dark: 0x43C27A)
    static let bad = Color.adaptive(light: 0xD93A40, dark: 0xF0585D)
    /// Solid ink fill (voice, stop, selected chip) and its foreground.
    static let inkFill = Color.adaptive(light: 0x151515, dark: 0xF4F4F4)
    static let onInk = Color.adaptive(light: 0xFFFFFF, dark: 0x000000)
    /// The user's messages, written in `ink`.
    static let userBubble = Color.adaptive(light: 0xE8E8E8, dark: 0x2A2A2A)
}

extension EnvironmentValues {
    /// The screen's ground is `Color.page`: its cards are grey on white in light mode, instead of white on grey.
    @Entry var onPage = false
}

/// Fill of a card, on either ground.
struct CardFill: ShapeStyle {
    func resolve(in environment: EnvironmentValues) -> Color {
        environment.onPage ? .pageCard : .card
    }
}

extension View {
    /// The ground of a screen that is read rather than browsed.
    func pageGround() -> some View {
        environment(\.onPage, true).background(Color.page)
    }
}

struct CardBackground: ViewModifier {
    var padding: CGFloat = CardMetrics.padding
    var radius: CGFloat = Radius.lg

    func body(content: Content) -> some View {
        content
            .padding(padding)
            .background(CardFill(), in: RoundedRectangle(cornerRadius: radius, style: .continuous))
    }
}

extension View {
    func card(padding: CGFloat = CardMetrics.padding, radius: CGFloat = Radius.lg) -> some View {
        modifier(CardBackground(padding: padding, radius: radius))
    }

    /// Floating glass surface used by the composer and the home dock. Interactive glass takes the touches over its
    /// whole area, including those meant for a menu drawn on top of it.
    func glassSurface(radius: CGFloat, interactive: Bool = true) -> some View {
        self
            .glassEffect(.regular.tint(Color.card.opacity(0.55)).interactive(interactive), in: .rect(cornerRadius: radius))
            .shadow(color: .black.opacity(0.08), radius: 20, y: 10)
    }
}

enum AppearanceMode: String, CaseIterable, Identifiable {
    case system, light, dark

    var id: String { rawValue }

    var label: String {
        switch self {
        case .system: String(localized: "System")
        case .light: String(localized: "Light")
        case .dark: String(localized: "Dark")
        }
    }

    var colorScheme: ColorScheme? {
        switch self {
        case .system: nil
        case .light: .light
        case .dark: .dark
        }
    }
}
