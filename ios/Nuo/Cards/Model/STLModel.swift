import Foundation
import simd

/// The triangles of an STL file, ready to draw: one vertex per corner and smooth surface, with its normal. Lengths are
/// millimetres and Z points up, as slicers and 3D printers read the format. A class, so that views compare it at no cost.
final class STLModel: Sendable {
    enum Failure: LocalizedError, Equatable {
        case unreadable
        case empty

        var errorDescription: String? {
            switch self {
            case .unreadable: String(localized: "This file is not a valid STL file.")
            case .empty: String(localized: "This STL file has no shape.")
            }
        }
    }

    let positions: [SIMD3<Float>]
    let normals: [SIMD3<Float>]
    let indices: [UInt32]
    let low: SIMD3<Float>
    let high: SIMD3<Float>

    var size: SIMD3<Float> { high - low }
    var center: SIMD3<Float> { (low + high) / 2 }
    var triangleCount: Int { indices.count / 3 }

    /// CPU-bound: call off the main actor.
    init(_ data: Data) throws(Failure) {
        let corners = try Self.corners(data)
        var welded: [SIMD3<Float>] = []
        var faces: [UInt32] = []
        faces.reserveCapacity(corners.count)
        var known: [SIMD3<Float>: UInt32] = [:]
        known.reserveCapacity(corners.count / 4)
        for start in stride(from: 0, to: corners.count, by: 3) {
            let (a, b, c) = (corners[start], corners[start + 1], corners[start + 2])
            guard simd_length_squared(simd_cross(b - a, c - a)) > 0 else { continue }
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
        (positions, normals, indices) = Self.shaded(welded, faces)
    }

    // MARK: Reading

    private static let headerSize = 80
    private static let facetSize = 50

    /// Three corners per triangle. Many binary files start with `solid` too: the length tells the two formats apart.
    private static func corners(_ data: Data) throws(Failure) -> [SIMD3<Float>] {
        let declared = data.count >= headerSize + 4
            ? data.withUnsafeBytes { Int(UInt32(littleEndian: $0.loadUnaligned(fromByteOffset: headerSize, as: UInt32.self))) }
            : 0
        let expected = headerSize + 4 + declared * facetSize
        if data.count >= headerSize + 4, data.count == expected { return try binary(data, count: declared) }
        if let text = try ascii(data) { return text }
        // Some exporters leave bytes after the last triangle.
        guard declared > 0, data.count > expected else { throw .unreadable }
        return try binary(data, count: declared)
    }

    private static func binary(_ data: Data, count: Int) throws(Failure) -> [SIMD3<Float>] {
        var corners: [SIMD3<Float>] = []
        corners.reserveCapacity(count * 3)
        let finite = data.withUnsafeBytes { raw in
            for facet in 0..<count {
                // The normal comes first; it is often zero, so it is computed again from the corners.
                let start = headerSize + 4 + facet * facetSize + 12
                for corner in 0..<3 {
                    func value(_ axis: Int) -> Float {
                        Float(bitPattern: UInt32(littleEndian: raw.loadUnaligned(fromByteOffset: start + corner * 12 + axis * 4, as: UInt32.self)))
                    }
                    let point = SIMD3(value(0), value(1), value(2))
                    guard point.x.isFinite, point.y.isFinite, point.z.isFinite else { return false }
                    corners.append(point)
                }
            }
            return true
        }
        guard finite else { throw .unreadable }
        return corners
    }

    /// Nil when the file is not text.
    private static func ascii(_ data: Data) throws(Failure) -> [SIMD3<Float>]? {
        guard data.prefix(512).drop(while: isSpace).prefix(5).elementsEqual("solid".utf8) else { return nil }
        let words = data.split(whereSeparator: isSpace).lazy.map { String(decoding: $0, as: UTF8.self) }
        var iterator = words.makeIterator()
        var corners: [SIMD3<Float>] = []
        var facets = 0
        while let word = iterator.next() {
            switch word.lowercased() {
            case "facet":
                facets += 1
            case "vertex":
                guard let x = iterator.next().flatMap(Float.init), let y = iterator.next().flatMap(Float.init), let z = iterator.next().flatMap(Float.init),
                      x.isFinite, y.isFinite, z.isFinite else { throw .unreadable }
                corners.append(SIMD3(x, y, z))
            default:
                break
            }
        }
        guard facets > 0 else { return nil }
        guard corners.count == facets * 3 else { throw .unreadable }
        return corners
    }

    private static func isSpace(_ byte: UInt8) -> Bool { byte == 0x20 || (0x09...0x0D).contains(byte) }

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
