#if !os(watchOS)
import QuartzCore
import SwiftUI

/// The moving mascot. Its pictures are drawn once and the system moves them: redrawn by the app, it woke it at each
/// frame of the screen, asleep on a Mac all day or above a conversation while an answer streams.
struct MascotStage {
    let state: MascotState
    let size: CGFloat

    @MainActor
    final class Coordinator {
        private var shown: (state: MascotState, size: CGFloat, scale: CGFloat)?
        private var stage: CALayer?

        func show(_ state: MascotState, size: CGFloat, scale: CGFloat, in host: CALayer) {
            guard shown.map({ $0 != (state, size, scale) }) ?? true else { return }
            shown = (state, size, scale)
            CATransaction.begin()
            CATransaction.setDisableActions(true)
            stage?.removeFromSuperlayer()
            let next = MascotLayers(state: state, size: size, scale: scale).make()
            host.addSublayer(next)
            stage = next
            CATransaction.commit()
        }
    }

    @MainActor func makeCoordinator() -> Coordinator { Coordinator() }
}

#if os(macOS)
extension MascotStage: NSViewRepresentable {
    func makeNSView(context: Context) -> StageView { StageView(coordinator: context.coordinator, mascot: self) }

    func updateNSView(_ view: StageView, context: Context) {
        view.mascot = self
        view.needsLayout = true
    }

    final class StageView: NSView {
        let coordinator: Coordinator
        var mascot: MascotStage

        init(coordinator: Coordinator, mascot: MascotStage) {
            self.coordinator = coordinator
            self.mascot = mascot
            super.init(frame: .zero)
            wantsLayer = true
        }

        @available(*, unavailable) required init?(coder: NSCoder) { fatalError("Not used") }

        override func hitTest(_ point: NSPoint) -> NSView? { nil }

        override func viewDidChangeBackingProperties() {
            super.viewDidChangeBackingProperties()
            needsLayout = true
        }

        override func layout() {
            super.layout()
            guard let layer, let window else { return }
            coordinator.show(mascot.state, size: mascot.size, scale: window.backingScaleFactor, in: layer)
        }
    }
}
#else
extension MascotStage: UIViewRepresentable {
    func makeUIView(context: Context) -> StageView { StageView(coordinator: context.coordinator, mascot: self) }

    func updateUIView(_ view: StageView, context: Context) {
        view.mascot = self
        view.setNeedsLayout()
    }

    final class StageView: UIView {
        let coordinator: Coordinator
        var mascot: MascotStage

        init(coordinator: Coordinator, mascot: MascotStage) {
            self.coordinator = coordinator
            self.mascot = mascot
            super.init(frame: .zero)
            isUserInteractionEnabled = false
        }

        @available(*, unavailable) required init?(coder: NSCoder) { fatalError("Not used") }

        override func didMoveToWindow() {
            super.didMoveToWindow()
            setNeedsLayout()
        }

        override func layoutSubviews() {
            super.layoutSubviews()
            guard window != nil else { return }
            coordinator.show(mascot.state, size: mascot.size, scale: traitCollection.displayScale, in: layer)
        }
    }
}
#endif

/// Builds the layers of a state. Their movements are read from `MascotFrame`, the one description of how the mascot
/// moves, then given to Core Animation.
@MainActor
private struct MascotLayers {
    let state: MascotState
    let size: CGFloat
    let scale: CGFloat

    /// Layers count from the bottom on the Mac, from the top on the iPhone.
    #if os(macOS)
    private static let isYUp = true
    #else
    private static let isYUp = false
    #endif

    private var isCalm: Bool { state == .idle || state == .sleep || state == .done }
    /// Divisors of the 60 and 120 images a second of the screens.
    private var rate: CAFrameRateRange {
        isCalm ? CAFrameRateRange(minimum: 10, maximum: 20, preferred: 15) : CAFrameRateRange(minimum: 24, maximum: 40, preferred: 30)
    }

