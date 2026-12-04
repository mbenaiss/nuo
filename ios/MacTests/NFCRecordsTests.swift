import Foundation
import Testing

struct NFCRecordsTests {
    private func records(_ items: [[String: JSONValue]]) throws -> [NFCRecord] {
        try NFCRecordCodec.parse(DeviceToolArgs(["records": .array(items.map { .object($0) })]))
    }

    private func roundTrip(_ record: NFCRecord) throws -> NFCRecord? {
        NFCRecordCodec.decode(try #require(NFCRecordCodec.encode(record)))
    }

    @Test func aLinkTakesTheLongestAbbreviation() throws {
        let menu = try #require(NFCRecordCodec.encode(.url("https://www.cafe-lumiere.example/carte")))
        #expect(menu == NDEFRecord(format: NDEFRecord.wellKnown, type: Data("U".utf8), payload: Data([0x02]) + Data("cafe-lumiere.example/carte".utf8)))
        #expect(try #require(NFCRecordCodec.encode(.url("tel:+33142685300"))).payload.first == 0x05)
        #expect(try #require(NFCRecordCodec.encode(.url("shortcuts://run-shortcut?name=Maison"))).payload.first == 0x00)
    }

    @Test func whatIsWrittenReadsBackTheSame() throws {
        let written: [NFCRecord] = [
            .url("https://cafe-lumiere.example/carte"),
            .url("shortcuts://run-shortcut?name=Maison"),
            .text("Clé du local à vélos : 2ᵉ étage 🚲", language: "fr"),
            .mime(type: "text/vcard", value: "BEGIN:VCARD\nVERSION:3.0\nFN:Julie Martin\nEND:VCARD"),
        ]
        for record in written { #expect(try roundTrip(record) == record) }
    }

    @Test func tagsOfOtherAppsAreReadToo() {
        let utf16 = NDEFRecord(format: NDEFRecord.wellKnown, type: Data("T".utf8), payload: Data([0x82]) + Data("fr".utf8) + "Étagère B".data(using: .utf16)!)
        #expect(NFCRecordCodec.decode(utf16) == .text("Étagère B", language: "fr"))
        let app = NDEFRecord(format: 4, type: Data("android.com:pkg".utf8), payload: Data("com.lumenstudio.stock".utf8))
        #expect(NFCRecordCodec.decode(app) == .other(type: "android.com:pkg", bytes: 21))
        #expect(NFCRecordCodec.decode(NDEFRecord(format: NDEFRecord.empty, type: Data(), payload: Data())) == nil)
    }

    @Test func damagedRecordsDoNotCrash() {
        for type in ["U", "T"] {
            for payload in [Data(), Data([0xFF]), Data([0x3F, 0x66]), Data([0x02, 0x66])] {
                _ = NFCRecordCodec.decode(NDEFRecord(format: NDEFRecord.wellKnown, type: Data(type.utf8), payload: payload))
            }
        }
        #expect(NFCRecordCodec.decode(NDEFRecord(format: NDEFRecord.wellKnown, type: Data("T".utf8), payload: Data([0x3F, 0x66]))) == .other(type: "T", bytes: 2))
    }

    @Test func theBotsRecordsAreReadOrRefusedWithAHint() throws {
        #expect(try records([
            ["type": .string("url"), "value": .string(" https://cafe-lumiere.example/carte ")],
            ["type": .string("text"), "value": .string("Table 12")],
            ["type": .string("mime"), "value": .string("{\"bac\":\"B-204\"}"), "mime_type": .string("application/JSON")],
        ]) == [.url("https://cafe-lumiere.example/carte"), .text("Table 12", language: "en"), .mime(type: "application/json", value: "{\"bac\":\"B-204\"}")])

        let refused: [[String: JSONValue]] = [
            ["type": .string("url"), "value": .string("cafe-lumiere.example/carte")],
            ["type": .string("url"), "value": .string("https:")],
            ["type": .string("text"), "value": .string("Table 12"), "language": .string("français")],
            ["type": .string("mime"), "value": .string("Julie Martin")],
            ["type": .string("wifi"), "value": .string("Livebox-7F20")],
            ["type": .string("text")],
        ]
        for item in refused { #expect(throws: DeviceToolError.self) { try records([item]) } }
        #expect(throws: DeviceToolError.self) { try records([]) }
        #expect(throws: DeviceToolError.self) { try records(Array(repeating: ["type": .string("text"), "value": .string("Table 12")], count: 9)) }
    }
}

struct WalletPassCardTests {
    @Test func aCardForWalletIsToldFromOtherFiles() throws {
        let line = #"::artifact {"title":"Médiathèque de Lyon","name":"Médiathèque de Lyon.pkpass","mime":"application/vnd.apple.pkpass","size":18204,"url":"/api/media/5b1f.pkpass"}"#
        guard case let .artifact(card) = try #require(ResponseBlockParser.parse(line).first) else { Issue.record("not an artifact"); return }
        #expect(card.isWalletPass)
        #expect(card.symbol == "wallet.pass")
        #expect(!ArtifactPayload(title: "Devis", name: "devis.pdf", mime: "application/pdf").isWalletPass)
    }
}
