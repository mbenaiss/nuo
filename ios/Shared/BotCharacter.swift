import SwiftUI

/// What a bot looks like, drawn in place of its emoji: a flat silhouette of its job in one colour, or the icon the user
/// picked in one of the sets.
struct BotCharacter: Hashable, Sendable {
    enum Shape: String, CaseIterable, Identifiable, Sendable {
        case fox, cloud, kettlebell, house, page, pot, shirt, nut, leaf, heart, bubble, pebble, flower
        var id: Self { self }
    }

    /// The eyes say what the bot is doing.
    enum Eyes: Hashable, Sendable {
        case asleep, awake, working, asking, done
    }

    let shape: Shape
    let color: UInt32
    var icon: BotIcon?

    init(shape: Shape, color: UInt32? = nil) {
        self.shape = shape
        self.color = color ?? shape.color
    }

    /// The emoji says the job; a bot whose emoji says nothing (« ✨ ») is guessed from its name.
    init(emoji: String?, color: String?, name: String? = nil, icon: String? = nil) {
        let shape = emoji.flatMap(Self.shape(emoji:)) ?? name.flatMap(Self.shape(name:)) ?? Self.spare(for: name ?? emoji ?? "")
        self.init(shape: shape, color: color.flatMap(Self.vivid))
        self.icon = BotIcon(id: icon)
    }

    // MARK: Choosing

    private static func shape(emoji: String) -> Shape? {
        guard let symbol = emoji.first(where: { !$0.isWhitespace }) else { return nil }
        // Without the variation selector, which some keyboards add and others don't.
        let plain = String(String.UnicodeScalarView(symbol.unicodeScalars.filter { $0.value != 0xFE0F }))
        return byEmoji[plain]
    }

    private static let byEmoji: [String: Shape] = {
        let table: [(Shape, String)] = [
            (.fox, "🦊 🐱 🐈 🐶 🐕 🐺 🐻 🐼 🐯 🦁 🐨 🐰 🐭 🦉 🐙 🐵 🐸 🦄 🐹"),
            (.cloud, "✈ 🛫 🛬 🌍 🌎 🌏 🧳 🚆 🚄 🚗 🚲 🏖 🏝 🗺 ☁ ⛅ 🌤 🌦 🌙 🚀 ⛵ 🏔"),
            (.kettlebell, "🏃 💪 🏋 🧘 🚴 🏊 ⚽ 🎾 🏀 🥊 🏆 🎽 👟 ⚡"),
            (.house, "🏠 🏡 🏘 🔑 🛋 💡 🚪 🛏 🧹 🔒 🏢"),
            (.page, "📝 📚 📖 📄 📃 📊 📈 📉 📋 💼 🧾 📬 ✉ 📧 🗂 📁 📅 🗓 🎓 📓 📰 🏦 💰 💶"),
            (.pot, "🍲 🍳 🍝 🥘 🍽 🍜 🥗 🍕 🍔 🧑‍🍳 👨‍🍳 👩‍🍳 🍰 🍎 🍋 🍓 🥖 🍞 🥑 🛒 ☕ 🍷"),
            (.shirt, "👕 👗 👔 🧥 👖 👚 👠 🕶 🛍 👜 💄 🧢"),
            (.nut, "🛠 🔧 ⚙ 🔩 💻 🖥 🧑‍💻 👨‍💻 👩‍💻 🐛 🔨 🧰 🧪 🖨"),
            (.leaf, "🌱 🌿 🍃 🪴 🌳 🌲 🌵 🍀 🌾 ♻"),
            (.heart, "❤ 🩺 💊 🏥 🧡 💙 💚 🩹 🫀 👶 👪"),
            (.bubble, "💬 🗨 💭"),
            (.pebble, "🪨 🥔"),
            (.flower, "🌸 🌺 🌻 🌼 🌷 💐 🎨 🎵 🎶 🎬 🎮 🎁 🎉"),
        ]
        var result: [String: Shape] = [:]
        for (shape, emojis) in table { for emoji in emojis.split(separator: " ") { result[String(emoji)] = shape } }
        return result
    }()

