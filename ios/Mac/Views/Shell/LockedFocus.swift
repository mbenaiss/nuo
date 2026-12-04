import AppKit
import SwiftUI

/// What the lock screen drawn over a window does not stop: the keys, which an AppKit text view or terminal goes on
/// receiving, `.disabled` or not, the window's title and subtitle, which name what is open, and the sheets and popovers above it
/// (`LockedSheets`).
struct LockedFocus: NSViewRepresentable {
    let locked: Bool
    let cover: () -> NSView

    func makeNSView(context: Context) -> LockedFocusView { LockedFocusView(cover: cover) }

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

    private static let lockedTitle = "Nuo"
    private let sheets: LockedSheets
    private weak var previous: NSView?
    private var title: String?
    private var subtitle: String?
    private var focus: NSKeyValueObservation?
    private var titleChanges: [NSKeyValueObservation] = []
    private var openings: [any NSObjectProtocol] = []

    init(cover: @escaping () -> NSView) {
        sheets = LockedSheets(makeCover: cover)
        super.init(frame: .zero)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("init(coder:) is not used") }

    override var acceptsFirstResponder: Bool { locked }

    override func keyDown(with event: NSEvent) {}

    override func viewDidMoveToWindow() {
        super.viewDidMoveToWindow()
        stopWatching()
        if window == nil { sheets.restore() } else if locked { hold() }
    }

    private func hold() {
        guard let window else { return }
        holdAgain()
        // A chat that opens under the lock asks for the focus once its view is placed, a title may load and a sheet open
        // late.
        focus = window.observe(\.firstResponder) { [weak self] _, _ in
            DispatchQueue.main.async { self?.holdAgain() }
        }
        titleChanges = [\NSWindow.title, \NSWindow.subtitle].map { text in
            window.observe(text) { [weak self] _, _ in
                DispatchQueue.main.async { self?.holdAgain() }
            }
        }
        openings = [NSWindow.willBeginSheetNotification, NSPopover.didShowNotification].map { name in
            NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) { [weak self] _ in
                DispatchQueue.main.async { self?.holdAgain() }
            }
        }
    }

    private func holdAgain() {
        guard locked, let window else { return }
        take(from: window)
        hideTitle(of: window)
        sheets.hide(above: window)
    }

    private func hideTitle(of window: NSWindow) {
        if window.title != Self.lockedTitle {
            title = window.title
            window.title = Self.lockedTitle
        }
        if !window.subtitle.isEmpty {
            subtitle = window.subtitle
            window.subtitle = ""
        }
    }

    private func take(from window: NSWindow) {
        guard window.firstResponder !== self else { return }
        if let view = window.focusedView { previous = view }
        window.makeFirstResponder(self)
    }

    private func release() {
        stopWatching()
        sheets.restore()
        if let title { window?.title = title }
        if let subtitle { window?.subtitle = subtitle }
        title = nil
        subtitle = nil
        guard let window, window.firstResponder === self else { return }
        window.makeFirstResponder(previous?.window === window ? previous : nil)
        previous = nil
    }

    private func stopWatching() {
        focus = nil
        titleChanges = []
        openings.forEach(NotificationCenter.default.removeObserver)
        openings = []
    }
}
