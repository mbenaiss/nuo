import Foundation

/// Reads the tags of an XML file one after the other, without their text. `XMLParser` takes seconds on the hundreds of
/// thousands of vertices of a 3MF file.
struct MarkupReader {
    enum Tag { case open, close }

    private let bytes: UnsafeBufferPointer<UInt8>
    private var at = 0
    private var name = 0..<0
    private var attributes: [(name: Range<Int>, value: Range<Int>)] = []
    /// `<a/>` is read as `<a></a>`.
    private var closesNext = false

    init(_ bytes: UnsafeBufferPointer<UInt8>) { self.bytes = bytes }

    /// Nil at the end of the file.
    mutating func next() throws(PartModel.Failure) -> Tag? {
        if closesNext {
            closesNext = false
            return .close
        }
        while let start = index(of: "<", from: at) {
            at = start + 1
            if skip("!--", to: "-->") || skip("![CDATA[", to: "]]>") || skip("?", to: "?>") || skip("!", to: ">") { continue }
            let closes = at < bytes.count && bytes[at] == UInt8(ascii: "/")
            if closes { at += 1 }
            name = word()
            guard !name.isEmpty else { throw .unreadable }
            try readAttributes()
            return closes ? .close : .open
        }
        return nil
    }

    private mutating func readAttributes() throws(PartModel.Failure) {
        attributes.removeAll(keepingCapacity: true)
        while true {
            while at < bytes.count, isSpace(bytes[at]) { at += 1 }
            guard at < bytes.count else { throw .unreadable }
            if bytes[at] == UInt8(ascii: ">") {
                at += 1
                return
            }
            if bytes[at] == UInt8(ascii: "/"), at + 1 < bytes.count, bytes[at + 1] == UInt8(ascii: ">") {
                at += 2
                closesNext = true
                return
            }
            let name = word()
            while at < bytes.count, isSpace(bytes[at]) || bytes[at] == UInt8(ascii: "=") { at += 1 }
            guard !name.isEmpty, at < bytes.count, bytes[at] == UInt8(ascii: "\"") || bytes[at] == UInt8(ascii: "'"),
                  let end = bytes[(at + 1)...].firstIndex(of: bytes[at]) else { throw .unreadable }
            attributes.append((name, at + 1..<end))
            at = end + 1
        }
    }

    // MARK: The tag just read

    /// Names are compared without their namespace prefix, which each exporter chooses.
    func isNamed(_ expected: StaticString) -> Bool { matches(name, expected) }

    func text(_ attribute: StaticString) -> String? {
        guard let value = value(attribute) else { return nil }
        let text = String(decoding: bytes[value], as: UTF8.self)
        guard text.contains("&") else { return text }
        return [("&lt;", "<"), ("&gt;", ">"), ("&quot;", "\""), ("&apos;", "'"), ("&amp;", "&")]
            .reduce(text) { $0.replacingOccurrences(of: $1.0, with: $1.1) }
    }

    func number(_ attribute: StaticString) -> Float? { value(attribute).flatMap(bytes.number) }
    func integer(_ attribute: StaticString) -> Int? { value(attribute).flatMap(bytes.integer) }
    func characters(_ attribute: StaticString) -> Slice<UnsafeBufferPointer<UInt8>>? { value(attribute).map { bytes[$0] } }

    private func value(_ attribute: StaticString) -> Range<Int>? {
        for candidate in attributes where matches(candidate.name, attribute) { return candidate.value }
        return nil
    }

    private func matches(_ range: Range<Int>, _ expected: StaticString) -> Bool {
        let length = expected.utf8CodeUnitCount
        guard range.count >= length, let base = bytes.baseAddress else { return false }
        let start = range.upperBound - length
        return memcmp(base + start, expected.utf8Start, length) == 0 && (start == range.lowerBound || bytes[start - 1] == UInt8(ascii: ":"))
    }

    // MARK: Moving

    private func index(of character: Unicode.Scalar, from start: Int) -> Int? {
        guard start < bytes.count, let base = bytes.baseAddress,
              let found = memchr(base + start, Int32(character.value), bytes.count - start) else { return nil }
        return found.assumingMemoryBound(to: UInt8.self) - UnsafeMutablePointer(mutating: base)
    }

    /// An unfinished comment runs to the end of the file.
    private mutating func skip(_ opening: StaticString, to closing: StaticString) -> Bool {
        guard starts(with: opening, at) else { return false }
        at += opening.utf8CodeUnitCount
        while at < bytes.count, !starts(with: closing, at) { at += 1 }
        at += closing.utf8CodeUnitCount
        return true
    }

    private func starts(with text: StaticString, _ position: Int) -> Bool {
        guard position <= bytes.count - text.utf8CodeUnitCount, let base = bytes.baseAddress else { return false }
        return memcmp(base + position, text.utf8Start, text.utf8CodeUnitCount) == 0
    }

    private mutating func word() -> Range<Int> {
        let start = at
        while at < bytes.count, !isSpace(bytes[at]), bytes[at] != UInt8(ascii: "="), bytes[at] != UInt8(ascii: ">"), bytes[at] != UInt8(ascii: "/") { at += 1 }
        return start..<at
    }

    private func isSpace(_ byte: UInt8) -> Bool { byte == 0x20 || (0x09...0x0D).contains(byte) }
}