    private static func shape(name: String) -> Shape? {
        let words = name.lowercased().folding(options: .diacriticInsensitive, locale: nil)
        let table: [(Shape, [String])] = [
            (.cloud, ["voyage", "travel", "trip", "vacances", "holiday", "meteo", "weather"]),
            (.kettlebell, ["coach", "sport", "muscu", "fitness", "gym", "running"]),
            (.house, ["maison", "home", "house", "domotique"]),
            (.pot, ["cuisine", "recette", "cook", "recipe", "chef", "courses", "grocer"]),
            (.shirt, ["styl", "mode", "fashion", "vetement", "dressing", "wardrobe"]),
            (.page, ["compte", "note", "doc", "courrier", "papier", "paper", "agenda", "finance", "admin"]),
            (.nut, ["dev", "code", "tech", "atelier", "workshop", "bricol"]),
            (.leaf, ["jardin", "garden", "plant"]),
            (.heart, ["sante", "health", "medec", "famille", "family"]),
        ]
        return table.first { $0.1.contains(where: words.contains) }?.0
    }

    /// The same bot always gets the same one, on every device and at every launch (unlike `hashValue`).
    private static func spare(for name: String) -> Shape {
        let shapes: [Shape] = [.bubble, .pebble, .flower]
        return shapes[name.unicodeScalars.reduce(0) { ($0 &* 31 &+ Int($1.value)) & 0xFFFF } % shapes.count]
    }

    // MARK: Colour

    /// The pastels a bot can have (the background its emoji used to stand on), and the colour its silhouette takes.
    static let palette: [(pastel: String, vivid: UInt32)] = [
        ("#FFE8D9", 0xEC6A1E), ("#E0EEFF", 0x2B78EE), ("#E3F6E8", 0x2C9A58), ("#FFF4CC", 0xC98207),
        ("#FFE0E6", 0xD6386B), ("#E0F7F7", 0x0F8B8D), ("#F1E8FF", 0xA84C9E), ("#ECEAE4", 0x757575),
    ]

    private static let seeded: [String: UInt32] = ["#E4EEFB": 0x0F8B8D, "#FFF4D6": 0xC98207, "#FFF1E0": 0xE2413C]

    /// nil for a colour that says nothing (no bot, a grey): the silhouette then keeps its own.
    static func vivid(_ hex: String) -> UInt32? {
        let key = hex.trimmingCharacters(in: .whitespaces).uppercased()
        if let known = palette.first(where: { $0.pastel == key })?.vivid ?? seeded[key] { return known }
        guard key.count == 7, key.hasPrefix("#"), let value = UInt32(key.dropFirst(), radix: 16) else { return nil }
        let r = Double(value >> 16 & 0xFF) / 255, g = Double(value >> 8 & 0xFF) / 255, b = Double(value & 0xFF) / 255
        let high = max(r, g, b), low = min(r, g, b)
        guard high > 0, (high - low) / high > 0.06 else { return nil }
        // The same hue, deep enough for white eyes.
        func deep(_ channel: Double) -> UInt32 { UInt32(((channel - low) / (high - low) * 0.62 + 0.16) * 255) }
        return deep(r) << 16 | deep(g) << 8 | deep(b)
    }
}

extension BotCharacter.Shape {
    /// Its colour when the bot has none.
    var color: UInt32 {
        switch self {
        case .fox: 0xEC6A1E
        case .cloud: 0x2B78EE
        case .kettlebell: 0x2C9A58
        case .house: 0x0F8B8D
        case .page: 0xC98207
        case .pot: 0xE2413C
        case .shirt: 0xD6386B
        case .nut: 0x3F6FA8
        case .leaf: 0x4C8F2B
        case .heart: 0xD8415A
        case .bubble: 0x1F86B4
        case .pebble: 0xB5652B
        case .flower: 0xA84C9E
        }
    }

