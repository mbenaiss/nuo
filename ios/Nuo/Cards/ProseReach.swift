#if os(macOS)
import AppKit

/// A selection that runs on from the text view where the drag started into the next ones of the same answer, which is laid
/// out in rows about a screen tall, each with its own text. AppKit's selection stops at the edge of the first view.
@MainActor
final class ProseReach {
    struct Part {
        /// Held although the transcript lets go of the rows that scroll away: what they had selected is still copied.
        let view: ProseNSTextView
        let range: NSRange
        let top: CGFloat
        let bottom: CGFloat
    }

    private(set) var above: [Part] = []
    private(set) var below: [Part] = []

    var isEmpty: Bool { above.isEmpty && below.isEmpty }

    /// Selects up to `pointer`, in window coordinates, in the views of `origin`'s answer that it passed.
    func update(from origin: ProseNSTextView, to pointer: NSPoint) {
        guard let answer = origin.answer, let document = origin.enclosingScrollView?.documentView,
              let start = Self.span(of: origin, in: document) else { return clear() }
        let y = Self.down(document.convert(pointer, from: nil).y, in: document)
        var views: [ProseNSTextView] = []
        Self.collect(answer, under: document, into: &views)
        var parts = views.compactMap { view -> Part? in
            guard view !== origin, let span = Self.span(of: view, in: document), let storage = view.textStorage else { return nil }
            let range = ProseText.reach(top: span.top, bottom: span.bottom, origin: start, pointer: y, length: storage.length) {
                view.characterIndexForInsertion(at: view.convert(pointer, from: nil))
            }
            return range.map { Part(view: view, range: $0, top: span.top, bottom: span.bottom) }
        }
        // A row that scrolled out of the window stays selected while the pointer is past it.
        for part in above + below where part.view.window == nil {
            let passed = part.top >= start.bottom ? part.bottom <= y : part.top >= y
            guard passed, !views.contains(where: { $0.string == part.view.string }) else { continue }
            parts.append(Part(view: part.view, range: NSRange(location: 0, length: part.view.string.utf16.count), top: part.top, bottom: part.bottom))
        }
        parts.sort { $0.top < $1.top }
        let kept = Set(parts.map { ObjectIdentifier($0.view) })
        for part in above + below where !kept.contains(ObjectIdentifier(part.view)) { part.view.show(reach: nil, of: nil) }
        above = parts.filter { $0.bottom <= start.top }
        below = parts.filter { $0.top >= start.bottom }
        for part in parts { part.view.show(reach: part.range, of: origin) }
    }

    func clear() {
        for part in above + below { part.view.show(reach: nil, of: nil) }
        above = []
        below = []
    }

    private static func collect(_ answer: String, under view: NSView, into views: inout [ProseNSTextView]) {
        for child in view.subviews {
            if let prose = child as? ProseNSTextView {
                if prose.answer == answer { views.append(prose) }
            } else {
                collect(answer, under: child, into: &views)
            }
        }
    }

    private static func span(of view: NSView, in document: NSView) -> (top: CGFloat, bottom: CGFloat)? {
        guard view.window != nil else { return nil }
        let frame = view.convert(view.bounds, to: document)
        let edges = [down(frame.minY, in: document), down(frame.maxY, in: document)]
        return (edges.min() ?? 0, edges.max() ?? 0)
    }

    private static func down(_ y: CGFloat, in document: NSView) -> CGFloat { document.isFlipped ? y : -y }
}
#endif
