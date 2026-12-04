import SceneKit
import simd
#if canImport(UIKit)
import UIKit
private typealias PlatformFont = UIFont
#else
import AppKit
private typealias PlatformFont = NSFont
#endif

/// A 3D part on a printer bed with a 10 mm grid, its lengths written along its edges.
final class ModelScene {
    let scene = SCNScene()
    let camera = SCNNode()
    private let content = SCNNode()
    private let dimensions = SCNNode()
    private let model: PartModel
    private let dark: Bool

    static let fieldOfView = 32.0

    init(_ model: PartModel, dark: Bool) {
        self.model = model
        self.dark = dark
        scene.background.contents = Self.color(dark ? 0x141418 : 0xF1EEE9)
        // SceneKit is Y-up: a quarter turn makes the part's Z axis point up.
        content.eulerAngles = Self.vector(-Float.pi / 2, 0, 0)
        scene.rootNode.addChildNode(content)
        content.addChildNode(Self.part(model))
        content.addChildNode(bed())
        content.addChildNode(dimensions)
        addLights()
        addCamera()
    }

    // MARK: Camera

    /// Places the camera so that the whole part fits a view of this size, with its dimensions or tightly without them,
    /// seen from the front right.
    func frame(in viewSize: CGSize, tight: Bool = false) {
        let radius = Double(tight ? length / 2 : reach)
        let vertical = Self.fieldOfView * .pi / 180
        let aspect = viewSize.height > 0 ? max(Double(viewSize.width / viewSize.height), 0.3) : 1
        let horizontal = 2 * atan(tan(vertical / 2) * aspect)
        let distance = Float(radius / sin(min(vertical, horizontal) / 2))
        let direction = simd_normalize(SIMD3<Float>(0.62, 0.5, 0.85))
        camera.position = Self.vector(
            model.center.x + direction.x * distance, model.center.z + direction.y * distance, -model.center.y + direction.z * distance)
        // Without the directions, a camera the user tilted stays tilted.
        camera.look(at: target, up: Self.vector(0, 1, 0), localFront: Self.vector(0, 0, -1))
    }

    /// The point the part turns around.
    var target: SCNVector3 { Self.vector(model.center.x, model.center.z, -model.center.y) }

    private var length: Float { simd_length(model.size) }
    private var gap: Float { length * 0.07 }
    private var textHeight: Float { length * 0.036 }
    private var reach: Float { length / 2 + gap * 1.4 + textHeight * 1.6 }

    private func addCamera() {
        let lens = SCNCamera()
        lens.fieldOfView = Self.fieldOfView
        lens.automaticallyAdjustsZRange = true
        camera.camera = lens
        scene.rootNode.addChildNode(camera)
    }

    private func addLights() {
        let key = SCNLight()
        key.type = .directional
        key.intensity = 1100
        key.castsShadow = true
        key.shadowMode = .deferred
        key.shadowRadius = 7
        key.shadowSampleCount = 8
        key.shadowColor = PlatformColor.black.withAlphaComponent(0.22)
        let keyNode = SCNNode()
        keyNode.light = key
        keyNode.eulerAngles = Self.vector(-0.95, 0.6, 0)
        scene.rootNode.addChildNode(keyNode)

        let fill = SCNLight()
        fill.type = .directional
        fill.intensity = 350
        let fillNode = SCNNode()
        fillNode.light = fill
        fillNode.eulerAngles = Self.vector(-0.4, -2.3, 0)
        scene.rootNode.addChildNode(fillNode)

        scene.lightingEnvironment.contents = PlatformColor(white: 0.92, alpha: 1)
        scene.lightingEnvironment.intensity = 1.1
    }

    // MARK: Part

