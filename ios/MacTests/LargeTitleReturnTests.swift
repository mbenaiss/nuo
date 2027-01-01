import CoreGraphics
import Testing

struct LargeTitleReturnTests {
    private let pixel: CGFloat = 1 / 3

    @Test func movesAPageLeftAtTheTopMarginByOnePixel() {
        #expect(LargeTitleReturn.clearOffset(-62, topMargin: 62, pixel: pixel) == pixel - 62)
        #expect(LargeTitleReturn.clearOffset(-20, topMargin: 20, pixel: 0.5) == -19.5)
        // An offset the screen rounds to that pixel.
        #expect(LargeTitleReturn.clearOffset(-62.1, topMargin: 62, pixel: pixel) == pixel - 62)
    }

    @Test func leavesEveryOtherPlaceAlone() {
        for offset in [-168, -116, -62 - pixel, -62 + pixel, -61, 0, 480] {
            #expect(LargeTitleReturn.clearOffset(offset, topMargin: 62, pixel: pixel) == nil)
        }
    }

    @Test func movesAPageOnlyOnce() throws {
        let clear = try #require(LargeTitleReturn.clearOffset(-62, topMargin: 62, pixel: pixel))
        #expect(LargeTitleReturn.clearOffset(clear, topMargin: 62, pixel: pixel) == nil)
    }

    @Test func staysOutOfAWindowWithoutTopMargin() {
        #expect(LargeTitleReturn.clearOffset(0, topMargin: 0, pixel: pixel) == nil)
    }
}
