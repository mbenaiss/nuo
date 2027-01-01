#if !os(watchOS)
import QuartzCore
import SwiftUI

/// Something that moves without the app: its pictures are drawn once, and the system moves them. Redrawn by the app, it
/// would wake it at each frame of the screen, for hours or beside something else that moves.
@MainActor
protocol StageScene: Equatable {
    var size: CGFloat { get }
    func makeLayers(scale: CGFloat) -> CALayer
    /// Whether the scene fades in from the one it replaces. A recycled row shows something else at once.
    func continues(_ previous: Self) -> Bool
}

extension StageScene {
    func continues(_ previous: Self) -> Bool { false }
}

enum StageSpace {
    /// Layers count from the bottom on the Mac, from the top on the iPhone.
    #if os(macOS)
    static let isYUp = true
    #else
    static let isYUp = false
    #endif

    static func down(_ distance: CGFloat) -> CGFloat { isYUp ? -distance : distance }

    /// A point given as fractions of the square, from its top.
    static func point(_ x: CGFloat, _ y: CGFloat, size: CGFloat) -> CGPoint {
        CGPoint(x: x * size, y: (isYUp ? 1 - y : y) * size)
    }

    static func layer(_ image: CGImage?, size: CGFloat, scale: CGFloat) -> CALayer {
        let layer = CALayer()
        layer.frame = CGRect(x: 0, y: 0, width: size, height: size)
        layer.contents = image
        layer.contentsScale = scale
        return layer
    }
}

struct LayerStage<Scene: StageScene> {
    let scene: Scene

    @MainActor
    final class Coordinator {
        private var shown: (scene: Scene, scale: CGFloat)?
        private var stage: CALayer?

        func show(_ scene: Scene, scale: CGFloat, in host: CALayer) {
            guard shown.map({ $0.scene != scene || $0.scale != scale }) ?? true else { return }
            let fades = shown.map { scene.continues($0.scene) } ?? false
            shown = (scene, scale)
            CATransaction.begin()
            CATransaction.setDisableActions(true)
            stage?.removeFromSuperlayer()
            let next = scene.makeLayers(scale: scale)
            host.addSublayer(next)
            stage = next
            if fades {
                let fade = CATransition()
                fade.type = .fade
                fade.duration = 0.25
                host.add(fade, forKey: "scene")
            }
            CATransaction.commit()
        }
    }

    @MainActor func makeCoordinator() -> Coordinator { Coordinator() }
}

#if os(macOS)
extension LayerStage: NSViewRepresentable {
    func makeNSView(context: Context) -> StageView<Scene> { StageView(coordinator: context.coordinator, scene: scene) }

    func updateNSView(_ view: StageView<Scene>, context: Context) {
        view.scene = scene
        view.needsLayout = true
    }
}

final class StageView<Scene: StageScene>: NSView {
    private let coordinator: LayerStage<Scene>.Coordinator
    var scene: Scene

    init(coordinator: LayerStage<Scene>.Coordinator, scene: Scene) {
        self.coordinator = coordinator
        self.scene = scene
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
        coordinator.show(scene, scale: window.backingScaleFactor, in: layer)
    }
}
#else
extension LayerStage: UIViewRepresentable {
    func makeUIView(context: Context) -> StageView<Scene> { StageView(coordinator: context.coordinator, scene: scene) }

    func updateUIView(_ view: StageView<Scene>, context: Context) {
        view.scene = scene
        view.setNeedsLayout()
    }
}

final class StageView<Scene: StageScene>: UIView {
    private let coordinator: LayerStage<Scene>.Coordinator
    var scene: Scene

    init(coordinator: LayerStage<Scene>.Coordinator, scene: Scene) {
        self.coordinator = coordinator
        self.scene = scene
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
        coordinator.show(scene, scale: traitCollection.displayScale, in: layer)
    }
}
#endif
#endif
