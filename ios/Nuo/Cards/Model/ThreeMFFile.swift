import Foundation
import simd

/// 3MF, the format of slicers: a ZIP package of shapes placed on the bed, with the colours of its materials or, in a
/// Bambu Studio or OrcaSlicer project, of its filaments.
enum ThreeMFFile {
    static let signature: [UInt8] = [0x50, 0x4B, 0x03, 0x04]

    static func triangles(_ data: Data) throws(PartModel.Failure) -> PartModel.Triangles {
        guard let package = ZipPackage(data) else { throw .unreadable }
        var reader = ThreeMFReader(package)
        let triangles = try reader.read()
        // A `.gcode.3mf` sent to the printer keeps the toolpaths only.
        if triangles.corners.isEmpty, package.paths.contains(where: { $0.hasSuffix(".gcode") }) { throw .sliced }
        return triangles
    }
}

private enum Tint: Equatable {
    /// The colour of the object.
    case inherited
    case filament(Int)
    case color(UInt32)
}

private struct Placement {
    var object: Int
    /// The file of the package that has the object, when it is another one.
    var path: String?
    var transform = matrix_identity_float4x4
}

private struct Solid {
    var vertices: [SIMD3<Float>] = []
    var faces: [SIMD3<UInt32>] = []
    /// One per face, or none when all the faces have the colour of the object.
    var tints: [Tint] = []
    var color: UInt32?
    var components: [Placement] = []
}

/// One `.model` file of the package, in millimetres.
private struct Shapes {
    var solids: [Int: Solid] = [:]
    var order: [Int] = []
    var items: [Placement] = []
}

private struct ThreeMFReader {
    private let package: ZipPackage
    private let project: SlicerProject
    private var files: [String: Shapes] = [:]
    private var result = PartModel.Triangles()
    /// Components of components multiply fast, even without a triangle.
    private var placed = 0
    private static let maxPlaced = 100_000

    init(_ package: ZipPackage) {
        self.package = package
        project = SlicerProject(package)
    }

    mutating func read() throws(PartModel.Failure) -> PartModel.Triangles {
        let root = rootPath()
        let shapes = try load(root)
        var items = shapes.items
        if items.isEmpty {
            let used = Set(shapes.solids.values.flatMap { $0.components.map(\.object) })
            items = shapes.order.filter { !used.contains($0) }.map { Placement(object: $0) }
        }
        for item in items {
            let path = item.path ?? root
            let components = try load(path).solids[item.object]?.components ?? []
            let settings = project.settings(object: item.object, components: components.map(\.object))
            try add(item, in: path, parent: matrix_identity_float4x4, color: project.color(settings?.filament ?? 1), settings: settings, depth: 0)
        }
        if !result.colors.contains(where: { $0 != nil }) { result.colors = [] }
        return result
    }

    private func rootPath() -> String {
        var path = "3D/3dmodel.model"
        guard let file = package.file("_rels/.rels") else { return path }
        file.withUnsafeBufferPointer { bytes in
            var markup = MarkupReader(bytes)
            while let tag = try? markup.next() {
                if tag == .open, markup.isNamed("Relationship"), markup.text("Type")?.hasSuffix("/3dmodel") == true, let target = markup.text("Target") { path = target }
            }
        }
        return path
    }

    private mutating func load(_ path: String) throws(PartModel.Failure) -> Shapes {
        if let known = files[path] { return known }
        guard let file = package.file(path) else { throw .unreadable }
        let shapes = try file.withUnsafeBufferPointer { bytes throws(PartModel.Failure) in try Self.shapes(MarkupReader(bytes)) }
        files[path] = shapes
        return shapes
    }

    private mutating func add(
        _ placement: Placement, in path: String, parent: simd_float4x4, color: UInt32?, settings: SlicerProject.Settings?, depth: Int
    ) throws(PartModel.Failure) {
        // Deeper, the components go round in circles.
        guard depth < 16, let solid = try load(path).solids[placement.object] else { throw .unreadable }
        let transform = parent * placement.transform
        let color = solid.color ?? color
        placed += 1
        guard placed <= Self.maxPlaced, result.corners.count / 3 + solid.faces.count <= PartModel.maxTriangles else { throw .tooDetailed }
        let vertices = solid.vertices.map { vertex in
            let moved = transform * SIMD4(vertex, 1)
            return SIMD3(moved.x, moved.y, moved.z)
        }
        // A mirrored shape turns its faces inside out.
        let mirrored = simd_determinant(transform) < 0
        for (index, face) in solid.faces.enumerated() {
            result.corners.append(vertices[Int(face.x)])
            result.corners.append(vertices[Int(mirrored ? face.z : face.y)])
            result.corners.append(vertices[Int(mirrored ? face.y : face.z)])
            switch solid.tints.isEmpty ? .inherited : solid.tints[index] {
            case .inherited: result.colors.append(color)
            case let .filament(number): result.colors.append(project.color(number) ?? color)
            case let .color(own): result.colors.append(own)
            }
        }
        for (index, component) in solid.components.enumerated() {
            let part = settings?.part(index, of: solid.components.count)
            // Modifiers, support blockers and negative volumes are settings, not plastic.
            if part?.isPrinted == false { continue }
            try add(
                component, in: component.path ?? path, parent: transform,
                color: part?.filament.flatMap(project.color) ?? color, settings: nil, depth: depth + 1)
        }
    }

