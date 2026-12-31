import CoreGraphics
import Foundation
import Testing

@MainActor
struct BotDrawingTests {
    /// Red, green, blue and alpha at a point of the 48-point square the characters are drawn on.
    private func pixel(_ image: CGImage, _ point: CGPoint) throws -> [UInt8] {
        let data = try #require(image.dataProvider?.data as Data?)
        let scale = CGFloat(image.width) / 48
        let offset = Int(point.y * scale) * image.bytesPerRow + Int(point.x * scale) * 4
        return Array(data[offset..<offset + 4])
    }

    private func drawing(_ shape: BotCharacter.Shape, _ eyes: BotCharacter.Eyes, cutsEyes: Bool = false) throws -> CGImage {
        try #require(BotDrawings.image(BotCharacter(shape: shape), icon: nil, eyes: eyes, cutsEyes: cutsEyes, side: 144))
    }

    @Test func theEyesAreWhiteOnTheColourOfTheBot() throws {
        let image = try drawing(.page, .asking), face = BotCharacter.Shape.page.face
        #expect(image.width == 144 && image.height == 144)
        #expect(try pixel(image, CGPoint(x: face.x + 6, y: face.y - 1)) == [255, 255, 255, 255])
        #expect(try pixel(image, face) == [0xC9, 0x82, 0x07, 255])
        // The folded corner says which way is up.
        #expect(try pixel(image, CGPoint(x: 32, y: 15)) == [0xFF, 0xD9, 0x8A, 255])
        #expect(try pixel(image, .zero)[3] == 0)
    }

    @Test func aTintedWidgetSeesThroughTheEyes() throws {
        let image = try drawing(.bubble, .asking, cutsEyes: true), face = BotCharacter.Shape.bubble.face
        #expect(try pixel(image, CGPoint(x: face.x + 6, y: face.y - 1))[3] == 0)
        #expect(try pixel(image, face)[3] == 255)
    }

    @Test func aCharacterIsDrawnOnce() throws {
        #expect(try drawing(.fox, .awake) === drawing(.fox, .awake))
        #expect(try drawing(.fox, .awake) !== drawing(.fox, .asleep))
    }
}
