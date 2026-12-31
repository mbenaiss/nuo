import CoreGraphics
import Foundation
import ImageIO
import Testing
import UniformTypeIdentifiers

struct BotLogoTests {
    private func config(_ extra: String = "") throws -> BotConfig {
        let json = ##"{"name":"Voyages","emoji":"✈️","color":"#E0EEFF","description":"Vols et hôtels","agent":"claude","model":"claude-sonnet-4-5","instructions":"Tu organises les voyages.","toolServers":[],"permissionPolicy":"ask""## + extra + "}"
        return try JSONDecoder().decode(BotConfig.self, from: Data(json.utf8))
    }

    /// A picture of the given size: an orange left half and a blue right half, opaque or with a transparent corner.
    private func picture(width: Int, height: Int, transparent: Bool = false, type: UTType = .png) throws -> Data {
        let space = try #require(CGColorSpace(name: CGColorSpace.sRGB))
        let context = try #require(CGContext(
            data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0, space: space,
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
        ))
        context.setFillColor(CGColor(srgbRed: 1, green: 0.55, blue: 0.2, alpha: 1))
        context.fill(CGRect(x: 0, y: 0, width: width / 2, height: height))
        context.setFillColor(CGColor(srgbRed: 0.2, green: 0.4, blue: 1, alpha: 1))
        context.fill(CGRect(x: width / 2, y: 0, width: width - width / 2, height: height))
        if transparent { context.clear(CGRect(x: 0, y: 0, width: width / 10, height: height / 10)) }
        let image = try #require(context.makeImage())
        let out = NSMutableData()
        let destination = try #require(CGImageDestinationCreateWithData(out, type.identifier as CFString, 1, nil))
        CGImageDestinationAddImage(destination, image, nil)
        #expect(CGImageDestinationFinalize(destination))
        return out as Data
    }

    private func size(of data: Data) throws -> (Int, Int) {
        let source = try #require(CGImageSourceCreateWithData(data as CFData, nil))
        let properties = try #require(CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any])
        return (properties[kCGImagePropertyPixelWidth] as? Int ?? 0, properties[kCGImagePropertyPixelHeight] as? Int ?? 0)
    }

    @Test func aLandscapePhotoBecomesA512SquareJPEG() throws {
        let prepared = try #require(BotLogoProcessor.prepare(try picture(width: 3000, height: 2000, type: .jpeg)))
        #expect(prepared.type == .jpeg)
        let (width, height) = try size(of: prepared.data)
        #expect(width == 512 && height == 512)
        #expect(prepared.data.count < 300_000)
        #expect(prepared.data.starts(with: [0xff, 0xd8, 0xff]))
    }

    @Test func aPortraitPhotoIsCutAtItsCentre() throws {
        let prepared = try #require(BotLogoProcessor.prepare(try picture(width: 1200, height: 2400)))
        let source = try #require(CGImageSourceCreateWithData(prepared.data as CFData, nil))
        let image = try #require(CGImageSourceCreateImageAtIndex(source, 0, nil))
        #expect(image.width == 512 && image.height == 512)
        let pixels = try #require(image.dataProvider?.data as Data?)
        let bytesPerPixel = image.bitsPerPixel / 8
        func red(atX x: Int) -> UInt8 { pixels[(256 * image.bytesPerRow) + x * bytesPerPixel] }
        // The left half stayed orange (high red), the right half blue (low red).
        #expect(red(atX: 100) > 200)
        #expect(red(atX: 400) < 90)
    }

    @Test func aSmallPictureIsNotBlownUp() throws {
        let prepared = try #require(BotLogoProcessor.prepare(try picture(width: 300, height: 200)))
        let (width, height) = try size(of: prepared.data)
        #expect(width == 200 && height == 200)
    }

    @Test func transparencyKeepsAPNG() throws {
        let prepared = try #require(BotLogoProcessor.prepare(try picture(width: 800, height: 800, transparent: true)))
        #expect(prepared.type == .png)
        #expect(prepared.data.starts(with: [0x89, 0x50, 0x4e, 0x47]))
        #expect(prepared.data.count < 900_000)
    }

    @Test func aVeryWidePanoramaStillFillsTheSquare() throws {
        let prepared = try #require(BotLogoProcessor.prepare(try picture(width: 4000, height: 600, type: .jpeg)))
        let (width, height) = try size(of: prepared.data)
        #expect(width == 512 && height == 512)
    }

    @Test func somethingThatIsNotAnImageIsRefused() {
        #expect(BotLogoProcessor.prepare(Data("%PDF-1.7 facture ORD-2026-104857".utf8)) == nil)
        #expect(BotLogoProcessor.prepare(Data()) == nil)
    }

    @Test func theImageIsReadFromTheGatewayAndAbsentOnOlderOnes() throws {
        #expect(try config(#","logo":"logo-6f1e2d3c-4b5a-4968-8776-655443322110.jpg""#).logo == "logo-6f1e2d3c-4b5a-4968-8776-655443322110.jpg")
        #expect(try config().logo == nil)
    }

    @Test func aDraftWithoutAnImageSaysSoWithANull() throws {
        let sent = try #require(String(data: JSONEncoder().encode(ExplicitLook(config: try config())), encoding: .utf8))
        #expect(sent.contains(#""logo":null"#))
        #expect(sent.contains(#""icon":null"#))
        #expect(sent.contains(#""emoji":"✈️""#))
    }

    @Test func aDraftWithAnImageSendsItOnce() throws {
        let sent = try #require(String(data: JSONEncoder().encode(ExplicitLook(config: try config(#","logo":"logo-6f1e2d3c-4b5a-4968-8776-655443322110.png""#))), encoding: .utf8))
        #expect(sent.components(separatedBy: #""logo""#).count == 2)
        #expect(sent.contains("logo-6f1e2d3c-4b5a-4968-8776-655443322110.png"))
    }
}
