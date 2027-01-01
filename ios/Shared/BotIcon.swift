import ImageIO
import SwiftUI

/// A drawing the user picked for a bot, out of the sets that come with the apps. `BotConfig.icon` keeps its id
/// (`plush-coach`); an id this version doesn't know reads as nil, and the bot shows its silhouette.
struct BotIcon: Hashable, Sendable, Identifiable {
    enum Series: String, CaseIterable, Identifiable, Sendable {
        case lamp, plush, clay, ink, wood, canvas, gouache, refined, outline, duo, hats, paper
        var id: Self { self }

        /// Pictures keep their own colours; the others are drawn in the bot's.
        var isPicture: Bool {
            switch self {
            case .lamp, .plush, .clay, .ink, .wood, .canvas, .gouache: true
            case .refined, .outline, .duo, .hats, .paper: false
            }
        }

        /// The other pictures change pose when they sleep: borrowing that one to blink would make them jump.
        var hasBlink: Bool { self == .lamp }

        var icons: [BotIcon] { Role.allCases.map { BotIcon(series: self, role: $0) } }
    }

    enum Role: String, CaseIterable, Sendable {
        case assistant, travel, coach, home, notes, cooking, stylist
    }

    let series: Series
    let role: Role

    var id: String { "\(series.rawValue)-\(role.rawValue)" }

    init(series: Series, role: Role) {
        self.series = series
        self.role = role
    }

    init?(id: String?) {
        guard let parts = id?.split(separator: "-"), parts.count == 2,
              let series = Series(rawValue: String(parts[0])), let role = Role(rawValue: String(parts[1])) else { return nil }
        self.init(series: series, role: role)
    }
}

extension BotCharacter.Eyes {
    /// The name of the state in the files of `BotIcons`.
    var fileName: String {
        switch self {
        case .asleep: "asleep"
        case .awake: "awake"
        case .working: "working"
        case .asking: "asking"
        case .done: "done"
        }
    }
}

// MARK: - Drawn sets

/// `BotIcons.json`: for each character, what never moves and the face of each state, on a 48-point square.
struct BotIconDrawing: Decodable, Sendable {
    struct Piece: Decodable, Sendable {
        /// Absolute `M`, `L`, `C`, `Q` and `Z`, separated by spaces.
        let d: String
        let fill: String?
        let stroke: String?
        let width: CGFloat?
        let roundCap: Bool?
        let roundJoin: Bool?
    }

    let body: [Piece]
    let faces: [String: [Piece]]

    static let all: [String: BotIconDrawing] = {
        guard let url = BotIconFiles.file("BotIcons.json"), let data = try? Data(contentsOf: url) else { return [:] }
        return (try? JSONDecoder().decode([String: BotIconDrawing].self, from: data)) ?? [:]
    }()

    func faceBounds(_ eyes: BotCharacter.Eyes) -> CGRect? {
        faces[eyes.fileName]?.map { Self.path($0.d).boundingRect }.reduce(nil) { $0?.union($1) ?? $1 }
    }

    func draw(_ eyes: BotCharacter.Eyes, part: BotCharacterView.Part = .whole, tint: UInt32, in context: inout GraphicsContext) {
        for piece in (part == .face ? [] : body) + (part == .body ? [] : faces[eyes.fileName] ?? []) {
            let path = Self.path(piece.d)
            if let fill = piece.fill { context.fill(path, with: .color(Self.color(fill, tint: tint))) }
            if let stroke = piece.stroke {
                let style = StrokeStyle(lineWidth: piece.width ?? 1, lineCap: piece.roundCap == true ? .round : .butt, lineJoin: piece.roundJoin == true ? .round : .miter)
                context.stroke(path, with: .color(Self.color(stroke, tint: tint)), style: style)
            }
        }
    }

    static func path(_ d: String) -> Path {
        var path = Path()
        var tokens = d.split(separator: " ")[...]
        func point() -> CGPoint {
            guard tokens.count >= 2, let x = Double(tokens.removeFirst()), let y = Double(tokens.removeFirst()) else { return .zero }
            return CGPoint(x: x, y: y)
        }
        while let command = tokens.popFirst() {
            switch command {
            case "M": path.move(to: point())
            case "L": path.addLine(to: point())
            case "Q":
                let control = point()
                path.addQuadCurve(to: point(), control: control)
            case "C":
                let first = point(), second = point()
                path.addCurve(to: point(), control1: first, control2: second)
            case "Z": path.closeSubpath()
            default: return path
            }
        }
        return path
    }

    /// `tint` is the bot's colour, `soft` and `light` paler ones for the two halves of a pair; anything else is `#RRGGBB`.
    private static func color(_ role: String, tint: UInt32) -> Color {
        switch role {
        case "tint": rgb(tint, white: 0)
        case "soft": rgb(tint, white: 0.1)
        case "light": rgb(tint, white: 0.28)
        default: rgb(UInt32(role.dropFirst(), radix: 16) ?? 0, white: 0)
        }
    }

    private static func rgb(_ hex: UInt32, white: Double) -> Color {
        func channel(_ shift: UInt32) -> Double {
            let value = Double(hex >> shift & 0xFF) / 255
            return value + (1 - value) * white
        }
        return Color(.sRGB, red: channel(16), green: channel(8), blue: channel(0))
    }
}

// MARK: - Pictures

enum BotIconFiles {
    private final class Token {}
    /// Not `Bundle.main`: the unit tests run in another process.
    private static let bundle = Bundle(for: Token.self)

    static func file(_ name: String) -> URL? {
        bundle.url(forResource: name, withExtension: nil, subdirectory: "BotIcons")
    }

    static func url(_ icon: BotIcon, eyes: BotCharacter.Eyes, part: BotCharacterView.Part = .whole) -> URL? {
        file("\(icon.id)-\(part == .blink ? "blink" : eyes.fileName).heic")
    }
}

/// Decoded pictures: a list draws the same one many times.
@MainActor
private enum BotIconCache {
    private static let images: NSCache<NSString, CGImage> = {
        let cache = NSCache<NSString, CGImage>()
        cache.countLimit = 96
        return cache
    }()

    static func image(_ icon: BotIcon, eyes: BotCharacter.Eyes, part: BotCharacterView.Part) -> CGImage? {
        // The name first: finding the file searches the bundle, for every bot on every render.
        let name = "\(icon.id)-\(part == .blink ? "blink" : eyes.fileName)" as NSString
        if let kept = images.object(forKey: name) { return kept }
        guard let url = BotIconFiles.url(icon, eyes: eyes, part: part), let source = CGImageSourceCreateWithURL(url as CFURL, nil),
              let image = CGImageSourceCreateImageAtIndex(source, 0, [kCGImageSourceShouldCacheImmediately: true] as CFDictionary) else { return nil }
        images.setObject(image, forKey: name)
        return image
    }
}

struct BotIconView: View {
    let icon: BotIcon
    let color: UInt32
    var eyes = BotCharacter.Eyes.awake
    var part = BotCharacterView.Part.whole

    var body: some View {
        if icon.series.isPicture {
            if let image = BotIconCache.image(icon, eyes: eyes, part: part) {
                Image(decorative: image, scale: 1).resizable().interpolation(.high).scaledToFit()
            }
        } else {
            Canvas { context, canvas in
                context.scaleBy(x: canvas.width / 48, y: canvas.height / 48)
                BotIconDrawing.all[icon.id]?.draw(eyes, part: part, tint: color, in: &context)
            }
        }
    }
}
