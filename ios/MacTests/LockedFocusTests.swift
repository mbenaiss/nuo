import AppKit
import Testing

@MainActor
struct LockedFocusTests {
    private let window: NSWindow
    private let message = NSTextView(frame: NSRect(x: 0, y: 0, width: 400, height: 100))
    private let title = NSTextField(frame: NSRect(x: 0, y: 120, width: 400, height: 24))
    private let shield = LockedFocusView()

    init() {
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 400, height: 300), styleMask: [.titled], backing: .buffered, defer: true)
        window.isReleasedWhenClosed = false
        for view in [message, title, shield] as [NSView] { window.contentView?.addSubview(view) }
    }

    @Test func keysTypedWhileLockedDoNotReachTheMessage() {
        message.string = "Remboursement ORD-2026-104857"
        window.makeFirstResponder(message)
        shield.locked = true
        type("x")
        #expect(message.string == "Remboursement ORD-2026-104857")

        shield.locked = false
        #expect(window.firstResponder === message)
    }

    @Test func fieldBeingEditedGetsTheFocusBack() {
        window.makeFirstResponder(title)
        shield.locked = true
        #expect(window.firstResponder === shield)

        shield.locked = false
        #expect((window.firstResponder as? NSTextView)?.delegate === title)
    }

    @Test func viewThatTakesTheFocusUnderTheLockGetsItAtTheUnlock() async {
        shield.locked = true
        window.makeFirstResponder(message)
        await settle()
        #expect(window.firstResponder === shield)

        shield.locked = false
        #expect(window.firstResponder === message)
    }

    @Test func unlockedLeavesTheFocusAlone() async {
        window.makeFirstResponder(message)
        await settle()
        #expect(window.firstResponder === message)
        #expect(!shield.acceptsFirstResponder)
    }

    private func settle() async {
        for _ in 0 ..< 3 { await withCheckedContinuation { done in DispatchQueue.main.async { done.resume() } } }
    }

    private func type(_ characters: String) {
        let event = NSEvent.keyEvent(with: .keyDown, location: .zero, modifierFlags: [], timestamp: 0, windowNumber: window.windowNumber,
                                     context: nil, characters: characters, charactersIgnoringModifiers: characters, isARepeat: false, keyCode: 7)
        if let event { window.firstResponder?.keyDown(with: event) }
    }
}
