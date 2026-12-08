import Foundation
import Testing

struct PendingAttachmentTests {
    @Test func aPhotoGoesAsAnImageWithoutNameOrSize() {
        let jpeg = Data([0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10])
        let outgoing = PendingAttachment(jpeg: jpeg).outgoing

        #expect(outgoing.kind == "image")
        #expect(outgoing.mime == "image/jpeg")
        #expect(outgoing.name == nil)
        #expect(outgoing.size == nil)
        #expect(outgoing.dataBase64 == jpeg.base64EncodedString())
        #expect(outgoing.url == nil)
    }

    @Test func aFileKeepsItsNameMimeAndSize() {
        let invoice = Data("Facture FAC-2026-0412\nMontant TTC : 1 284,00 €\n".utf8)
        let outgoing = PendingAttachment(file: invoice, name: "facture-fac-2026-0412.md", mime: "text/markdown").outgoing

        #expect(outgoing.kind == "file")
        #expect(outgoing.mime == "text/markdown")
        #expect(outgoing.name == "facture-fac-2026-0412.md")
        #expect(outgoing.size == invoice.count)
        #expect(outgoing.dataBase64.flatMap { Data(base64Encoded: $0) } == invoice)
    }

    @Test func attachmentsWithinTheGatewayLimitPass() {
        let scan = PendingAttachment(file: Data(count: 1_200_000), name: "bail-appartement-lyon.pdf", mime: "application/pdf")
        #expect(PendingAttachment.sizeProblem(of: [scan.outgoing, PendingAttachment(jpeg: Data(count: 900_000)).outgoing]) == nil)
        #expect(PendingAttachment.sizeProblem(of: []) == nil)
    }

    @Test func attachmentsOverTheGatewayLimitAreRefusedWithTheirSize() throws {
        let encoded = String(repeating: "A", count: PendingAttachment.maxEncodedBytes / 2 + 1)
        let video = Attachment(kind: "file", mime: "video/mp4", name: "visite-chantier.mp4", size: nil, dataBase64: encoded, url: nil)

        let problem = try #require(PendingAttachment.sizeProblem(of: [video, video]))
        #expect(problem.contains("68"))
    }

    @Test func anAttachmentRestoredFromItsEncodedFormIsTheSame() throws {
        let notes = PendingAttachment(file: Data("Ordre du jour : budget T1".utf8), name: "reunion-equipe.txt", mime: "text/plain")
        let restored = try #require(PendingAttachment(restoring: notes.outgoing))

        #expect(restored.data == notes.data)
        #expect(restored.fileName == notes.fileName)
        #expect(restored.mime == notes.mime)
    }
}
