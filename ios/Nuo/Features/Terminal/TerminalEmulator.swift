// Alone with SwiftTerm: its `Color` and `Terminal` would clash with SwiftUI's and ours.
import Foundation
@preconcurrency import SwiftTerm
#if canImport(UIKit)
import UIKit
typealias TerminalPlatformView = UIView
#else
import AppKit
typealias TerminalPlatformView = NSView
#endif

/// The terminal drawn on screen. It belongs to its session, not to a SwiftUI view: switching tabs keeps its content.
@MainActor
final class TerminalEmulator: @preconcurrency TerminalViewDelegate {
    var onInput: ((Data) -> Void)?
    var onResize: ((_ cols: Int, _ rows: Int) -> Void)?
    var onTitle: ((String) -> Void)?

    private let terminal: TerminalView
    private var replay = TerminalReplay()
    private var muted = false

    var view: TerminalPlatformView { terminal }
    var size: (cols: Int, rows: Int) { (terminal.getTerminal().cols, terminal.getTerminal().rows) }

    init() {
        terminal = TerminalView(frame: CGRect(x: 0, y: 0, width: 720, height: 420))
        #if canImport(UIKit)
        terminal.font = UIFont.monospacedSystemFont(ofSize: UIDevice.current.userInterfaceIdiom == .phone ? 11 : 13, weight: .regular)
        terminal.nativeBackgroundColor = UIColor(red: 0.09, green: 0.09, blue: 0.10, alpha: 1)
        terminal.nativeForegroundColor = UIColor(white: 0.92, alpha: 1)
        terminal.backgroundColor = terminal.nativeBackgroundColor
        #else
        terminal.font = NSFont.monospacedSystemFont(ofSize: 13, weight: .regular)
        terminal.nativeBackgroundColor = NSColor(red: 0.09, green: 0.09, blue: 0.10, alpha: 1)
        terminal.nativeForegroundColor = NSColor(white: 0.92, alpha: 1)
        #endif
        terminal.installColors(Self.palette)
        terminal.terminalDelegate = self
    }

    /// The 16 ANSI colours: the emulator's own blue cannot be read on a dark background.
    private static let palette: [Color] = [
        0x2A2A31, 0xF0616D, 0x46C988, 0xE8B85A, 0x6AA6FF, 0xC792EA, 0x56C8D8, 0xD6D4CF,
        0x77757D, 0xFF8A93, 0x73E0A9, 0xFFD27F, 0x94C0FF, 0xDDB3F7, 0x84E1EC, 0xFFFFFF,
    ].map { (hex: Int) in
        Color(red: UInt16(hex >> 16 & 0xFF) * 257, green: UInt16(hex >> 8 & 0xFF) * 257, blue: UInt16(hex & 0xFF) * 257)
    }

    func reset(replay bytes: Int) {
        terminal.getTerminal().resetToInitialState()
        replay.begin(bytes)
    }

    func write(_ data: Data) {
        let (replayed, live) = replay.take(data)
        if !replayed.isEmpty {
            muted = true
            terminal.feed(byteArray: ArraySlice(replayed))
            muted = false
        }
        if !live.isEmpty { terminal.feed(byteArray: ArraySlice(live)) }
    }

    func focus() {
        #if canImport(UIKit)
        _ = terminal.becomeFirstResponder()
        #else
        terminal.window?.makeFirstResponder(terminal)
        #endif
    }

    // MARK: TerminalViewDelegate

    func sizeChanged(source: TerminalView, newCols: Int, newRows: Int) { onResize?(newCols, newRows) }
    func setTerminalTitle(source: TerminalView, title: String) { onTitle?(title) }
    func send(source: TerminalView, data: ArraySlice<UInt8>) {
        guard !muted else { return }
        onInput?(Data(data))
    }

    /// Only web pages: what a program prints must not open a file or another app.
    func requestOpenLink(source: TerminalView, link: String, params: [String: String]) {
        guard let url = URL(string: link), ["http", "https"].contains(url.scheme?.lowercased()) else { return }
        PlatformApp.open(url)
    }

    /// A program on the other machine never writes this device's clipboard.
    func clipboardCopy(source: TerminalView, content: Data) {}
    func hostCurrentDirectoryUpdate(source: TerminalView, directory: String?) {}
    func scrolled(source: TerminalView, position: Double) {}
    func rangeChanged(source: TerminalView, startY: Int, endY: Int) {}
}