    /// The emoji that stands for it where only text goes: a menu, a notification.
    var emoji: String {
        switch self {
        case .fox: "🦊"
        case .cloud: "✈️"
        case .kettlebell: "🏃"
        case .house: "🏠"
        case .page: "📝"
        case .pot: "🍲"
        case .shirt: "👕"
        case .nut: "🛠️"
        case .leaf: "🌱"
        case .heart: "❤️"
        case .bubble: "💬"
        case .pebble: "🪨"
        case .flower: "🌸"
        }
    }

    /// Between the eyes, on the 48-point square the silhouettes are drawn on.
    var face: CGPoint {
        switch self {
        case .fox: CGPoint(x: 24, y: 27)
        case .cloud: CGPoint(x: 25, y: 27)
        case .kettlebell: CGPoint(x: 24, y: 30)
        case .house: CGPoint(x: 24, y: 27)
        case .page: CGPoint(x: 22.5, y: 28)
        case .pot: CGPoint(x: 24, y: 31)
        case .shirt: CGPoint(x: 24, y: 26)
        case .nut: CGPoint(x: 24, y: 24)
        case .leaf: CGPoint(x: 22, y: 28)
        case .heart: CGPoint(x: 24, y: 22)
        case .bubble: CGPoint(x: 24, y: 23)
        case .pebble: CGPoint(x: 24, y: 26)
        case .flower: CGPoint(x: 24, y: 24)
        }
    }