    func make() -> CALayer {
        let stage = layer(nil), pebble = layer(nil)
        let start = MascotFrame(state: state, time: 0)
        pebble.anchorPoint = CGPoint(x: 0.5, y: Self.isYUp ? 0 : 1)
        pebble.position = point(0.5, 1)
        let body = MascotPictures.image(.body, size: size, scale: scale)
        pebble.addSublayer(layer(body))

        let lit = layer(nil), glow = layer(MascotPictures.image(.glow, size: size, scale: scale))
        lit.mask = layer(body)
        glow.position = point(MascotGeometry.glowCenter.x, MascotGeometry.glowCenter.y)
        lit.addSublayer(glow)
        pebble.addSublayer(lit)
        addFaces(to: pebble)
        stage.addSublayer(pebble)

        for (path, period, value) in movements {
            animate(pebble, path, every: period) { value($0) }
        }
        glow.opacity = Float(min(start.glow, 1))
        animate(glow, "opacity", every: glowPeriod) { min($0.glow, 1) }
        animate(glow, "transform.scale", every: glowPeriod) { $0.glowScale }

        if state == .work {
            let spark = layer(MascotPictures.image(.spark, size: size, scale: scale))
            spark.anchorPoint = CGPoint(x: MascotGeometry.spark.x, y: Self.isYUp ? 1 - MascotGeometry.spark.y : MascotGeometry.spark.y)
            spark.position = point(MascotGeometry.spark.x, MascotGeometry.spark.y)
            stage.addSublayer(spark)
            animate(spark, "opacity", every: 0.8) { CGFloat($0.spark) }
            animate(spark, "transform.scale", every: 0.8) { 0.8 + 0.2 * $0.spark }
        }
        if state == .sleep {
            // Drawn halfway, where it is the most visible.
            let letter = layer(MascotPictures.image(.letter, size: size, scale: scale))
            letter.opacity = 0
            stage.addSublayer(letter)
            animate(letter, "opacity", every: 3.4) { sin(.pi * $0.sleepZ) }
            animate(letter, "transform.translation.x", every: 3.4) { size * 0.04 * ($0.sleepZ - 0.5) }
            animate(letter, "transform.translation.y", every: 3.4) { down(-size * 0.08 * ($0.sleepZ - 0.5)) }
        }
        return stage
    }

    // MARK: Movements

    /// How long each movement of a state takes to come back to where it started.
    private var movements: [(path: String, period: Double, value: (MascotFrame) -> CGFloat)] {
        let lift: (MascotFrame) -> CGFloat = { down($0.lift * size) }
        return switch state {
        case .idle, .talk: [("transform.translation.y", 4.2, lift)]
        case .think: [("transform.translation.y", 2.4, lift)]
        case .work: [("transform.translation.y", 0.45, lift), ("transform.scale.x", 0.45, { $0.scaleX }), ("transform.scale.y", 0.45, { $0.scaleY })]
        case .done: [("transform.scale", 3.6, { $0.scaleX })]
        case .sleep: [("transform.scale.x", 5.2, { $0.scaleX }), ("transform.scale.y", 5.2, { $0.scaleY })]
        }
    }

    private var glowPeriod: Double {
        switch state {
        case .idle: 4.2
        case .talk: 0.84
        // Two waves out of step: 47 turns of the slow one, 110 of the quick one.
        case .think: 51.7
        case .work: 0.35
        case .done: 3.6
        case .sleep: 5.2
        }
    }

    /// The first second of `done` is its own: the flash, then the breath.
    private var intro: Double { state == .done ? 1 : 0 }

