import Foundation

/// One record of an NFC tag, as a bot writes or reads it (`nfc_write`, `nfc_read`).
enum NFCRecord: Equatable, Sendable {
    case url(String)
    case text(String, language: String)
    case mime(type: String, value: String)
    /// A record Nuo does not decode: only its type and size are said.
    case other(type: String, bytes: Int)

    /// What the reader sheet shows before the tag is written.
    var summary: String {
        switch self {
        case let .url(link): link
        case let .text(text, _): text
        case let .mime(type, _): type
        case let .other(type, _): type
        }
    }

    var json: JSONValue {
        switch self {
        case let .url(link): .object(["type": .string("url"), "value": .string(link)])
        case let .text(text, language): .fields(["type": .string("text"), "value": .string(text), "language": language.isEmpty ? nil : .string(language)])
        case let .mime(type, value): .object(["type": .string("mime"), "mime_type": .string(type), "value": .string(value)])
        case let .other(type, bytes): .object(["type": .string("other"), "name": .string(type), "bytes": .number(Double(bytes))])
        }
    }
}

/// An NDEF record as the tag holds it: type name format, type, payload.
struct NDEFRecord: Equatable, Sendable {
    static let empty: UInt8 = 0
    static let wellKnown: UInt8 = 1
    static let media: UInt8 = 2

    var format: UInt8
    var type: Data
    var payload: Data
}

/// NDEF encoding (NFC Forum RTD Text and URI), without CoreNFC: the Mac tests run it.
enum NFCRecordCodec {
    static let maxRecords = 8

    /// The URI record's one-byte abbreviations, in their order; 0 stands for none.
    private static let prefixes = [
        "", "http://www.", "https://www.", "http://", "https://", "tel:", "mailto:", "ftp://anonymous:anonymous@", "ftp://ftp.",
        "ftps://", "sftp://", "smb://", "nfs://", "ftp://", "dav://", "news:", "telnet://", "imap:", "rtsp://", "urn:", "pop:",
        "sip:", "sips:", "tftp:", "btspp://", "btl2cap://", "btgoep://", "tcpobex://", "irdaobex://", "file://", "urn:epc:id:",
        "urn:epc:tag:", "urn:epc:pat:", "urn:epc:raw:", "urn:epc:", "urn:nfc:",
    ]

    // MARK: What the bot asks

    static func parse(_ args: DeviceToolArgs) throws -> [NFCRecord] {
        guard case let .array(items) = args.raw["records"], !items.isEmpty else { throw DeviceToolError("Donne records : au moins un enregistrement à écrire.") }
        guard items.count <= maxRecords else { throw DeviceToolError("\(maxRecords) enregistrements au plus.") }
        return try items.map { item in
            guard case let .object(raw) = item else { throw DeviceToolError("Chaque enregistrement est un objet {type, value}.") }
            return try parse(record: DeviceToolArgs(raw))
        }
    }

    private static func parse(record: DeviceToolArgs) throws -> NFCRecord {
        guard let value = record.string("value") else { throw DeviceToolError("Un enregistrement n'a pas de value.") }
        switch record.string("type") {
        case "url":
            guard let url = URL(string: value), let scheme = url.scheme, !scheme.isEmpty, value.count > scheme.count + 1 else {
                throw DeviceToolError("Lien invalide « \(value) » : donne-le complet, par exemple https://example.com ou tel:+33142685300.")
            }
            return .url(url.absoluteString)
        case "text":
            let language = record.string("language") ?? "en"
            guard language.wholeMatch(of: /[A-Za-z0-9-]{1,35}/) != nil else { throw DeviceToolError("Langue invalide « \(language) » : utilise un code comme fr ou en-GB.") }
            return .text(value, language: language)
        case "mime":
            guard let type = record.string("mime_type"), type.wholeMatch(of: /[A-Za-z0-9.+-]+\/[A-Za-z0-9.+-]+/) != nil, type.utf8.count <= 255 else {
                throw DeviceToolError("Donne mime_type, par exemple text/vcard.")
            }
            return .mime(type: type.lowercased(), value: value)
        default:
            throw DeviceToolError("type vaut url, text ou mime.")
        }
    }

    // MARK: NDEF

    static func encode(_ record: NFCRecord) -> NDEFRecord? {
        switch record {
        case let .url(link):
            let code = prefixes.indices.dropFirst().filter { link.hasPrefix(prefixes[$0]) }.max { prefixes[$0].count < prefixes[$1].count } ?? 0
            return NDEFRecord(format: NDEFRecord.wellKnown, type: Data("U".utf8), payload: Data([UInt8(code)]) + Data(link.dropFirst(prefixes[code].count).utf8))
        case let .text(text, language):
            return NDEFRecord(format: NDEFRecord.wellKnown, type: Data("T".utf8), payload: Data([UInt8(language.utf8.count)]) + Data(language.utf8) + Data(text.utf8))
        case let .mime(type, value):
            return NDEFRecord(format: NDEFRecord.media, type: Data(type.utf8), payload: Data(value.utf8))
        case .other:
            return nil
        }
    }

    /// Nil for the empty record of a tag fresh from the factory.
    static func decode(_ record: NDEFRecord) -> NFCRecord? {
        if record.format == NDEFRecord.empty { return nil }
        let type = String(decoding: record.type, as: UTF8.self)
        let other = NFCRecord.other(type: type, bytes: record.payload.count)
        let payload = [UInt8](record.payload)
        switch (record.format, type) {
        case (NDEFRecord.wellKnown, "U"):
            guard let code = payload.first, prefixes.indices.contains(Int(code)), let rest = String(bytes: payload.dropFirst(), encoding: .utf8) else { return other }
            return .url(prefixes[Int(code)] + rest)
        case (NDEFRecord.wellKnown, "T"):
            guard let status = payload.first else { return other }
            let length = Int(status & 0x3F)
            guard payload.count > length, let language = String(bytes: payload[1..<(1 + length)], encoding: .ascii),
                  let text = String(bytes: payload.dropFirst(1 + length), encoding: status & 0x80 == 0 ? .utf8 : .utf16) else { return other }
            return .text(text, language: language)
        case (NDEFRecord.media, _):
            guard let value = String(bytes: payload, encoding: .utf8) else { return other }
            return .mime(type: type, value: value)
        default:
            return other
        }
    }
}