    fileprivate var silhouette: [Path] {
        switch self {
        case .fox: [
            Path { p in
                p.move(to: CGPoint(x: 9, y: 8))
                p.addCurve(to: CGPoint(x: 15, y: 7), control1: CGPoint(x: 10, y: 5), control2: CGPoint(x: 13, y: 5))
                p.addLine(to: CGPoint(x: 20, y: 12))
                p.addCurve(to: CGPoint(x: 28, y: 12), control1: CGPoint(x: 22.5, y: 11.3), control2: CGPoint(x: 25.5, y: 11.3))
                p.addLine(to: CGPoint(x: 33, y: 7))
                p.addCurve(to: CGPoint(x: 39, y: 8), control1: CGPoint(x: 35, y: 5), control2: CGPoint(x: 38, y: 5))
                p.addCurve(to: CGPoint(x: 42, y: 24), control1: CGPoint(x: 40.5, y: 13), control2: CGPoint(x: 41, y: 18))
                p.addCurve(to: CGPoint(x: 24, y: 43), control1: CGPoint(x: 43.5, y: 35), control2: CGPoint(x: 35, y: 43))
                p.addCurve(to: CGPoint(x: 6, y: 24), control1: CGPoint(x: 13, y: 43), control2: CGPoint(x: 4.5, y: 35))
                p.addCurve(to: CGPoint(x: 9, y: 8), control1: CGPoint(x: 7, y: 18), control2: CGPoint(x: 7.5, y: 13))
                p.closeSubpath()
            },
        ]
        case .cloud: [
            Path { p in
                p.move(to: CGPoint(x: 14, y: 40))
                p.addCurve(to: CGPoint(x: 3, y: 30), control1: CGPoint(x: 7, y: 40), control2: CGPoint(x: 3, y: 35.5))
                p.addCurve(to: CGPoint(x: 12, y: 20.3), control1: CGPoint(x: 3, y: 24.5), control2: CGPoint(x: 7, y: 20.8))
                p.addCurve(to: CGPoint(x: 26, y: 8.5), control1: CGPoint(x: 13.5, y: 13), control2: CGPoint(x: 19, y: 8.5))
                p.addCurve(to: CGPoint(x: 39.8, y: 21), control1: CGPoint(x: 33.5, y: 8.5), control2: CGPoint(x: 39, y: 13.8))
                p.addCurve(to: CGPoint(x: 46, y: 30.3), control1: CGPoint(x: 43.5, y: 22.3), control2: CGPoint(x: 46, y: 26))
                p.addCurve(to: CGPoint(x: 36, y: 40), control1: CGPoint(x: 46, y: 36), control2: CGPoint(x: 41.5, y: 40))
                p.closeSubpath()
            },
        ]
        case .kettlebell: [
            Path { p in
                p.move(to: CGPoint(x: 15.5, y: 21))
                p.addCurve(to: CGPoint(x: 24, y: 7), control1: CGPoint(x: 12.5, y: 10), control2: CGPoint(x: 16, y: 7))
                p.addCurve(to: CGPoint(x: 32.5, y: 21), control1: CGPoint(x: 32, y: 7), control2: CGPoint(x: 35.5, y: 10))
            }.strokedPath(StrokeStyle(lineWidth: 5.5)),
            Path(ellipseIn: CGRect(x: 9, y: 14.5, width: 30, height: 30)),
        ]
        case .house: [
            Path { p in
                p.move(to: CGPoint(x: 20.5, y: 7.2))
                p.addCurve(to: CGPoint(x: 27.5, y: 7.2), control1: CGPoint(x: 22.6, y: 5.5), control2: CGPoint(x: 25.4, y: 5.5))
                p.addLine(to: CGPoint(x: 41, y: 18.5))
                p.addCurve(to: CGPoint(x: 43.5, y: 24), control1: CGPoint(x: 42.6, y: 19.9), control2: CGPoint(x: 43.5, y: 21.9))
                p.addLine(to: CGPoint(x: 43.5, y: 35))
                p.addCurve(to: CGPoint(x: 35.5, y: 43), control1: CGPoint(x: 43.5, y: 39.5), control2: CGPoint(x: 40, y: 43))
                p.addLine(to: CGPoint(x: 12.5, y: 43))
                p.addCurve(to: CGPoint(x: 4.5, y: 35), control1: CGPoint(x: 8, y: 43), control2: CGPoint(x: 4.5, y: 39.5))
                p.addLine(to: CGPoint(x: 4.5, y: 24))
                p.addCurve(to: CGPoint(x: 7, y: 18.5), control1: CGPoint(x: 4.5, y: 21.9), control2: CGPoint(x: 5.4, y: 19.9))
                p.closeSubpath()
            },
        ]
        case .page: [
            Path { p in
                p.move(to: CGPoint(x: 15, y: 5))
                p.addLine(to: CGPoint(x: 29, y: 5))
                p.addLine(to: CGPoint(x: 42, y: 18))
                p.addLine(to: CGPoint(x: 42, y: 35))
                p.addCurve(to: CGPoint(x: 34, y: 43), control1: CGPoint(x: 42, y: 39.5), control2: CGPoint(x: 38.5, y: 43))
                p.addLine(to: CGPoint(x: 14, y: 43))
                p.addCurve(to: CGPoint(x: 6, y: 35), control1: CGPoint(x: 9.5, y: 43), control2: CGPoint(x: 6, y: 39.5))
                p.addLine(to: CGPoint(x: 6, y: 14))
                p.addCurve(to: CGPoint(x: 15, y: 5), control1: CGPoint(x: 6, y: 9), control2: CGPoint(x: 10, y: 5))
                p.closeSubpath()
            },
        ]
        case .pot: [
            Path(ellipseIn: CGRect(x: 20.9, y: 3.5, width: 6.2, height: 6.2)),
            Path { p in
                p.move(to: CGPoint(x: 8.5, y: 17))
                p.addCurve(to: CGPoint(x: 24, y: 8.5), control1: CGPoint(x: 9.5, y: 11), control2: CGPoint(x: 15.5, y: 8.5))
                p.addCurve(to: CGPoint(x: 39.5, y: 17), control1: CGPoint(x: 32.5, y: 8.5), control2: CGPoint(x: 38.5, y: 11))
                p.closeSubpath()
            },
            Path { p in
                p.move(to: CGPoint(x: 6, y: 20))
                p.addLine(to: CGPoint(x: 42, y: 20))
                p.addLine(to: CGPoint(x: 42, y: 29))
                p.addCurve(to: CGPoint(x: 28.5, y: 43), control1: CGPoint(x: 42, y: 37), control2: CGPoint(x: 36.5, y: 43))
                p.addLine(to: CGPoint(x: 19.5, y: 43))
                p.addCurve(to: CGPoint(x: 6, y: 29), control1: CGPoint(x: 11.5, y: 43), control2: CGPoint(x: 6, y: 37))
                p.closeSubpath()
            },
        ]
        case .shirt: [
            Path { p in
                p.move(to: CGPoint(x: 17, y: 6.5))
                p.addCurve(to: CGPoint(x: 31, y: 6.5), control1: CGPoint(x: 19, y: 10), control2: CGPoint(x: 29, y: 10))
                p.addLine(to: CGPoint(x: 41, y: 11.5))
                p.addCurve(to: CGPoint(x: 43.3, y: 17), control1: CGPoint(x: 43, y: 12.6), control2: CGPoint(x: 44, y: 15))
                p.addLine(to: CGPoint(x: 41, y: 23.4))
                p.addCurve(to: CGPoint(x: 37.6, y: 25), control1: CGPoint(x: 40.5, y: 24.8), control2: CGPoint(x: 39, y: 25.4))
                p.addLine(to: CGPoint(x: 36, y: 24.5))
                p.addLine(to: CGPoint(x: 36, y: 38))
                p.addCurve(to: CGPoint(x: 31, y: 43), control1: CGPoint(x: 36, y: 41), control2: CGPoint(x: 34, y: 43))
                p.addLine(to: CGPoint(x: 17, y: 43))
                p.addCurve(to: CGPoint(x: 12, y: 38), control1: CGPoint(x: 14, y: 43), control2: CGPoint(x: 12, y: 41))
                p.addLine(to: CGPoint(x: 12, y: 24.5))
                p.addLine(to: CGPoint(x: 10.4, y: 25))
                p.addCurve(to: CGPoint(x: 7, y: 23.4), control1: CGPoint(x: 9, y: 25.4), control2: CGPoint(x: 7.5, y: 24.8))
                p.addLine(to: CGPoint(x: 4.7, y: 17))
                p.addCurve(to: CGPoint(x: 7, y: 11.5), control1: CGPoint(x: 4, y: 15), control2: CGPoint(x: 5, y: 12.6))
                p.closeSubpath()
            },
        ]
        case .nut: [
            Path { p in
                p.move(to: CGPoint(x: 20.5, y: 5.4))
                p.addCurve(to: CGPoint(x: 27.5, y: 5.4), control1: CGPoint(x: 22.7, y: 4.1), control2: CGPoint(x: 25.3, y: 4.1))
                p.addLine(to: CGPoint(x: 38.5, y: 11.8))
                p.addCurve(to: CGPoint(x: 42, y: 17.9), control1: CGPoint(x: 40.7, y: 13.1), control2: CGPoint(x: 42, y: 15.4))
                p.addLine(to: CGPoint(x: 42, y: 30.1))
                p.addCurve(to: CGPoint(x: 38.5, y: 36.2), control1: CGPoint(x: 42, y: 32.6), control2: CGPoint(x: 40.7, y: 34.9))
                p.addLine(to: CGPoint(x: 27.5, y: 42.6))
                p.addCurve(to: CGPoint(x: 20.5, y: 42.6), control1: CGPoint(x: 25.3, y: 43.9), control2: CGPoint(x: 22.7, y: 43.9))
                p.addLine(to: CGPoint(x: 9.5, y: 36.2))
                p.addCurve(to: CGPoint(x: 6, y: 30.1), control1: CGPoint(x: 7.3, y: 34.9), control2: CGPoint(x: 6, y: 32.6))
                p.addLine(to: CGPoint(x: 6, y: 17.9))
                p.addCurve(to: CGPoint(x: 9.5, y: 11.8), control1: CGPoint(x: 6, y: 15.4), control2: CGPoint(x: 7.3, y: 13.1))
                p.closeSubpath()
            },
        ]
        case .leaf: [
            Path { p in
                p.move(to: CGPoint(x: 39.5, y: 6.5))
                p.addCurve(to: CGPoint(x: 21, y: 42.5), control1: CGPoint(x: 42.5, y: 22), control2: CGPoint(x: 38.5, y: 42.5))
                p.addCurve(to: CGPoint(x: 5, y: 27.5), control1: CGPoint(x: 11.5, y: 42.5), control2: CGPoint(x: 5, y: 36.5))
                p.addCurve(to: CGPoint(x: 36.5, y: 5.6), control1: CGPoint(x: 5, y: 11), control2: CGPoint(x: 25, y: 13))
                p.addCurve(to: CGPoint(x: 39.5, y: 6.5), control1: CGPoint(x: 37.8, y: 4.8), control2: CGPoint(x: 39.2, y: 5.1))
                p.closeSubpath()
            },
        ]
        case .heart: [
            Path { p in
                p.move(to: CGPoint(x: 24, y: 42))
                p.addCurve(to: CGPoint(x: 20.8, y: 40.7), control1: CGPoint(x: 22.8, y: 42), control2: CGPoint(x: 21.7, y: 41.5))
                p.addCurve(to: CGPoint(x: 4, y: 17.8), control1: CGPoint(x: 11, y: 32.5), control2: CGPoint(x: 4, y: 26.5))
                p.addCurve(to: CGPoint(x: 15, y: 6.5), control1: CGPoint(x: 4, y: 11.3), control2: CGPoint(x: 9, y: 6.5))
                p.addCurve(to: CGPoint(x: 24, y: 11), control1: CGPoint(x: 18.6, y: 6.5), control2: CGPoint(x: 21.9, y: 8.2))
                p.addCurve(to: CGPoint(x: 33, y: 6.5), control1: CGPoint(x: 26.1, y: 8.2), control2: CGPoint(x: 29.4, y: 6.5))
                p.addCurve(to: CGPoint(x: 44, y: 17.8), control1: CGPoint(x: 39, y: 6.5), control2: CGPoint(x: 44, y: 11.3))
                p.addCurve(to: CGPoint(x: 27.2, y: 40.7), control1: CGPoint(x: 44, y: 26.5), control2: CGPoint(x: 37, y: 32.5))
                p.addCurve(to: CGPoint(x: 24, y: 42), control1: CGPoint(x: 26.3, y: 41.5), control2: CGPoint(x: 25.2, y: 42))
                p.closeSubpath()
            },
        ]
        case .bubble: [
            Path { p in
                p.move(to: CGPoint(x: 24, y: 6))
                p.addCurve(to: CGPoint(x: 44, y: 23), control1: CGPoint(x: 35, y: 6), control2: CGPoint(x: 44, y: 13.4))
                p.addCurve(to: CGPoint(x: 24, y: 40), control1: CGPoint(x: 44, y: 32.6), control2: CGPoint(x: 35, y: 40))
                p.addCurve(to: CGPoint(x: 17.2, y: 39), control1: CGPoint(x: 21.6, y: 40), control2: CGPoint(x: 19.3, y: 39.65))
                p.addLine(to: CGPoint(x: 10.4, y: 42.4))
                p.addCurve(to: CGPoint(x: 8, y: 40.3), control1: CGPoint(x: 9, y: 43.1), control2: CGPoint(x: 7.5, y: 41.8))
                p.addLine(to: CGPoint(x: 9.6, y: 35))
                p.addCurve(to: CGPoint(x: 4, y: 23), control1: CGPoint(x: 6.2, y: 32), control2: CGPoint(x: 4, y: 27.8))
                p.addCurve(to: CGPoint(x: 24, y: 6), control1: CGPoint(x: 4, y: 13.4), control2: CGPoint(x: 13, y: 6))
                p.closeSubpath()
            },
        ]
        case .pebble: [
            Path { p in
                p.move(to: CGPoint(x: 25, y: 7))
                p.addCurve(to: CGPoint(x: 43.5, y: 27), control1: CGPoint(x: 37, y: 7), control2: CGPoint(x: 44.5, y: 16))
                p.addCurve(to: CGPoint(x: 23, y: 42), control1: CGPoint(x: 42.6, y: 37), control2: CGPoint(x: 35, y: 42))
                p.addCurve(to: CGPoint(x: 4, y: 26), control1: CGPoint(x: 11, y: 42), control2: CGPoint(x: 3.6, y: 36))
                p.addCurve(to: CGPoint(x: 25, y: 7), control1: CGPoint(x: 4.4, y: 15), control2: CGPoint(x: 13, y: 7))
                p.closeSubpath()
            },
        ]
        case .flower: [
            Path { p in
                p.move(to: CGPoint(x: 24, y: 5))
                p.addCurve(to: CGPoint(x: 33, y: 13), control1: CGPoint(x: 29, y: 5), control2: CGPoint(x: 32, y: 8))
                p.addCurve(to: CGPoint(x: 35, y: 15), control1: CGPoint(x: 33.2, y: 14), control2: CGPoint(x: 34, y: 14.8))
                p.addCurve(to: CGPoint(x: 43, y: 24), control1: CGPoint(x: 40, y: 16), control2: CGPoint(x: 43, y: 19))
                p.addCurve(to: CGPoint(x: 35, y: 33), control1: CGPoint(x: 43, y: 29), control2: CGPoint(x: 40, y: 32))
                p.addCurve(to: CGPoint(x: 33, y: 35), control1: CGPoint(x: 34, y: 33.2), control2: CGPoint(x: 33.2, y: 34))
                p.addCurve(to: CGPoint(x: 24, y: 43), control1: CGPoint(x: 32, y: 40), control2: CGPoint(x: 29, y: 43))
                p.addCurve(to: CGPoint(x: 15, y: 35), control1: CGPoint(x: 19, y: 43), control2: CGPoint(x: 16, y: 40))
                p.addCurve(to: CGPoint(x: 13, y: 33), control1: CGPoint(x: 14.8, y: 34), control2: CGPoint(x: 14, y: 33.2))
                p.addCurve(to: CGPoint(x: 5, y: 24), control1: CGPoint(x: 8, y: 32), control2: CGPoint(x: 5, y: 29))
                p.addCurve(to: CGPoint(x: 13, y: 15), control1: CGPoint(x: 5, y: 19), control2: CGPoint(x: 8, y: 16))
                p.addCurve(to: CGPoint(x: 15, y: 13), control1: CGPoint(x: 14, y: 14.8), control2: CGPoint(x: 14.8, y: 14))
                p.addCurve(to: CGPoint(x: 24, y: 5), control1: CGPoint(x: 16, y: 8), control2: CGPoint(x: 19, y: 5))
                p.closeSubpath()
            },
        ]
        }
    }

