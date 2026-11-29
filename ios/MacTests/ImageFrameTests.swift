import CoreGraphics
import Testing

struct ImageFrameTests {
    @Test func aWideChartKeepsItsOwnProportions() {
        let ratio = ImageFrame.ratio(declared: nil, loaded: CGSize(width: 1600, height: 664))
        #expect(abs(ratio - 1600 / 664) < 0.0001)
    }

    @Test func theRatioTheBotDeclaresWins() {
        #expect(ImageFrame.ratio(declared: 1.5, loaded: CGSize(width: 1600, height: 830)) == 1.5)
    }

    @Test func waitsWithFourByThreeUntilTheImageArrives() {
        #expect(ImageFrame.ratio(declared: nil, loaded: nil) == ImageFrame.fallback)
    }

    @Test func ignoresUnusableSizes() {
        #expect(ImageFrame.ratio(declared: 0, loaded: CGSize(width: 1600, height: 0)) == ImageFrame.fallback)
        #expect(ImageFrame.ratio(declared: .nan, loaded: nil) == ImageFrame.fallback)
    }
}
