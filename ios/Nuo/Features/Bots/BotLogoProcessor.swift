import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

/// Turns the picture the user chose into the bot's logo: a centred square scaled down to about 512 px, in PNG when it
/// has transparency and JPEG otherwise. The gateway takes 1 MB at most, 2048 px on a side.
enum BotLogoProcessor {
    static let side = 512
    private static let maxUploadBytes = 900_000
    /// A long panorama is decoded no bigger than this before its centre is cut out.
    private static let maxDecodedPixel = 4096

    struct Prepared: Equatable {
        let data: Data
        let type: UTType
        let pixels: Int
    }

    static func prepare(_ data: Data) -> Prepared? {
        guard let source = CGImageSourceCreateWithData(data as CFData, nil),
              let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
              let width = properties[kCGImagePropertyPixelWidth] as? Int,
              let height = properties[kCGImagePropertyPixelHeight] as? Int,
              width > 0, height > 0 else { return nil }
        // The short side must end up at `side` once the long one is cut: ask for a decode sized for that.
        let ratio = Double(max(width, height)) / Double(min(width, height))
        let wanted = min(maxDecodedPixel, Int((Double(side) * ratio).rounded(.up)))
        let options: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceShouldCacheImmediately: true,
            kCGImageSourceThumbnailMaxPixelSize: min(wanted, max(width, height)),
        ]
        guard let decoded = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary),
              let square = centredSquare(of: decoded) else { return nil }
        let transparent = hasAlpha(square)
        for target in [side, 384, 256] {
            guard let scaled = scaled(square, to: min(target, square.width), opaque: !transparent),
                  let encoded = encode(scaled, transparent: transparent) else { return nil }
            if encoded.count <= maxUploadBytes || target == 256 {
                return Prepared(data: encoded, type: transparent ? .png : .jpeg, pixels: scaled.width)
            }
        }
        return nil
    }

    static func centredSquare(of image: CGImage) -> CGImage? {
        let edge = min(image.width, image.height)
        let rect = CGRect(x: (image.width - edge) / 2, y: (image.height - edge) / 2, width: edge, height: edge)
        return image.cropping(to: rect)
    }

    private static func hasAlpha(_ image: CGImage) -> Bool {
        switch image.alphaInfo {
        case .none, .noneSkipFirst, .noneSkipLast: false
        default: true
        }
    }

    private static func scaled(_ image: CGImage, to edge: Int, opaque: Bool) -> CGImage? {
        guard let space = CGColorSpace(name: CGColorSpace.sRGB),
              let context = CGContext(
                  data: nil, width: edge, height: edge, bitsPerComponent: 8, bytesPerRow: 0, space: space,
                  bitmapInfo: opaque ? CGImageAlphaInfo.noneSkipLast.rawValue : CGImageAlphaInfo.premultipliedLast.rawValue
              ) else { return nil }
        context.interpolationQuality = .high
        context.draw(image, in: CGRect(x: 0, y: 0, width: edge, height: edge))
        return context.makeImage()
    }

    private static func encode(_ image: CGImage, transparent: Bool) -> Data? {
        let out = NSMutableData()
        guard let destination = CGImageDestinationCreateWithData(out, (transparent ? UTType.png : UTType.jpeg).identifier as CFString, 1, nil) else { return nil }
        CGImageDestinationAddImage(destination, image, [kCGImageDestinationLossyCompressionQuality: 0.85] as CFDictionary)
        return CGImageDestinationFinalize(destination) ? out as Data : nil
    }
}
