import Foundation
import simd

/// STL, binary or written as text: triangles and nothing else.
enum STLFile {
    private static let headerSize = 80
    private static let facetSize = 50

    /// Three corners per triangle, or nil when the data is not STL. Many binary files start with `solid` too: the length
    /// tells the two formats apart.
    static func corners(_ data: Data) throws(PartModel.Failure) -> [SIMD3<Float>]? {
        let declared = data.count >= headerSize + 4
            ? data.withUnsafeBytes { Int(UInt32(littleEndian: $0.loadUnaligned(fromByteOffset: headerSize, as: UInt32.self))) }
            : 0
        let expected = headerSize + 4 + declared * facetSize
        if data.count >= headerSize + 4, data.count == expected { return try binary(data, count: declared) }
        if let text = try ascii(data) { return text }
        // Some exporters leave bytes after the last triangle.
        guard declared > 0, data.count > expected else { return nil }
        return try binary(data, count: declared)
    }

    private static func binary(_ data: Data, count: Int) throws(PartModel.Failure) -> [SIMD3<Float>] {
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
    private static func ascii(_ data: Data) throws(PartModel.Failure) -> [SIMD3<Float>]? {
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
}
