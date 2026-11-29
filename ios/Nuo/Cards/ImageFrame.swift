import CoreGraphics

/// The width-to-height ratio an image card reserves. Filling a frame of another ratio grew the image past the
/// screen and pushed the whole answer, text included, off its edge.
enum ImageFrame {
    static let fallback: CGFloat = 4 / 3

    static func ratio(declared: Double?, loaded: CGSize?) -> CGFloat {
        if let declared, declared.isFinite, declared > 0 { return CGFloat(declared) }
        if let loaded, loaded.width > 0, loaded.height > 0 { return loaded.width / loaded.height }
        return fallback
    }
}
