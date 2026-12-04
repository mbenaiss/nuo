import Compression
import Foundation

/// The files of a ZIP archive, stored or deflated. Archives in ZIP64 form open too: some 3MF exporters write even small
/// files that way.
struct ZipPackage {
    private struct Entry {
        var method: Int
        var packedSize: Int
        var size: Int
        var offset: Int
    }

    private let bytes: [UInt8]
    private let entries: [String: Entry]

    /// Larger once unpacked, a file would take the memory of the iPhone.
    private static let maxSize = 300 << 20
    private static let unknown = 0xFFFF_FFFF

    init?(_ data: Data) {
        bytes = [UInt8](data)
        guard let entries = Self.directory(Bytes(bytes)) else { return nil }
        self.entries = entries
    }

    /// In lower case: package paths ignore it.
    var paths: some Collection<String> { entries.keys }

    /// Nil when the archive has no such file, or a damaged one.
    func file(_ path: String) -> [UInt8]? {
        let reader = Bytes(bytes)
        guard let entry = entries[Self.key(path)], entry.size <= Self.maxSize,
              reader.number(entry.offset, 4) == 0x0403_4B50,
              let nameLength = reader.number(entry.offset + 26, 2), let extraLength = reader.number(entry.offset + 28, 2)
        else { return nil }
        let start = entry.offset + 30 + nameLength + extraLength
        guard entry.packedSize <= bytes.count - start else { return nil }
        let packed = bytes[start..<start + entry.packedSize]
        switch entry.method {
        case 0: return Array(packed)
        case 8: return Self.inflate(packed, size: entry.size)
        default: return nil
        }
    }

    private static func inflate(_ packed: ArraySlice<UInt8>, size: Int) -> [UInt8]? {
        guard size > 0, !packed.isEmpty else { return size == 0 ? [] : nil }
        let file = [UInt8](unsafeUninitializedCapacity: size) { output, count in
            count = packed.withUnsafeBufferPointer { input in
                compression_decode_buffer(output.baseAddress!, size, input.baseAddress!, input.count, nil, COMPRESSION_ZLIB)
            }
        }
        return file.count == size ? file : nil
    }

    private static func key(_ path: String) -> String {
        String(path.drop { $0 == "/" }).lowercased()
    }

    // MARK: Directory

    private static func directory(_ bytes: Bytes) -> [String: Entry]? {
        // A comment of up to 64 KB may follow the record that ends the archive.
        guard let end = stride(from: bytes.count - 22, through: max(0, bytes.count - 22 - 0xFFFF), by: -1)
            .first(where: { bytes.number($0, 4) == 0x0605_4B50 }),
            var count = bytes.number(end + 10, 2), var offset = bytes.number(end + 16, 4) else { return nil }
        if bytes.number(end - 20, 4) == 0x0706_4B50 {
            guard let record = bytes.number(end - 12, 8), bytes.number(record, 4) == 0x0606_4B50,
                  let longCount = bytes.number(record + 32, 8), let longOffset = bytes.number(record + 48, 8) else { return nil }
            (count, offset) = (longCount, longOffset)
        }
        guard count <= bytes.count / 46 else { return nil }
        var entries: [String: Entry] = [:]
        for _ in 0..<count {
            guard bytes.number(offset, 4) == 0x0201_4B50,
                  let method = bytes.number(offset + 10, 2), let packedSize = bytes.number(offset + 20, 4), let size = bytes.number(offset + 24, 4),
                  let nameLength = bytes.number(offset + 28, 2), let extraLength = bytes.number(offset + 30, 2), let commentLength = bytes.number(offset + 32, 2),
                  let start = bytes.number(offset + 42, 4), let name = bytes.text(offset + 46, nameLength) else { return nil }
            var entry = Entry(method: method, packedSize: packedSize, size: size, offset: start)
            let extra = offset + 46 + nameLength
            guard readLongSizes(bytes, extra..<extra + extraLength, &entry) else { return nil }
            entries[key(name)] = entry
            offset = extra + extraLength + commentLength
        }
        return entries
    }

    /// ZIP64 keeps the sizes that are marked unknown in an extra field, in a fixed order.
    private static func readLongSizes(_ bytes: Bytes, _ extra: Range<Int>, _ entry: inout Entry) -> Bool {
        var at = extra.lowerBound
        while at + 4 <= extra.upperBound, let id = bytes.number(at, 2), let length = bytes.number(at + 2, 2) {
            if id == 1 {
                var next = at + 4
                for field in [\Entry.size, \.packedSize, \.offset] where entry[keyPath: field] == unknown {
                    guard next + 8 <= at + 4 + length, let value = bytes.number(next, 8) else { return false }
                    entry[keyPath: field] = value
                    next += 8
                }
            }
            at += 4 + length
        }
        return ![entry.size, entry.packedSize, entry.offset].contains(unknown)
    }

    /// Little-endian numbers, nil past the end of the file.
    private struct Bytes {
        private let bytes: [UInt8]

        init(_ bytes: [UInt8]) { self.bytes = bytes }

        var count: Int { bytes.count }

        func number(_ start: Int, _ length: Int) -> Int? {
            guard start >= 0, start <= bytes.count - length else { return nil }
            let value = bytes[start..<start + length].reversed().reduce(UInt64(0)) { $0 << 8 | UInt64($1) }
            // Far beyond any file: additions on it must not overflow.
            return value < 1 << 48 ? Int(value) : nil
        }

        func text(_ start: Int, _ length: Int) -> String? {
            guard start <= bytes.count - length else { return nil }
            return String(decoding: bytes[start..<start + length], as: UTF8.self)
        }
    }
}
