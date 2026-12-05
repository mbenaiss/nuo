import Foundation
import PDFKit
import SwiftUI

/// Delegate of a PDFView that hands every clicked URL to the SwiftUI `openURL` action of the surrounding view, so a link in
/// a PDF is handled like a link in a Markdown document. PDFKit calls it for URL actions only: links to another page of the
/// PDF (go-to actions) are followed by the view itself.
final class PDFLinkForwarder: NSObject, PDFViewDelegate {
    var open: (URL) -> Void

    init(open: @escaping (URL) -> Void = { _ in }) {
        self.open = open
    }

    func pdfViewWillClick(onLink sender: PDFView, with url: URL) {
        open(url)
    }
}
