import PDFKit
import XCTest

@MainActor
final class PDFLinkForwarderTests: XCTestCase {
    func testAClickedInvoiceLinkIsHandedToTheOpenAction() {
        var opened: [URL] = []
        let forwarder = PDFLinkForwarder { opened.append($0) }
        let link = URL(string: "https://www.darty.com/espace-client/factures/FAC-2026-104857")!

        forwarder.pdfViewWillClick(onLink: PDFView(), with: link)

        XCTAssertEqual(opened, [link])
    }

    func testTheOpenActionCanBeReplacedAfterTheViewIsMade() {
        var first: [URL] = []
        var second: [URL] = []
        let forwarder = PDFLinkForwarder { first.append($0) }
        forwarder.open = { second.append($0) }
        let link = URL(string: "Pro/Lumen%20Studio/rapport-2026.md")!

        forwarder.pdfViewWillClick(onLink: PDFView(), with: link)

        XCTAssertTrue(first.isEmpty)
        XCTAssertEqual(second, [link])
    }

    func testARelativeLinkInAPDFResolvesLikeInAMarkdownDocument() {
        let link = URL(string: "Rep%C3%A8res%20du%20domaine.md")!
        XCTAssertEqual(DocLink.target(link, from: "Pro/Helio Labs/Atlas"), "Pro/Helio Labs/Atlas/Repères du domaine.md")
    }
}