    private static func part(_ model: PartModel) -> SCNNode {
        func source(_ values: [SIMD3<Float>], _ semantic: SCNGeometrySource.Semantic) -> SCNGeometrySource {
            SCNGeometrySource(
                data: values.withUnsafeBytes { Data($0) }, semantic: semantic, vectorCount: values.count,
                usesFloatComponents: true, componentsPerVector: 3, bytesPerComponent: MemoryLayout<Float>.size,
                dataOffset: 0, dataStride: MemoryLayout<SIMD3<Float>>.stride)
        }
        let geometry = SCNGeometry(
            sources: [source(model.positions, .vertex), source(model.normals, .normal)],
            elements: model.surfaces.map { SCNGeometryElement(indices: $0.indices, primitiveType: .triangles) })
        geometry.materials = model.surfaces.map { surface in
            let material = SCNMaterial()
            material.lightingModel = .physicallyBased
            material.diffuse.contents = color(surface.color ?? 0xB6BBC2)
            material.roughness.contents = 0.5
            material.metalness.contents = 0.0
            material.isDoubleSided = true
            return material
        }
        return SCNNode(geometry: geometry)
    }

    // MARK: Bed

    /// 180 mm wide like a small printer's, more for a bigger part, with lines every 10 mm (100 mm for a huge one).
    private func bed() -> SCNNode {
        let widest = Double(max(model.size.x, model.size.y))
        var step = 10.0
        while widest > step * 60 { step *= 10 }
        let cells = max(18, Int((widest * 1.3 / step / 2).rounded(.up)) * 2)
        let half = Double(cells) * step / 2

        let plane = SCNPlane(width: half * 2, height: half * 2)
        plane.materials = [Self.flat(dark ? 0x1D1D23 : 0xFBFAF7, lighting: .lambert)]
        let planeNode = SCNNode(geometry: plane)
        planeNode.position = Self.vector(0, 0, -max(length * 0.0005, 0.01))

        var inner: [SCNVector3] = []
        var edge: [SCNVector3] = []
        for cell in 0...cells {
            let offset = Float(-half + Double(cell) * step)
            let side = Float(half)
            let pair = [
                Self.vector(offset, -side, 0), Self.vector(offset, side, 0),
                Self.vector(-side, offset, 0), Self.vector(side, offset, 0),
            ]
            if cell == 0 || cell == cells { edge += pair } else { inner += pair }
        }
        let bed = SCNNode()
        bed.addChildNode(planeNode)
        bed.addChildNode(lines(inner, alpha: dark ? 0.35 : 0.5))
        bed.addChildNode(lines(edge, alpha: dark ? 0.8 : 0.9))
        bed.position = Self.vector(
            (model.center.x / Float(step)).rounded() * Float(step), (model.center.y / Float(step)).rounded() * Float(step), model.low.z)
        return bed
    }

    private func lines(_ points: [SCNVector3], alpha: CGFloat) -> SCNNode {
        let geometry = SCNGeometry(
            sources: [SCNGeometrySource(vertices: points)],
            elements: [SCNGeometryElement(indices: (0..<UInt32(points.count)).map { $0 }, primitiveType: .line)])
        let material = Self.flat(dark ? 0x4A4A55 : 0xC9C4BA)
        material.transparency = alpha
        geometry.materials = [material]
        return SCNNode(geometry: geometry)
    }

    // MARK: Dimensions

    func showDimensions(_ show: Bool) {
        if show, dimensions.childNodes.isEmpty { addDimensions() }
        dimensions.isHidden = !show
    }

    private func addDimensions() {
        let (low, high, center, size) = (model.low, model.high, model.center, model.size)
        let tick = gap * 0.35
        let front = low.y - gap
        bar(from: SIMD3(low.x, front, low.z), to: SIMD3(high.x, front, low.z))
        bar(from: SIMD3(low.x, front - tick, low.z), to: SIMD3(low.x, front + tick, low.z))
        bar(from: SIMD3(high.x, front - tick, low.z), to: SIMD3(high.x, front + tick, low.z))
        label(size.x, at: SIMD3(center.x, front, low.z + textHeight * 0.4))

        let side = high.x + gap
        bar(from: SIMD3(side, low.y, low.z), to: SIMD3(side, high.y, low.z))
        bar(from: SIMD3(side - tick, low.y, low.z), to: SIMD3(side + tick, low.y, low.z))
        bar(from: SIMD3(side - tick, high.y, low.z), to: SIMD3(side + tick, high.y, low.z))
        label(size.y, at: SIMD3(side, center.y, low.z + textHeight * 0.4))

        let corner = low.x - gap
        bar(from: SIMD3(corner, front, low.z), to: SIMD3(corner, front, high.z))
        bar(from: SIMD3(corner - tick, front, low.z), to: SIMD3(corner + tick, front, low.z))
        bar(from: SIMD3(corner - tick, front, high.z), to: SIMD3(corner + tick, front, high.z))
        label(size.z, at: SIMD3(corner, front, center.z))
    }

