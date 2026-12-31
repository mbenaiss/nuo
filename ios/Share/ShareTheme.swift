import SwiftUI
import UIKit

/// Colors of the main app's design system (Nuo/Design/Theme.swift), which this target does not compile.
enum Palette {
    static let canvas = adaptive(light: 0xF2F2F2, dark: 0x000000)
    static let card = adaptive(light: 0xFFFFFF, dark: 0x191919)
    static let ink = adaptive(light: 0x151515, dark: 0xF4F4F4)
    static let text2 = adaptive(light: 0x5F5F5F, dark: 0xA1A1A1)
    static let text3 = adaptive(light: 0x767676, dark: 0x8C8C8C)
    static let line = adaptive(light: 0xDDDDDD, dark: 0x2C2C2C)
    static let chip = adaptive(light: 0xE8E8E8, dark: 0x2A2A2A)
    static let accent = rgb(0xFF6A2B)
    static let accentSoft = adaptive(light: 0xFBE3D5, dark: 0x3A2415)
    static let accentInk = adaptive(light: 0xB8430F, dark: 0xFF7A3C)
    static let good = adaptive(light: 0x1C7A44, dark: 0x43C27A)
    static let bad = rgb(0xE5484D)
    static let inkFill = adaptive(light: 0x151515, dark: 0xF4F4F4)
    static let onInk = adaptive(light: 0xFFFFFF, dark: 0x000000)
    /// Text on a bot's pastel color, which stays light in dark mode.
    static let onBot = rgb(0x151515)

    static func rgb(_ hex: UInt32) -> Color {
        Color(.sRGB, red: Double((hex >> 16) & 0xFF) / 255, green: Double((hex >> 8) & 0xFF) / 255, blue: Double(hex & 0xFF) / 255)
    }

    static func hex(_ string: String?) -> Color? {
        guard var text = string?.trimmingCharacters(in: .whitespaces) else { return nil }
        if text.hasPrefix("#") { text.removeFirst() }
        guard text.count == 6, let value = UInt32(text, radix: 16) else { return nil }
        return rgb(value)
    }

    private static func adaptive(light: UInt32, dark: UInt32) -> Color {
        Color(uiColor: UIColor { trait in
            let hex = trait.userInterfaceStyle == .dark ? dark : light
            return UIColor(
                red: CGFloat((hex >> 16) & 0xFF) / 255,
                green: CGFloat((hex >> 8) & 0xFF) / 255,
                blue: CGFloat(hex & 0xFF) / 255,
                alpha: 1
            )
        })
    }
}

extension View {
    func shareCard(radius: CGFloat = 18) -> some View {
        background(Palette.card, in: RoundedRectangle(cornerRadius: radius, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: radius, style: .continuous).strokeBorder(Palette.line, lineWidth: 1))
    }
}
