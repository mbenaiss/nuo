import AppKit
import Testing

@MainActor
struct LockedFocusTests {
    private let window: NSWindow
    private let message = NSTextView(frame: NSRect(x: 0, y: 0, width: 400, height: 100))
    private let title = NSTextField(frame: NSRect(x: 0, y: 120, width: 400, height: 24))
    private let shield = LockedFocusView { NSButton(title: "Déverrouiller", target: nil, action: nil) }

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

    @Test func titleOfWhatIsOpenIsHiddenUntilTheUnlock() async {
        window.title = "Devis cuisine de Julie"
        window.subtitle = "Docs › Travaux"
        shield.locked = true
        #expect(window.title == "Nuo")
        #expect(window.subtitle.isEmpty)

        window.title = "Devis cuisine de Julie, version 2"
        window.subtitle = "Docs › Maison"
        await settle()
        #expect(window.title == "Nuo")
        #expect(window.subtitle.isEmpty)

        shield.locked = false
        #expect(window.title == "Devis cuisine de Julie, version 2")
        #expect(window.subtitle == "Docs › Maison")
    }

    @Test func openSheetIsHiddenAndComesBackWithItsText() {
        let reminder = NSTextField(string: "Renouveler le passeport")
        let sheet = makeSheet(reminder)
        sheet.makeFirstResponder(reminder)
        shield.locked = true
        #expect(sheet.contentView?.isHidden == true)
        #expect(covers(sheet).count == 1)
        #expect(sheet.focusedView !== reminder)

        shield.locked = false
        #expect(sheet.contentView?.isHidden == false)
        #expect(covers(sheet).isEmpty)
        #expect(sheet.focusedView === reminder)
        #expect(reminder.stringValue == "Renouveler le passeport")
        close(sheet)
    }

    @Test func sheetOpenedUnderTheLockIsHiddenToo() async {
        shield.locked = true
        let sheet = makeSheet(NSTextField(string: "Devis cuisine de Julie"))
        await settle()
        #expect(sheet.contentView?.isHidden == true)
        #expect(covers(sheet).count == 1)
        shield.locked = false
        #expect(sheet.contentView?.isHidden == false)
        close(sheet)
    }

    @Test func windowAttachedToTheMainOneDisappearsUntilTheUnlock() {
        let details = NSPanel(contentRect: NSRect(x: 0, y: 0, width: 200, height: 80), styleMask: [.borderless], backing: .buffered, defer: true)
        details.isReleasedWhenClosed = false
        window.addChildWindow(details, ordered: .above)
        shield.locked = true
        #expect(details.alphaValue == 0)
        #expect(details.ignoresMouseEvents)

        shield.locked = false
        #expect(details.alphaValue == 1)
        #expect(!details.ignoresMouseEvents)
        #expect(details.contentView?.isHidden == false)
        window.removeChildWindow(details)
    }

    private func makeSheet(_ field: NSTextField) -> NSWindow {
        let sheet = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 300, height: 200), styleMask: [.titled], backing: .buffered, defer: true)
        sheet.isReleasedWhenClosed = false
        field.frame = NSRect(x: 20, y: 80, width: 260, height: 24)
        sheet.contentView?.addSubview(field)
        // A sheet attaches to a window on screen only.
        window.setFrameOrigin(NSPoint(x: -4000, y: -4000))
        window.orderFront(nil)
        window.beginSheet(sheet)
        return sheet
    }

    private func close(_ sheet: NSWindow) {
        window.endSheet(sheet)
        window.orderOut(nil)
    }

    private func covers(_ sheet: NSWindow) -> [NSView] {
        sheet.contentView?.superview?.subviews.filter { ($0 as? NSButton)?.title == "Déverrouiller" } ?? []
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
