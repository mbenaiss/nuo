import SwiftUI

/// Decoded bot logos, by id: a logo never changes (a new image gets a new id), and a list draws the same one many times.
@MainActor
final class BotLogoCache {
    static let shared = BotLogoCache()
    private let images = NSCache<NSString, PlatformImage>()

    func image(_ id: String) -> PlatformImage? { images.object(forKey: id as NSString) }

    func store(_ image: PlatformImage, for id: String) { images.setObject(image, forKey: id as NSString) }
}

/// A bot's image logo, rounded like its avatar tile, or `fallback` (its emoji) while it loads and when it cannot be read.
struct BotLogoImage<Fallback: View>: View {
    let logo: String?
    var size: CGFloat
    @ViewBuilder var fallback: Fallback
    @Environment(\.mediaLoader) private var loader
    @State private var loaded: (id: String, image: PlatformImage)?

    var body: some View {
        Group {
            if let id = logo, !id.isEmpty, let image = (loaded?.id == id ? loaded?.image : nil) ?? BotLogoCache.shared.image(id) {
                Image(platformImage: image)
                    .resizable()
                    .scaledToFill()
                    .frame(width: size, height: size)
                    .clipShape(RoundedRectangle(cornerRadius: size * 0.32, style: .continuous))
            } else {
                fallback
            }
        }
        .task(id: logo) { await load() }
    }

    private func load() async {
        guard let id = logo, !id.isEmpty else { return }
        // Kept by the view too: the cache empties itself under memory pressure, and nothing would load the image again.
        if let cached = BotLogoCache.shared.image(id) {
            loaded = (id, cached)
            return
        }
        guard let data = try? await loader.load("/api/media/\(id)"),
              let image = await Task.detached(priority: .userInitiated, operation: { PlatformImage.decoded(data, maxPixel: 512) }).value else { return }
        BotLogoCache.shared.store(image, for: id)
        loaded = (id, image)
    }
}

/// The bot's emoji, or its image when it has one, without the avatar's tile: for the small marks next to a bot's name.
struct BotGlyph: View {
    let config: BotConfig?
    var fallback = "✨"
    /// Font size of the emoji; the image takes `imageSize`, a little bigger since it has no glyph padding.
    var emojiSize: CGFloat = 18
    var imageSize: CGFloat = 22

    var body: some View {
        BotLogoImage(logo: config?.logo, size: imageSize) {
            Text(config?.emoji ?? fallback).font(.system(size: emojiSize))
        }
    }
}
