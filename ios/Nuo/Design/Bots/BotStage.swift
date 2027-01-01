import QuartzCore
import SwiftUI

/// A bot that moves: breathes, blinks, hops at work. The rows of a list have one each, so it is never drawn again.
struct BotScene: StageScene {
    /// Under that, nobody would see it move.
    static let smallest: CGFloat = 22

    let character: BotCharacter
    let eyes: BotCharacter.Eyes
    let size: CGFloat
    /// Sets the moment of the movement: the name of the bot.
    let seed: String

    func continues(_ previous: BotScene) -> Bool {
        previous.character == character && previous.seed == seed && previous.size == size
    }

    func makeLayers(scale: CGFloat) -> CALayer {
        let stage = StageSpace.layer(nil, size: size, scale: scale), body = StageSpace.layer(nil, size: size, scale: scale)
        body.anchorPoint = CGPoint(x: 0.5, y: StageSpace.isYUp ? 0 : 1)
        body.position = StageSpace.point(0.5, 1, size: size)
        stage.addSublayer(body)
        func add(_ part: BotCharacterView.Part) -> CALayer {
            let layer = StageSpace.layer(BotPictures.image(self, part: part, scale: scale), size: size, scale: scale)
            body.addSublayer(layer)
            return layer
        }

        if eyes == .awake, let eyeLine = character.eyeLine {
            _ = add(.body)
            let face = add(.face)
            face.anchorPoint = CGPoint(x: 0.5, y: StageSpace.isYUp ? 1 - eyeLine : eyeLine)
            face.position = StageSpace.point(0.5, eyeLine, size: size)
            blink(face, "transform.scale.y", open: 1, shut: 0.12)
        } else if eyes == .awake, character.icon?.series.hasBlink == true {
            let open = add(.whole), shut = add(.blink)
            shut.opacity = 0
            blink(open, "opacity", open: 1, shut: 0)
            blink(shut, "opacity", open: 0, shut: 1)
        } else {
            _ = add(.whole)
        }

        move(body, "transform.translation.y") { StageSpace.down(-$0.lift * size) }
        move(body, "transform.scale.x") { $0.scaleX }
        move(body, "transform.scale.y") { $0.scaleY }
        move(body, "transform.rotation.z") { StageSpace.down($0.tilt) * .pi / 180 }
        return stage
    }

    private func move(_ layer: CALayer, _ path: String, value: (BotMotion) -> CGFloat) {
        let period = BotMotion.period(eyes), steps = Int(period * (BotMotion.isCalm(eyes) ? 15 : 30))
        let values = (0...steps).map { value(BotMotion(eyes: eyes, time: period * Double($0 % steps) / Double(steps))) }
        guard values.contains(where: { $0 != values[0] }) else { return }
        let animation = CAKeyframeAnimation(keyPath: path)
        animation.values = values
        start(animation, on: layer, path)
    }

    private func blink(_ layer: CALayer, _ path: String, open: CGFloat, shut: CGFloat) {
        let period = BotMotion.period(eyes), animation = CAKeyframeAnimation(keyPath: path)
        animation.calculationMode = .discrete
        animation.values = [open] + BotMotion.blinks.flatMap { _ in [shut, open] }
        animation.keyTimes = ([0] + BotMotion.blinks.flatMap { [$0.lowerBound / period, $0.upperBound / period] } + [1]).map { NSNumber(value: $0) }
        start(animation, on: layer, path)
    }

    private func start(_ animation: CAKeyframeAnimation, on layer: CALayer, _ key: String) {
        animation.duration = BotMotion.period(eyes)
        // One clock for all, not the moment of the start: a row that comes back on screen goes on where it would be.
        animation.beginTime = 1 + BotMotion.phase(seed, eyes: eyes)
        animation.repeatCount = .infinity
        // Otherwise the bot would stand still after the app comes back from the background.
        animation.isRemovedOnCompletion = false
        animation.preferredFrameRateRange = BotMotion.isCalm(eyes)
            ? CAFrameRateRange(minimum: 10, maximum: 20, preferred: 15)
            : CAFrameRateRange(minimum: 24, maximum: 40, preferred: 30)
        layer.add(animation, forKey: key)
    }
}

/// The parts of the bots, drawn once: every screen shows the same few.
@MainActor
private enum BotPictures {
    private final class Key: NSObject {
        let value: AnyHashable
        init(_ value: AnyHashable) { self.value = value }
        override var hash: Int { value.hashValue }
        override func isEqual(_ object: Any?) -> Bool { (object as? Key)?.value == value }
    }

    private struct Content: Hashable {
        let character: BotCharacter
        let eyes: BotCharacter.Eyes
        let part: BotCharacterView.Part
        let size: CGFloat
        let scale: CGFloat
    }

    private static let images: NSCache<Key, CGImage> = {
        let cache = NSCache<Key, CGImage>()
        cache.countLimit = 200
        return cache
    }()

    static func image(_ scene: BotScene, part: BotCharacterView.Part, scale: CGFloat) -> CGImage? {
        let key = Key(Content(character: scene.character, eyes: scene.eyes, part: part, size: scene.size, scale: scale))
        if let kept = images.object(forKey: key) { return kept }
        let renderer = ImageRenderer(content: BotCharacterView(character: scene.character, eyes: scene.eyes, size: scene.size, part: part))
        renderer.scale = scale
        guard let image = renderer.cgImage else { return nil }
        images.setObject(image, forKey: key)
        return image
    }
}
