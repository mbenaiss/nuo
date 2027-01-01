import CoreGraphics
import Foundation

/// How a bot stands at a moment of what it is doing. It rests on the bottom of its square: that is what it stretches and
/// leans from. Every movement comes back to its start after `period`.
struct BotMotion: Equatable {
    /// Fraction of the size, upwards.
    var lift: CGFloat = 0
    var scaleX: CGFloat = 1
    var scaleY: CGFloat = 1
    /// Degrees, clockwise.
    var tilt: CGFloat = 0

    static func period(_ eyes: BotCharacter.Eyes) -> Double {
        switch eyes {
        case .asleep: 5.2
        case .awake: 8
        case .working: 1.6
        case .asking: 3.6
        case .done: 4.8
        }
    }

    /// When the eyes shut, within a period.
    static let blinks: [ClosedRange<Double>] = [1.9...2.04, 6.9...7.04]

    /// States a bot can keep for hours, slow enough for few frames.
    static func isCalm(_ eyes: BotCharacter.Eyes) -> Bool { eyes == .asleep || eyes == .awake }

    /// So that the bots of a list don't breathe as one. The same bot is at the same moment everywhere.
    static func phase(_ seed: String, eyes: BotCharacter.Eyes) -> Double {
        let hash = seed.utf8.reduce(UInt32(2_166_136_261)) { ($0 ^ UInt32($1)) &* 16_777_619 }
        return Double(hash % 1_000) / 1_000 * period(eyes)
    }

    init(eyes: BotCharacter.Eyes, time: Double) {
        let period = Self.period(eyes), t = time.truncatingRemainder(dividingBy: period)
        func wave(_ turns: Double) -> CGFloat { sin(2 * .pi * turns * t / period) }
        /// 0 to 1 through a part of the period, nil outside it.
        func part(_ range: Range<Double>) -> Double? { range.contains(t) ? (t - range.lowerBound) / (range.upperBound - range.lowerBound) : nil }
        func breathe(_ amount: CGFloat, turns: Double) {
            scaleY = 1 + amount * wave(turns)
            scaleX = 1 - amount * 0.5 * wave(turns)
        }
        /// A jump: crouches, stretches on the way up, lands flat.
        func jump(_ k: Double, height: CGFloat) {
            let edge = 0.22, flight = (k - edge / 2) / (1 - edge)
            let air = (0...1).contains(flight) ? CGFloat(sin(.pi * flight)) : 0
            let near = min(k, 1 - k) / edge
            let ground = near < 1 ? CGFloat(pow(sin(.pi * near), 2)) : 0
            lift = height * air
            scaleY = 1 + 0.05 * air - 0.12 * ground
            scaleX = 1 - 0.03 * air + 0.07 * ground
        }

        switch eyes {
        case .asleep:
            breathe(0.04, turns: 1)
        case .awake:
            breathe(0.025, turns: 2)
            if let k = part(4.2..<6.2) { tilt = 5 * CGFloat(sin(.pi * k) * sin(2 * .pi * k)) }
        case .working:
            let hop = abs(wave(1))
            lift = 0.06 * hop
            scaleY = 1 - 0.05 * (1 - hop)
            scaleX = 1 + 0.03 * (1 - hop)
            tilt = 4 * wave(1)
        case .asking:
            if let k = part(0..<0.5) { jump(k, height: 0.1) } else if let k = part(0.5..<1) { jump(k, height: 0.07) }
            if let k = part(1.2..<2.4) { tilt = 7 * CGFloat(sin(.pi * k) * sin(4 * .pi * k)) }
        case .done:
            if let k = part(0..<0.6) { jump(k, height: 0.12) }
            if let k = part(0.8..<4.8) { tilt = 4 * CGFloat(sin(.pi * k) * sin(4 * .pi * k)) }
        }
    }
}
