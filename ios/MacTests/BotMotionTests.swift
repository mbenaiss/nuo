import Foundation
import ImageIO
import Testing

struct BotMotionTests {
    static let states = BotIconTests.states

    private func frames(_ eyes: BotCharacter.Eyes, count: Int = 600) -> [BotMotion] {
        (0...count).map { BotMotion(eyes: eyes, time: BotMotion.period(eyes) * Double($0) / Double(count)) }
    }

    @Test(arguments: states)
    func everyStateMovesWithoutLeavingItsRow(eyes: BotCharacter.Eyes) {
        let frames = frames(eyes)
        #expect(Set(frames.map(\.scaleY)).count > 10)
        for frame in frames {
            #expect((0...0.13).contains(frame.lift), "\(eyes)")
            #expect((0.85...1.1).contains(frame.scaleX) && (0.85...1.1).contains(frame.scaleY), "\(eyes)")
            #expect(abs(frame.tilt) <= 8, "\(eyes)")
        }
    }

    /// The end of a turn is the start of the next, and nothing jumps in between.
    @Test(arguments: states)
    func theMovementNeverJumps(eyes: BotCharacter.Eyes) {
        // About a millisecond apart: a real jump stays as large, a quick movement becomes small.
        let frames = frames(eyes, count: 6_000)
        for (before, after) in zip(frames, frames.dropFirst() + [frames[1]]) {
            #expect(abs(before.lift - after.lift) < 0.003 && abs(before.tilt - after.tilt) < 0.1, "\(eyes)")
            #expect(abs(before.scaleX - after.scaleX) < 0.003 && abs(before.scaleY - after.scaleY) < 0.005, "\(eyes)")
        }
    }

    @Test func aSleepingBotOnlyBreathes() {
        #expect(frames(.asleep).allSatisfy { $0.lift == 0 && $0.tilt == 0 })
    }

    @Test func theBotsOfAListDontMoveAsOne() {
        let phases = ["Voyages", "Coach", "Maison", "Comptes", "Cuisine", "Styliste"].map { BotMotion.phase($0, eyes: .awake) }
        #expect(Set(phases).count == phases.count)
        #expect(phases.allSatisfy { (0..<BotMotion.period(.awake)).contains($0) })
        #expect(BotMotion.phase("Coach", eyes: .awake) == phases[1])
    }

    @Test func itBlinksWithinAPeriodAndShortly() {
        for (blink, next) in zip(BotMotion.blinks, BotMotion.blinks.dropFirst()) { #expect(blink.upperBound < next.lowerBound) }
        #expect(BotMotion.blinks.allSatisfy { $0.lowerBound > 0 && $0.upperBound < BotMotion.period(.awake) && $0.upperBound - $0.lowerBound < 0.2 })
    }

    /// Drawn icons and silhouettes shut their eyes around a line; of the pictures, only the night lights can.
    @Test func whatBlinksHasEyesToShut() throws {
        for shape in BotCharacter.Shape.allCases {
            let line = try #require(BotCharacter(shape: shape).eyeLine)
            #expect((0.25...0.8).contains(line), "\(shape)")
        }
        for icon in BotIconTests.icons {
            var character = BotCharacter(shape: .pebble)
            character.icon = icon
            if icon.series.isPicture {
                #expect(character.eyeLine == nil)
                #expect((BotIconFiles.url(icon, eyes: .awake, part: .blink) != nil) == icon.series.hasBlink, "\(icon.id)")
            } else {
                let line = try #require(character.eyeLine)
                #expect((0.25...0.85).contains(line), "\(icon.id)")
            }
        }
    }
}
