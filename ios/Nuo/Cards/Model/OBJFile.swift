import Foundation
import simd

/// Wavefront OBJ: vertices, then faces that name them by number. Its colours are in another file, so there are none.
enum OBJFile {
    /// Three corners per triangle.
    static func corners(_ data: Data) throws(PartModel.Failure) -> [SIMD3<Float>] {
        // The zero ends the last number.
        let bytes = [UInt8](data) + [0]
        return try bytes.withUnsafeBufferPointer { bytes throws(PartModel.Failure) in try read(bytes) }
    }

    private static func read(_ bytes: UnsafeBufferPointer<UInt8>) throws(PartModel.Failure) -> [SIMD3<Float>] {
        var vertices: [SIMD3<Float>] = []
        var corners: [SIMD3<Float>] = []
        var words: [Range<Int>] = []
        var line = 0
        while line < bytes.count - 1 {
            var end = line
            while end < bytes.count - 1, bytes[end] != 0x0A { end += 1 }
            defer { line = end + 1 }
            split(bytes, line..<end, into: &words)
            guard let keyword = words.first, keyword.count == 1 else { continue }
            if bytes[keyword.lowerBound] == UInt8(ascii: "v") {
                guard words.count >= 4, let x = bytes.number(words[1]), let y = bytes.number(words[2]), let z = bytes.number(words[3])
                else { throw .unreadable }
                vertices.append(SIMD3(x, y, z))
            } else if bytes[keyword.lowerBound] == UInt8(ascii: "f") {
                guard words.count >= 4 else { throw .unreadable }
                let first = try vertex(bytes, words[1], vertices)
                var previous = try vertex(bytes, words[2], vertices)
                for word in words[3...] {
                    let next = try vertex(bytes, word, vertices)
                    corners += [first, previous, next]
                    previous = next
                }
                guard corners.count <= PartModel.maxTriangles * 3 else { throw .tooDetailed }
            }
        }
        guard !vertices.isEmpty else { throw .unreadable }
        return corners
    }

    private static func split(_ bytes: UnsafeBufferPointer<UInt8>, _ line: Range<Int>, into words: inout [Range<Int>]) {
        words.removeAll(keepingCapacity: true)
        var start: Int?
        for index in line {
            let isSpace = bytes[index] == 0x20 || bytes[index] == 0x09 || bytes[index] == 0x0D
            if isSpace, let from = start {
                words.append(from..<index)
                start = nil
            } else if !isSpace, start == nil {
                start = index
            }
        }
        if let start { words.append(start..<line.upperBound) }
    }

    /// `12`, `12/3/7` or `12//7`, counted from 1, or from the last vertex when negative.
    private static func vertex(_ bytes: UnsafeBufferPointer<UInt8>, _ word: Range<Int>, _ vertices: [SIMD3<Float>]) throws(PartModel.Failure) -> SIMD3<Float> {
        let end = word.first { bytes[$0] == UInt8(ascii: "/") } ?? word.upperBound
        guard let number = bytes.integer(word.lowerBound..<end) else { throw .unreadable }
        let index = number > 0 ? number - 1 : vertices.count + number
        guard number != 0, vertices.indices.contains(index) else { throw .unreadable }
        return vertices[index]
    }
}

/// Numbers read where they are: making a string of each one takes most of the time on a large file.
extension UnsafeBufferPointer<UInt8> {
    /// The byte after `range` must exist and not belong to a number.
    func number(_ range: Range<Int>) -> Float? {
        guard !range.isEmpty, let baseAddress else { return nil }
        return UnsafeRawPointer(baseAddress + range.lowerBound).withMemoryRebound(to: CChar.self, capacity: range.count + 1) { start in
            var end: UnsafeMutablePointer<CChar>?
            // An app never leaves the C locale unless it asks to: the decimals follow a dot in every language.
            let value = strtof(start, &end)
            guard let end, UnsafePointer(end) == start + range.count, value.isFinite else { return nil }
            return value
        }
    }

    func integer(_ range: Range<Int>) -> Int? {
        var digits = range
        let isNegative = digits.first.map { self[$0] == UInt8(ascii: "-") } ?? false
        if isNegative { digits = digits.dropFirst() }
        guard !digits.isEmpty, digits.count <= 12 else { return nil }
        var value = 0
        for index in digits {
            guard (UInt8(ascii: "0")...UInt8(ascii: "9")).contains(self[index]) else { return nil }
            value = value * 10 + Int(self[index] - UInt8(ascii: "0"))
        }
        return isNegative ? -value : value
    }
}
