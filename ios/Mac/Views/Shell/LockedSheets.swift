import AppKit

/// Sheets, alerts and popovers are windows of their own, above the lock screen of the window they belong to. While the
/// app is locked their content is hidden, not removed: what was typed in it comes back with the unlock.
@MainActor
final class LockedSheets {
    private struct Hidden {
        let window: NSWindow
        let content: NSView
        let cover: NSView?
        let alpha: CGFloat
        let ignoresMouse: Bool
        let responder: NSView?
    }

    private let makeCover: () -> NSView
    private var hidden: [Hidden] = []

    init(makeCover: @escaping () -> NSView) {
        self.makeCover = makeCover
    }

    func hide(above window: NSWindow) {
        let sheets = window.sheets
        for above in sheets + (window.childWindows ?? []).filter({ !sheets.contains($0) }) {
            // The system draws the open and save panels, which show nothing of Nuo.
            if above is NSSavePanel { continue }
            hide(above, isSheet: sheets.contains(above))
            hide(above: above)
        }
    }

    func restore() {
        for entry in hidden {
            entry.cover?.removeFromSuperview()
            entry.content.isHidden = false
            entry.window.alphaValue = entry.alpha
            entry.window.ignoresMouseEvents = entry.ignoresMouse
            if let responder = entry.responder, responder.window === entry.window { entry.window.makeFirstResponder(responder) }
        }
        hidden = []
    }

    private func hide(_ window: NSWindow, isSheet: Bool) {
        guard let content = window.contentView, !hidden.contains(where: { $0.window === window }) else { return }
        // A sheet keeps the clicks from its parent, whose lock screen is then out of reach: it shows its own.
        let cover = isSheet ? content.superview.map { frame in
            let cover = makeCover()
            cover.frame = content.frame
            cover.autoresizingMask = [.width, .height]
            frame.addSubview(cover, positioned: .above, relativeTo: content)
            return cover
        } : nil
        hidden.append(Hidden(window: window, content: content, cover: cover, alpha: window.alphaValue,
                             ignoresMouse: window.ignoresMouseEvents, responder: window.focusedView))
        window.makeFirstResponder(nil)
        content.isHidden = true
        if !isSheet {
            window.alphaValue = 0
            window.ignoresMouseEvents = true
        }
    }
}

extension NSWindow {
    /// The view to give the focus back to: a text field types through the window's shared editor.
    var focusedView: NSView? {
        guard let view = firstResponder as? NSView else { return nil }
        return (view as? NSTextView).flatMap { $0.isFieldEditor ? $0.delegate as? NSView : nil } ?? view
    }
}