    private func animate(_ layer: CALayer, _ path: String, every period: Double, value: (MascotFrame) -> CGFloat) {
        let now = layer.convertTime(CACurrentMediaTime(), from: nil)
        func add(_ range: ClosedRange<Double>, key: String, repeats: Bool) {
            let steps = max(12, Int((range.upperBound - range.lowerBound) * 20))
            let animation = CAKeyframeAnimation(keyPath: path)
            animation.values = (0...steps).map { step -> CGFloat in
                // Just before the end: the end of a turn is the start of the next.
                let time = range.lowerBound + (range.upperBound - range.lowerBound) * min(Double(step) / Double(steps), 0.9999)
                return value(MascotFrame(state: state, time: time))
            }
            animation.duration = range.upperBound - range.lowerBound
            animation.beginTime = now + range.lowerBound
            animation.repeatCount = repeats ? .infinity : 0
            // Otherwise the mascot would stand still after the app comes back from the background.
            animation.isRemovedOnCompletion = false
            animation.preferredFrameRateRange = rate
            layer.add(animation, forKey: key)
        }
        if intro > 0 { add(0...intro, key: "\(path) intro", repeats: false) }
        add(intro...(intro + period), key: path, repeats: true)
    }

    /// One layer for each face the state makes, shown in turn: blinks and words.
    private func addFaces(to pebble: CALayer) {
        let period = state == .idle ? 13.8 : state == .talk ? 0.84 : 0
        let steps = Int((period * 50).rounded())
        let faces = (0...steps).map { step -> MascotPictures.Part in
            let frame = MascotFrame(state: state, time: Double(step) / 50 + 0.001)
            return .face(frame.eyes, frame.mouth)
        }
        var distinct: [MascotPictures.Part] = []
        for face in faces where !distinct.contains(face) { distinct.append(face) }
        for face in distinct {
            let shown = layer(MascotPictures.image(face, size: size, scale: scale))
            shown.opacity = face == faces[0] ? 1 : 0
            pebble.addSublayer(shown)
            guard distinct.count > 1 else { continue }
            var values: [Float] = [], times: [NSNumber] = []
            for (step, candidate) in faces.dropLast().enumerated() {
                let value: Float = candidate == face ? 1 : 0
                if values.last != value {
                    values.append(value)
                    times.append(NSNumber(value: Double(step) / Double(steps)))
                }
            }
            let animation = CAKeyframeAnimation(keyPath: "opacity")
            animation.calculationMode = .discrete
            animation.values = values
            animation.keyTimes = times + [1]
            animation.duration = period
            animation.repeatCount = .infinity
            animation.isRemovedOnCompletion = false
            animation.preferredFrameRateRange = rate
            shown.add(animation, forKey: "face")
        }
    }

    // MARK: Geometry

    private func down(_ distance: CGFloat) -> CGFloat { Self.isYUp ? -distance : distance }

    /// A point given as fractions of the square, from its top.
    private func point(_ x: CGFloat, _ y: CGFloat) -> CGPoint {
        CGPoint(x: x * size, y: (Self.isYUp ? 1 - y : y) * size)
    }

    private func layer(_ image: CGImage?) -> CALayer {
        let layer = CALayer()
        layer.frame = CGRect(x: 0, y: 0, width: size, height: size)
        layer.contents = image
        layer.contentsScale = scale
        return layer
    }
}

/// The pictures the mascot is made of, drawn once per size.
@MainActor
private enum MascotPictures {
    enum Part: Hashable {
        case body, glow, spark, letter
        case face(MascotEyes, MascotMouth)
    }

    private struct Key: Hashable {
        let part: Part
        let size: CGFloat
        let scale: CGFloat
    }

    private static var images: [Key: CGImage] = [:]

    static func image(_ part: Part, size: CGFloat, scale: CGFloat) -> CGImage? {
        let key = Key(part: part, size: size, scale: scale)
        if let kept = images[key] { return kept }
        let renderer = ImageRenderer(content: picture(part, size: size).frame(width: size, height: size))
        renderer.scale = scale
        let image = renderer.cgImage
        images[key] = image
        return image
    }

    @ViewBuilder private static func picture(_ part: Part, size: CGFloat) -> some View {
        switch part {
        case .body: MascotBody()
        case .glow: MascotGlow(size: size, center: .center)
        case .spark: MascotSpark(size: size, intensity: 1)
        case .letter: MascotSleepZ(size: size, progress: 0.5)
        case let .face(eyes, mouth): MascotFace(eyes: eyes, mouth: mouth, size: size)
        }
    }
}
#endif