    // MARK: Reading a `.model` file

    private static let unitLengths: [String: Float] = [
        "micron": 0.001, "millimeter": 1, "centimeter": 10, "inch": 25.4, "foot": 304.8, "meter": 1000,
    ]

    private static func shapes(_ source: MarkupReader) throws(PartModel.Failure) -> Shapes {
        var markup = source
        var shapes = Shapes()
        var unit: Float = 1
        var palettes: [Int: [UInt32?]] = [:]
        var palette: Int?
        var solid: (id: Int, palette: Int?, value: Solid)?
        while let tag = try markup.next() {
            if tag == .close {
                if markup.isNamed("object"), let done = solid {
                    if shapes.solids.updateValue(done.value, forKey: done.id) == nil { shapes.order.append(done.id) }
                    solid = nil
                }
            } else if markup.isNamed("vertex") {
                guard let x = markup.number("x"), let y = markup.number("y"), let z = markup.number("z") else { throw .unreadable }
                solid?.value.vertices.append(SIMD3(x, y, z) * unit)
            } else if markup.isNamed("triangle") {
                guard let a = markup.integer("v1"), let b = markup.integer("v2"), let c = markup.integer("v3"),
                      let count = solid?.value.vertices.count, min(a, b, c) >= 0, max(a, b, c) < count else { throw .unreadable }
                let tint = tint(markup, palettes, solid?.palette)
                solid?.value.add(SIMD3(UInt32(a), UInt32(b), UInt32(c)), tint)
            } else if markup.isNamed("model") {
                guard let length = unitLengths[markup.text("unit") ?? "millimeter"] else { throw .unreadable }
                unit = length
            } else if markup.isNamed("object") {
                guard let id = markup.integer("id") else { throw .unreadable }
                let group = markup.integer("pid")
                solid = (id, group, Solid(color: color(palettes, group, markup.integer("pindex") ?? 0)))
            } else if markup.isNamed("component") {
                try solid?.value.components.append(placement(markup, unit))
            } else if markup.isNamed("item") {
                try shapes.items.append(placement(markup, unit))
            } else if markup.isNamed("basematerials") || markup.isNamed("colorgroup") {
                palette = markup.integer("id")
            } else if markup.isNamed("base") || markup.isNamed("color"), let palette {
                palettes[palette, default: []].append((markup.text("displaycolor") ?? markup.text("color")).flatMap(UInt32.init(hexColor:)))
            }
        }
        return shapes
    }

    private static func placement(_ markup: MarkupReader, _ unit: Float) throws(PartModel.Failure) -> Placement {
        guard let object = markup.integer("objectid") else { throw .unreadable }
        var placement = Placement(object: object, path: markup.text("path"))
        if let text = markup.text("transform") {
            let values = text.split(whereSeparator: \.isWhitespace).compactMap { Float($0) }
            guard values.count == 12, values.allSatisfy(\.isFinite) else { throw .unreadable }
            placement.transform = simd_float4x4(
                SIMD4(values[0], values[1], values[2], 0), SIMD4(values[3], values[4], values[5], 0),
                SIMD4(values[6], values[7], values[8], 0), SIMD4(SIMD3(values[9], values[10], values[11]) * unit, 1))
        }
        return placement
    }

    private static func tint(_ markup: MarkupReader, _ palettes: [Int: [UInt32?]], _ palette: Int?) -> Tint {
        if let painting = markup.characters("paint_color") ?? markup.characters("mmu_segmentation") {
            return paintedFilament(painting).map(Tint.filament) ?? .inherited
        }
        guard let index = markup.integer("p1") else { return .inherited }
        return color(palettes, markup.integer("pid") ?? palette, index).map(Tint.color) ?? .inherited
    }

