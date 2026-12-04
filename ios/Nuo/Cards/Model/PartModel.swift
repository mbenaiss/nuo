import Foundation
import simd

/// A 3D part ready to draw: one vertex per corner and smooth surface, with its normal. Lengths are millimetres and Z
/// points up, as slicers and 3D printers read these files. A class, so that views compare it at no cost.
final class PartModel: Sendable {
    enum Failure: LocalizedError, Equatable {
        case unreadable
        case empty
        case sliced
        case tooDetailed

        var errorDescription: String? {
            switch self {
            case .unreadable: String(localized: "This file is not a valid STL, 3MF or OBJ file.")
            case .empty: String(localized: "This file has no 3D shape.")
            case .sliced: String(localized: "This file is already sliced for the printer: it no longer has a 3D shape to show.")
            case .tooDetailed: String(localized: "This part has too much detail to be shown here.")
            }
        }
    }

    /// What a file holds, before shading.
    struct Triangles {
        /// Three per triangle.
        var corners: [SIMD3<Float>] = []
        /// One 0xRRGGBB colour per triangle, nil where the file gives none; empty when it gives none at all.
        var colors: [UInt32?] = []
    }

    /// The triangles of one colour.
    struct Surface: Sendable, Equatable {
        let color: UInt32?
        let indices: [UInt32]
    }

    static let maxTriangles = 4_000_000

    let positions: [SIMD3<Float>]
    let normals: [SIMD3<Float>]
    let surfaces: [Surface]
    let low: SIMD3<Float>
    let high: SIMD3<Float>

    var size: SIMD3<Float> { high - low }
    var center: SIMD3<Float> { (low + high) / 2 }
    var triangleCount: Int { surfaces.reduce(0) { $0 + $1.indices.count } / 3 }

    /// CPU-bound: call off the main actor. The content tells the format, so that a file with the wrong name opens too.
    convenience init(_ data: Data) throws(Failure) {
        if data.starts(with: ThreeMFFile.signature) {
            try self.init(ThreeMFFile.triangles(data))
        } else if let corners = try STLFile.corners(data) {
            try self.init(Triangles(corners: corners))
        } else {
            try self.init(Triangles(corners: OBJFile.corners(data)))
        }
    }

    init(_ triangles: Triangles) throws(Failure) {
        let corners = triangles.corners
        var welded: [SIMD3<Float>] = []
        var faces: [UInt32] = []
        faces.reserveCapacity(corners.count)
        var colors: [UInt32?] = []
        var known: [SIMD3<Float>: UInt32] = [:]
        known.reserveCapacity(corners.count / 4)
        for start in stride(from: 0, to: corners.count, by: 3) {
            let (a, b, c) = (corners[start], corners[start + 1], corners[start + 2])
            guard simd_length_squared(simd_cross(b - a, c - a)) > 0 else { continue }
            if !triangles.colors.isEmpty { colors.append(triangles.colors[start / 3]) }
            for corner in [a, b, c] {
                if let index = known[corner] {
                    faces.append(index)
                } else {
                    let index = UInt32(welded.count)
                    known[corner] = index
                    welded.append(corner)
                    faces.append(index)
                }
            }
        }
        guard let first = welded.first else { throw .empty }
        low = welded.reduce(first) { simd_min($0, $1) }
        high = welded.reduce(first) { simd_max($0, $1) }
        let indices: [UInt32]
        (positions, normals, indices) = Self.shaded(welded, faces)
        surfaces = Self.surfaces(indices, colors)
    }

    private static func surfaces(_ indices: [UInt32], _ colors: [UInt32?]) -> [Surface] {
        guard let first = colors.first else { return [Surface(color: nil, indices: indices)] }
        guard colors.contains(where: { $0 != first }) else { return [Surface(color: first, indices: indices)] }
        var order: [UInt32?] = []
        var parts: [UInt32?: [UInt32]] = [:]
        for (face, color) in colors.enumerated() {
            if parts[color] == nil { order.append(color) }
            parts[color, default: []].append(contentsOf: indices[face * 3..<face * 3 + 3])
        }
        return order.map { Surface(color: $0, indices: parts[$0] ?? []) }
    }

    // MARK: Shading

    /// Faces that meet at less than 40° share a normal, so a cylinder looks round and a box keeps its edges.
    private static let creaseCosine = cos(Float(40) * .pi / 180)
    /// Above this many faces around one point (the hub of a disc), each face keeps its own normal: comparing them all
    /// two by two would take minutes.
    private static let maxSmoothedFaces = 128

    private static func shaded(_ points: [SIMD3<Float>], _ faces: [UInt32]) -> ([SIMD3<Float>], [SIMD3<Float>], [UInt32]) {
        var areas: [SIMD3<Float>] = []
        areas.reserveCapacity(faces.count / 3)
        var cornersOf = [[Int32]](repeating: [], count: points.count)
        for start in stride(from: 0, to: faces.count, by: 3) {
            let (a, b, c) = (points[Int(faces[start])], points[Int(faces[start + 1])], points[Int(faces[start + 2])])
            areas.append(simd_cross(b - a, c - a))
            for corner in start..<start + 3 { cornersOf[Int(faces[corner])].append(Int32(corner)) }
        }
        let faceNormals = areas.map { simd_normalize($0) }

        var positions: [SIMD3<Float>] = []
        var normals: [SIMD3<Float>] = []
        var indices = [UInt32](repeating: 0, count: faces.count)
        for (point, corners) in zip(points, cornersOf) {
            var shared: [(normal: SIMD3<Float>, index: UInt32)] = []
            for corner in corners {
                let own = faceNormals[Int(corner) / 3]
                var normal = own
                if corners.count <= maxSmoothedFaces {
                    let sum = corners.reduce(SIMD3<Float>.zero) { sum, other in
                        let face = Int(other) / 3
                        return simd_dot(own, faceNormals[face]) >= creaseCosine ? sum + areas[face] : sum
                    }
                    normal = simd_normalize(sum)
                }
                if let match = shared.first(where: { simd_dot($0.normal, normal) > 0.9999 }) {
                    indices[Int(corner)] = match.index
                } else {
                    let index = UInt32(positions.count)
                    positions.append(point)
                    normals.append(normal)
                    shared.append((normal, index))
                    indices[Int(corner)] = index
                }
            }
        }
        return (positions, normals, indices)
    }
}
