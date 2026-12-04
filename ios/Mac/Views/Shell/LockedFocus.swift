import AppKit
import SwiftUI

/// Keeps the keyboard away from the window's content while the app is locked: an AppKit text view or terminal goes on
/// receiving the keys under the lock screen, `.disabled` or not.
struct LockedFocus: NSViewRepresentable {
    let locked: Bool

    func makeNSView(context: Context) -> LockedFocusView { LockedFocusView() }

    func updateNSView(_ view: LockedFocusView, context: Context) {
        // Views that lose the focus change SwiftUI state, which is not allowed during this update.
        DispatchQueue.main.async { view.locked = locked }
    }
}

final class LockedFocusView: NSView {
    var locked = false {
        didSet {
            guard locked != oldValue else { return }
            if locked { hold() } else { release() }
        }
    }

    private weak var previous: NSView?
    private var observation: NSKeyValueObservation?

    override var acceptsFirstResponder: Bool { locked }

    override func keyDown(with event: NSEvent) {}

    override func viewDidMoveToWindow() {
        super.viewDidMoveToWindow()
        observation = nil
        if locked { hold() }
    }

    private func hold() {
        guard let window else { return }
        take(from: window)
        // A chat that opens under the lock asks for the focus once its view is placed.
        observation = window.observe(\.firstResponder) { [weak self] _, _ in
            DispatchQueue.main.async {
                guard let self, self.locked, let window = self.window else { return }
                self.take(from: window)
            }
        }
    }

    private func take(from window: NSWindow) {
        guard window.firstResponder !== self else { return }
        if let view = window.firstResponder as? NSView {
            // A text field types through the window's shared editor: the field is what to come back to.
            let field = (view as? NSTextView).flatMap { $0.isFieldEditor ? $0.delegate as? NSView : nil }
            previous = field ?? view
        }
        window.makeFirstResponder(self)
    }

    private func release() {
        observation = nil
        guard let window, window.firstResponder === self else { return }
        window.makeFirstResponder(previous?.window === window ? previous : nil)
        previous = nil
    }
}