    private static func color(_ palettes: [Int: [UInt32?]], _ palette: Int?, _ index: Int) -> UInt32? {
        guard let colors = palette.flatMap({ palettes[$0] }), colors.indices.contains(index) else { return nil }
        return colors[index]
    }

    /// The filament that covers most of a painted triangle, nil for the object's own. Slicers cut the triangle in two,
    /// three or four, again and again, and write one hexadecimal digit per piece, last piece first: its two low bits count
    /// the cuts, and the two others, on a piece that is not cut, give the filament (from the third on, in the next digit).
    private static func paintedFilament(_ text: Slice<UnsafeBufferPointer<UInt8>>) -> Int? {
        var digits = text.reversed().makeIterator()
        func digit() -> Int? { digits.next().flatMap { Character(Unicode.Scalar($0)).hexDigitValue } }
        var shares: [Int: Double] = [:]
        func visit(_ share: Double, _ depth: Int) {
            guard depth < 32, let code = digit() else { return }
            let cuts = code & 3
            if cuts > 0 {
                for _ in 0...cuts { visit(share / Double(cuts + 1), depth + 1) }
            } else {
                shares[code >> 2 == 3 ? 3 + (digit() ?? 0) : code >> 2, default: 0] += share
            }
        }
        visit(1, 0)
        guard let most = shares.max(by: { ($0.value, $1.key) < ($1.value, $0.key) }), most.key > 0 else { return nil }
        return most.key
    }
}

private extension Solid {
    mutating func add(_ face: SIMD3<UInt32>, _ tint: Tint) {
        if tint != .inherited, tints.isEmpty { tints = Array(repeating: .inherited, count: faces.count) }
        faces.append(face)
        if tint != .inherited || !tints.isEmpty { tints.append(tint) }
    }
}

/// What Bambu Studio and OrcaSlicer keep beside the shapes: the filament of each object and of its parts, and the colour
/// of each filament. Empty for the 3MF files of other programs.
private struct SlicerProject {
    struct Part {
        var id: Int?
        var isPrinted: Bool
        var filament: Int?
    }

    struct Settings {
        var filament: Int?
        var parts: [Part] = []

        /// The parts are listed in the order of the components.
        func part(_ index: Int, of count: Int) -> Part? { parts.count == count ? parts[index] : nil }
    }

    private var objects: [Int: Settings] = [:]
    private var colors: [UInt32?] = []

    init(_ package: ZipPackage) {
        guard let file = package.file("Metadata/model_settings.config") else { return }
        file.withUnsafeBufferPointer { read(MarkupReader($0)) }
        guard let file = package.file("Metadata/project_settings.config"),
              let settings = try? JSONSerialization.jsonObject(with: Data(file)) as? [String: Any] else { return }
        colors = (settings["filament_colour"] as? [String] ?? []).map(UInt32.init(hexColor:))
    }

    /// Filaments are counted from 1.
    func color(_ filament: Int) -> UInt32? { colors.indices.contains(filament - 1) ? colors[filament - 1] : nil }

    /// A copy of an object may have a number of its own, and the same components.
    func settings(object: Int, components: [Int]) -> Settings? {
        objects[object] ?? objects.values.first { !components.isEmpty && $0.parts.map(\.id) == components }
    }

    private mutating func read(_ source: MarkupReader) {
        var markup = source
        var object: (id: Int, settings: Settings)?
        var part: Part?
        while let tag = try? markup.next() {
            switch tag {
            case .open where markup.isNamed("object"):
                object = markup.integer("id").map { ($0, Settings()) }
            case .open where markup.isNamed("part"):
                part = Part(id: markup.integer("id"), isPrinted: ["", "normal_part"].contains(markup.text("subtype") ?? ""))
            case .open where markup.isNamed("metadata") && markup.text("key") == "extruder":
                // 0 stands for the filament of the object.
                guard let filament = markup.integer("value"), filament > 0 else { break }
                if part != nil { part?.filament = filament } else { object?.settings.filament = filament }
            case .close where markup.isNamed("part"):
                if let part { object?.settings.parts.append(part) }
                part = nil
            case .close where markup.isNamed("object"):
                if let object { objects[object.id] = object.settings }
                object = nil
            default:
                break
            }
        }
    }
}

private extension UInt32 {
    /// `#RRGGBB` or `#RRGGBBAA`: parts are drawn opaque.
    init?(hexColor text: String) {
        let digits = text.drop { $0 == "#" }
        guard digits.count == 6 || digits.count == 8, let value = UInt32(digits.prefix(6), radix: 16) else { return nil }
        self = value
    }
}