    private var ink: UInt32 { dark ? 0xFF8A55 : 0xD9541A }

    private func bar(from start: SIMD3<Float>, to end: SIMD3<Float>) {
        let thickness = length * 0.004
        let extent = simd_max(simd_abs(end - start), SIMD3(repeating: thickness))
        let box = SCNBox(width: CGFloat(extent.x), height: CGFloat(extent.y), length: CGFloat(extent.z), chamferRadius: 0)
        box.materials = [Self.flat(ink)]
        let node = SCNNode(geometry: box)
        node.position = Self.vector((start + end) / 2)
        node.castsShadow = false
        dimensions.addChildNode(node)
    }

    private func label(_ value: Float, at position: SIMD3<Float>) {
        let text = SCNText(string: "\(ModelSize.number(value)) mm", extrusionDepth: 0)
        text.font = PlatformFont.monospacedDigitSystemFont(ofSize: 10, weight: .semibold)
        text.flatness = 0.2
        let textMaterial = Self.flat(ink)
        textMaterial.readsFromDepthBuffer = false
        text.materials = [textMaterial]
        let textNode = SCNNode(geometry: text)
        let (low, high) = textNode.boundingBox
        textNode.pivot = SCNMatrix4MakeTranslation((low.x + high.x) / 2, (low.y + high.y) / 2, 0)
        let scale = textHeight / 7.3
        textNode.scale = Self.vector(scale, scale, scale)
        textNode.renderingOrder = 11

        // Behind the figures, so that the line under them does not strike them through.
        let pill = SCNPlane(width: CGFloat(Float(high.x - low.x) * scale + textHeight * 0.8), height: CGFloat(textHeight * 1.7))
        pill.cornerRadius = CGFloat(textHeight * 0.85)
        let pillMaterial = Self.flat(dark ? 0x141418 : 0xF1EEE9)
        pillMaterial.readsFromDepthBuffer = false
        pill.materials = [pillMaterial]
        let pillNode = SCNNode(geometry: pill)
        pillNode.position = Self.vector(0, 0, -textHeight * 0.02)
        pillNode.renderingOrder = 10

        let holder = SCNNode()
        holder.position = Self.vector(position)
        holder.constraints = [SCNBillboardConstraint()]
        holder.addChildNode(pillNode)
        holder.addChildNode(textNode)
        for node in [pillNode, textNode] { node.castsShadow = false }
        dimensions.addChildNode(holder)
    }

    // MARK: Building blocks

    private static func flat(_ hex: UInt32, lighting: SCNMaterial.LightingModel = .constant) -> SCNMaterial {
        let material = SCNMaterial()
        material.lightingModel = lighting
        material.diffuse.contents = color(hex)
        material.isDoubleSided = true
        return material
    }

    private static func color(_ hex: UInt32) -> PlatformColor {
        PlatformColor(
            red: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255, blue: CGFloat(hex & 0xFF) / 255, alpha: 1)
    }

    private static func vector(_ x: Float, _ y: Float, _ z: Float) -> SCNVector3 { SCNVector3(x: .init(x), y: .init(y), z: .init(z)) }
    private static func vector(_ v: SIMD3<Float>) -> SCNVector3 { vector(v.x, v.y, v.z) }
}

/// Lengths as the user reads them: « 120 × 40 × 22,5 mm ».
enum ModelSize {
    static func number(_ value: Float, locale: Locale = .current) -> String {
        Double(value).formatted(.number.precision(.fractionLength(0...2)).locale(locale))
    }

    static func text(_ size: SIMD3<Float>, locale: Locale = .current) -> String {
        [size.x, size.y, size.z].map { number($0, locale: locale) }.joined(separator: " × ") + " mm"
    }
}