    /// The page's folded corner.
    fileprivate static let fold = Path { p in
        p.move(to: CGPoint(x: 29, y: 5))
        p.addLine(to: CGPoint(x: 42, y: 18))
        p.addLine(to: CGPoint(x: 33, y: 18))
        p.addCurve(to: CGPoint(x: 29, y: 14), control1: CGPoint(x: 30.8, y: 18), control2: CGPoint(x: 29, y: 16.2))
        p.closeSubpath()
    }
}

struct BotCharacterView: View {
    let character: BotCharacter
    var eyes = BotCharacter.Eyes.awake
    var size: CGFloat = 40
    /// Tinted widgets and complications keep only the shapes: the eyes are cut out of the silhouette there.
    var cutsEyes = false
    @Environment(\.displayScale) private var displayScale

    var body: some View {
        Group {
            if let image {
                Image(decorative: image, scale: displayScale).resizable().interpolation(.high).scaledToFit()
            }
        }
        .frame(width: size, height: size)
        .accessibilityHidden(true)
    }

    private var image: CGImage? {
        // A tint would flatten an icon into a blot.
        let icon = cutsEyes ? nil : character.icon
        if let icon, icon.series.isPicture { return BotIconCache.image(icon, eyes: eyes) }
        return BotDrawings.image(character, icon: icon, eyes: eyes, cutsEyes: cutsEyes, side: Int((size * displayScale).rounded(.up)))
    }
}

/// The characters drawn once per size, then shown as pictures: in a canvas, each row of a list drew its own again when
/// it came on screen.
@MainActor
enum BotDrawings {
    private struct Key: Hashable {
        let character: BotCharacter
        let eyes: BotCharacter.Eyes
        let cutsEyes: Bool
        let side: Int
    }

    private static var images: [Key: CGImage] = [:]

    static func image(_ character: BotCharacter, icon: BotIcon?, eyes: BotCharacter.Eyes, cutsEyes: Bool, side: Int) -> CGImage? {
        let key = Key(character: character, eyes: eyes, cutsEyes: cutsEyes, side: side)
        if let kept = images[key] { return kept }
        guard side > 0, let space = CGColorSpace(name: CGColorSpace.sRGB), let context = CGContext(
            data: nil, width: side, height: side, bitsPerComponent: 8, bytesPerRow: 0, space: space,
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
        // The drawings are on a 48-point square whose origin is at the top.
        context.translateBy(x: 0, y: CGFloat(side))
        context.scaleBy(x: CGFloat(side) / 48, y: -CGFloat(side) / 48)
        if let icon {
            BotIconDrawing.all[icon.id]?.draw(eyes, tint: character.color, in: context)
        } else {
            drawBody(character, in: context)
            if cutsEyes { context.setBlendMode(.clear) }
            draw(eyes, on: character.shape.face, in: context)
        }
        let image = context.makeImage()
        // A handful of bots at a few sizes: only the page of the icon sets goes far beyond.
        if images.count >= 200 { images = [:] }
        images[key] = image
        return image
    }

    private static func drawBody(_ character: BotCharacter, in context: CGContext) {
        context.setFillColor(.rgb(character.color))
        for path in character.shape.silhouette { context.fill(path) }
        if character.shape == .page {
            context.setFillColor(.rgb(0xFFD98A))
            context.fill(BotCharacter.Shape.fold)
        }
    }

    private static func draw(_ eyes: BotCharacter.Eyes, on face: CGPoint, in context: CGContext) {
        context.translateBy(x: face.x, y: face.y)
        context.setFillColor(.rgb(0xFFFFFF))
        context.setStrokeColor(.rgb(0xFFFFFF))
        func pill(_ x: CGFloat, _ y: CGFloat, _ width: CGFloat, _ height: CGFloat) {
            context.fill(Path(roundedRect: CGRect(x: x - width / 2, y: y, width: width, height: height), cornerRadius: min(width, height) / 2))
        }
        switch eyes {
        case .awake:
            context.rotate(by: -8 * .pi / 180)
            for x in [-5.0, 5] { pill(x, -5, 3.8, 10) }
        case .working:
            context.rotate(by: 14 * .pi / 180)
            for x in [-1.0, 8] { pill(x, -7.5, 3.8, 8.5) }
        case .asleep:
            for x in [-6.0, 6] { pill(x, 0, 7.2, 2.8) }
        case .asking:
            for x in [-6.0, 6] { pill(x, -5.1, 8.2, 8.2) }
        case .done:
            context.setLineWidth(2.9)
            context.setLineCap(.round)
            for x in [-6.0, 6] {
                context.move(to: CGPoint(x: x - 3.6, y: 1.5))
                context.addQuadCurve(to: CGPoint(x: x + 3.6, y: 1.5), control: CGPoint(x: x, y: -5))
                context.strokePath()
            }
        }
    }
}

extension CGColor {
    /// `white`: how far towards white, from 0 to 1.
    static func rgb(_ hex: UInt32, white: CGFloat = 0) -> CGColor {
        func channel(_ shift: UInt32) -> CGFloat {
            let value = CGFloat(hex >> shift & 0xFF) / 255
            return value + (1 - value) * white
        }
        return CGColor(srgbRed: channel(16), green: channel(8), blue: channel(0), alpha: 1)
    }
}

extension CGContext {
    func fill(_ path: Path) {
        addPath(path.cgPath)
        fillPath()
    }
}
