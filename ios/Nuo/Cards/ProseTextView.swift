import SwiftUI
#if canImport(UIKit)
import UIKit
#else
import AppKit
#endif

/// An action added to the text view's own menu, which replaces the SwiftUI context menu over the text.
struct ProseMenuItem {
    let title: String
    let systemImage: String
    let action: @MainActor () -> Void
}

extension ProseStyle {
    static func app(typeSize: DynamicTypeSize) -> ProseStyle {
        ProseStyle(typeSize: typeSize, ink: PlatformColor(Color.ink), secondary: PlatformColor(Color.text2), tertiary: PlatformColor(Color.text3))
    }
}

/// What the text view shows, so that an update that changes nothing costs nothing.
private struct ProseKey: Equatable {
    let blocks: [ProseBlock]
    let streaming: Bool
    let typeSize: DynamicTypeSize
    let linker: LocalFileLinker?
}

@MainActor
final class ProseCoordinator: NSObject {
    fileprivate var key: ProseKey?
    var openURL: OpenURLAction = .init { _ in .systemAction }
    var menu: [ProseMenuItem] = []
}

/// One selectable text for a run of consecutive prose blocks. Scrolling stays with the transcript: the text view
/// neither scrolls nor takes the wheel or the finger.
struct ProseTextView: View {
    let blocks: [ProseBlock]
    /// The message the text belongs to: on a Mac a selection runs on into its other text views.
    var answer: String?
    var streaming = false
    var menu: [ProseMenuItem] = []
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let insets = ProseText.insets(blocks, style: .app(typeSize: typeSize))
        ProseRepresentable(blocks: blocks, answer: answer, streaming: streaming, menu: menu)
            .padding(.top, insets.top)
            .padding(.bottom, insets.bottom)
    }
}

@MainActor
private func prepare(_ coordinator: ProseCoordinator, blocks: [ProseBlock], streaming: Bool, typeSize: DynamicTypeSize,
                     linker: LocalFileLinker?, openURL: OpenURLAction, menu: [ProseMenuItem]) -> ProseDocument? {
    coordinator.openURL = openURL
    coordinator.menu = menu
    let key = ProseKey(blocks: blocks, streaming: streaming, typeSize: typeSize, linker: linker)
    guard coordinator.key != key else { return nil }
    coordinator.key = key
    return ProseText.document(blocks, style: ProseStyle.app(typeSize: typeSize), streaming: streaming) { markdown, tail in
        richText(markdown, linker, cacheable: !tail)
    }
}

/// The bars of the quotes, drawn behind the text from the frames TextKit gives their lines.
@MainActor
final class ProseBars {
    let layer = CALayer()
    private var shapes: [CAShapeLayer] = []
    private static let color = PlatformColor(Color.accent).withAlphaComponent(0.6).cgColor

    func update(layout: NSTextLayoutManager?, storage: NSTextStorage, origin: CGPoint) {
        var bars: [(rect: CGRect, flags: Int)] = []
        if let layout, let content = layout.textContentManager {
            storage.enumerateAttribute(.proseQuote, in: NSRange(location: 0, length: storage.length)) { value, range, _ in
                guard let flags = value as? Int,
                      let start = content.location(content.documentRange.location, offsetBy: range.location),
                      let end = content.location(start, offsetBy: range.length),
                      let textRange = NSTextRange(location: start, end: end) else { return }
                layout.ensureLayout(for: textRange)
                var union = CGRect.null
                layout.enumerateTextSegments(in: textRange, type: .standard, options: []) { _, frame, _, _ in
                    union = union.union(frame)
                    return true
                }
                if !union.isNull { bars.append((union, flags)) }
            }
        }
        while shapes.count > bars.count { shapes.removeLast().removeFromSuperlayer() }
        while shapes.count < bars.count {
            let shape = CAShapeLayer()
            shape.fillColor = Self.color
            layer.addSublayer(shape)
            shapes.append(shape)
        }
        for (shape, bar) in zip(shapes, bars) {
            let width = ProseStyle.barWidth
            var rect = CGRect(x: origin.x, y: origin.y + bar.rect.minY, width: width, height: bar.rect.height)
            if bar.flags & 2 == 0 { rect.size.height += TextMetrics.lineSpacing }
            let path = CGMutablePath()
            path.addRoundedRect(in: rect, cornerWidth: width / 2, cornerHeight: width / 2)
            let half = rect.height / 2
            if bar.flags & 1 == 0 { path.addRect(CGRect(x: rect.minX, y: rect.minY, width: width, height: half)) }
            if bar.flags & 2 == 0 { path.addRect(CGRect(x: rect.minX, y: rect.minY + half, width: width, height: half)) }
            shape.path = path
        }
    }
}

#if canImport(UIKit)

final class ProseUITextView: UITextView {
    private let content = NSTextContentStorage()
    private let proseLayout = NSTextLayoutManager()
    let bars = ProseBars()

    init() {
        let container = NSTextContainer(size: CGSize(width: 0, height: CGFloat.greatestFiniteMagnitude))
        content.addTextLayoutManager(proseLayout)
        proseLayout.textContainer = container
        super.init(frame: .zero, textContainer: container)
        isEditable = false
        isSelectable = true
        isScrollEnabled = false
        backgroundColor = .clear
        textContainerInset = .zero
        textContainer.lineFragmentPadding = 0
        dataDetectorTypes = []
        linkTextAttributes = [.foregroundColor: PlatformColor(Color.accentInk)]
        layer.insertSublayer(bars.layer, at: 0)
    }

    @available(*, unavailable) required init?(coder: NSCoder) { fatalError() }

    @MainActor func show(_ document: ProseDocument) {
        let selection = selectedRange
        ProseStorage.update(textStorage, to: document.text)
        if selection.length > 0 {
            let location = min(selection.location, textStorage.length)
            selectedRange = NSRange(location: location, length: min(selection.length, textStorage.length - location))
        }
        invalidateIntrinsicContentSize()
        setNeedsLayout()
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        bars.layer.frame = bounds
        bars.update(layout: textLayoutManager, storage: textStorage, origin: CGPoint(x: textContainerInset.left, y: textContainerInset.top))
    }

    override func copy(_ sender: Any?) {
        guard selectedRange.length > 0 else { return }
        UIPasteboard.general.string = ProseText.plainText(textStorage, range: selectedRange)
    }
}

extension ProseCoordinator: UITextViewDelegate {
    func textView(_ textView: UITextView, primaryActionFor textItem: UITextItem, defaultAction: UIAction) -> UIAction? {
        guard case let .link(url) = textItem.content else { return defaultAction }
        return UIAction { [weak self] _ in self?.openURL(url) }
    }

    func textView(_ textView: UITextView, editMenuForTextIn range: NSRange, suggestedActions: [UIMenuElement]) -> UIMenu? {
        guard !menu.isEmpty else { return nil }
        let extra = menu.map { item in
            UIAction(title: item.title, image: UIImage(systemName: item.systemImage)) { _ in item.action() }
        }
        return UIMenu(children: suggestedActions + [UIMenu(options: .displayInline, children: extra)])
    }
}

private struct ProseRepresentable: UIViewRepresentable {
    let blocks: [ProseBlock]
    let answer: String?
    let streaming: Bool
    let menu: [ProseMenuItem]
    @Environment(\.localFileLinker) private var linker
    @Environment(\.openURL) private var openURL
    @Environment(\.dynamicTypeSize) private var typeSize

    func makeCoordinator() -> ProseCoordinator { ProseCoordinator() }

    func makeUIView(context: Context) -> ProseUITextView {
        let view = ProseUITextView()
        view.delegate = context.coordinator
        view.setContentHuggingPriority(.defaultLow, for: .horizontal)
        view.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        update(view, context)
        return view
    }

    func updateUIView(_ view: ProseUITextView, context: Context) { update(view, context) }

    private func update(_ view: ProseUITextView, _ context: Context) {
        guard let document = prepare(context.coordinator, blocks: blocks, streaming: streaming, typeSize: typeSize,
                                     linker: linker, openURL: openURL, menu: menu) else { return }
        view.show(document)
    }

    func sizeThatFits(_ proposal: ProposedViewSize, uiView: ProseUITextView, context: Context) -> CGSize? {
        let width = proposal.width.flatMap { $0.isFinite ? $0 : nil } ?? 320
        let fitted = uiView.sizeThatFits(CGSize(width: width, height: .greatestFiniteMagnitude))
        return CGSize(width: width, height: ceil(fitted.height))
    }
}

#else

final class ProseNSTextView: NSTextView {
    private let content = NSTextContentStorage()
    private let proseLayout = NSTextLayoutManager()
    let bars = ProseBars()
    var menuItems: [ProseMenuItem] = []
    private var actions: [ObjectIdentifier: ProseMenuItem] = [:]
    var answer: String?
    /// The selection of this view run on into the next ones, and the view whose selection ran on into this one.
    private let reach = ProseReach()
    private weak var reachedFrom: ProseNSTextView?
    private var reached: NSRange?
    private let reachLayer = CAShapeLayer()
    private var press: NSEvent?

    init() {
        let container = NSTextContainer(size: NSSize(width: 0, height: CGFloat.greatestFiniteMagnitude))
        content.addTextLayoutManager(proseLayout)
        proseLayout.textContainer = container
        super.init(frame: .zero, textContainer: container)
        isEditable = false
        isSelectable = true
        drawsBackground = false
        isRichText = true
        isVerticallyResizable = false
        isHorizontallyResizable = false
        textContainerInset = .zero
        container.lineFragmentPadding = 0
        container.widthTracksTextView = true
        container.heightTracksTextView = false
        isAutomaticLinkDetectionEnabled = false
        linkTextAttributes = [.foregroundColor: PlatformColor(Color.accentInk), .cursor: NSCursor.pointingHand]
        // The default also recolours the selected text: links and quotes would lose their colour.
        selectedTextAttributes = [.backgroundColor: NSColor.selectedTextBackgroundColor]
        wantsLayer = true
        layer?.insertSublayer(bars.layer, at: 0)
        layer?.insertSublayer(reachLayer, at: 0)
    }

    @available(*, unavailable) required init?(coder: NSCoder) { fatalError() }

    @MainActor func show(_ document: ProseDocument) {
        guard let storage = textStorage else { return }
        let selection = selectedRange()
        ProseStorage.update(storage, to: document.text)
        if selection.length > 0 {
            let location = min(selection.location, storage.length)
            setSelectedRange(NSRange(location: location, length: min(selection.length, storage.length - location)))
        }
        needsLayout = true
    }

    @MainActor func height(for width: CGFloat) -> CGFloat {
        textContainer?.size = NSSize(width: width, height: .greatestFiniteMagnitude)
        guard let layout = textLayoutManager else { return 0 }
        layout.ensureLayout(for: layout.documentRange)
        return ceil(layout.usageBoundsForTextContainer.maxY)
    }

    override func layout() {
        super.layout()
        bars.layer.frame = bounds
        if let storage = textStorage { bars.update(layout: textLayoutManager, storage: storage, origin: .zero) }
        drawReach()
    }

    // MARK: Selection across the answer

    override func mouseDown(with event: NSEvent) {
        reach.clear()
        press = event
        super.mouseDown(with: event)
        press = nil
    }

    override func setSelectedRanges(_ ranges: [NSValue], affinity: NSSelectionAffinity, stillSelecting: Bool) {
        super.setSelectedRanges(ranges, affinity: affinity, stillSelecting: stillSelecting)
        MainActor.assumeIsolated {
            guard let press, let window else { return reach.clear() }
            reach.update(from: self, to: pointer(since: press, in: window))
        }
    }

    /// Where the drag that `press` started is, in the loop AppKit follows it with: timer events scroll the transcript in it.
    @MainActor private func pointer(since press: NSEvent, in window: NSWindow) -> NSPoint {
        guard let event = NSApp.currentEvent else { return press.locationInWindow }
        switch event.type {
        case .leftMouseDragged, .leftMouseUp:
            return event.window === window && event.timestamp >= press.timestamp ? event.locationInWindow : press.locationInWindow
        case .periodic:
            return window.mouseLocationOutsideOfEventStream
        default:
            return press.locationInWindow
        }
    }

    @MainActor func show(reach range: NSRange?, of origin: ProseNSTextView?) {
        reachedFrom = origin
        guard reached != range else { return }
        reached = range
        drawReach()
    }

    @MainActor private func drawReach() {
        let path = CGMutablePath()
        if let reached, let layout = textLayoutManager, let content = layout.textContentManager,
           let start = content.location(content.documentRange.location, offsetBy: reached.location),
           let end = content.location(start, offsetBy: reached.length), let range = NSTextRange(location: start, end: end) {
            layout.ensureLayout(for: range)
            layout.enumerateTextSegments(in: range, type: .selection, options: []) { _, frame, _, _ in
                path.addRect(frame)
                return true
            }
        }
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        reachLayer.frame = bounds
        effectiveAppearance.performAsCurrentDrawingAppearance { reachLayer.fillColor = NSColor.selectedTextBackgroundColor.cgColor }
        reachLayer.path = path
        CATransaction.commit()
    }

    /// What ⌘C copies: this view's selection and what it reached in the other views of the answer.
    @MainActor var selectedPlainText: String {
        func text(_ view: ProseNSTextView, _ range: NSRange) -> String {
            view.textStorage.map { ProseText.plainText($0, range: range) } ?? ""
        }
        return ProseText.joined(
            reach.above.map { text($0.view, $0.range) } + [text(self, selectedRange())] + reach.below.map { text($0.view, $0.range) })
    }

    override func copy(_ sender: Any?) {
        let text = selectedPlainText
        guard !text.isEmpty else { return }
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(text, forType: .string)
    }

    override func validateUserInterfaceItem(_ item: any NSValidatedUserInterfaceItem) -> Bool {
        if item.action == #selector(copy(_:)), !reach.isEmpty { return true }
        return super.validateUserInterfaceItem(item)
    }

    override func resignFirstResponder() -> Bool {
        let resigned = super.resignFirstResponder()
        if resigned { setSelectedRange(NSRange(location: 0, length: 0)) }
        return resigned
    }

    override func scrollWheel(with event: NSEvent) { nextResponder?.scrollWheel(with: event) }

    override func menu(for event: NSEvent) -> NSMenu? {
        // Over a selection that spans several views, AppKit's menu would select the word under the pointer instead.
        let origin = reach.isEmpty ? reachedFrom : self
        let menu: NSMenu
        if let origin {
            menu = NSMenu()
            menu.addItem(withTitle: String(localized: "Copy"), action: #selector(copy(_:)), keyEquivalent: "").target = origin
        } else {
            menu = super.menu(for: event) ?? NSMenu()
        }
        guard !menuItems.isEmpty else { return menu }
        menu.addItem(.separator())
        actions.removeAll()
        for item in menuItems {
            let entry = NSMenuItem(title: item.title, action: #selector(runMenuItem(_:)), keyEquivalent: "")
            entry.target = self
            entry.image = NSImage(systemSymbolName: item.systemImage, accessibilityDescription: nil)
            actions[ObjectIdentifier(entry)] = item
            menu.addItem(entry)
        }
        return menu
    }

    @objc private func runMenuItem(_ sender: NSMenuItem) {
        MainActor.assumeIsolated { actions[ObjectIdentifier(sender)]?.action() }
    }
}

extension ProseCoordinator: NSTextViewDelegate {
    func textView(_ textView: NSTextView, clickedOnLink link: Any, at charIndex: Int) -> Bool {
        guard let url = (link as? URL) ?? (link as? String).flatMap(URL.init(string:)) else { return false }
        openURL(url)
        return true
    }
}

private struct ProseRepresentable: NSViewRepresentable {
    let blocks: [ProseBlock]
    let answer: String?
    let streaming: Bool
    let menu: [ProseMenuItem]
    @Environment(\.localFileLinker) private var linker
    @Environment(\.openURL) private var openURL
    @Environment(\.dynamicTypeSize) private var typeSize

    func makeCoordinator() -> ProseCoordinator { ProseCoordinator() }

    func makeNSView(context: Context) -> ProseNSTextView {
        let view = ProseNSTextView()
        view.delegate = context.coordinator
        update(view, context)
        return view
    }

    func updateNSView(_ view: ProseNSTextView, context: Context) { update(view, context) }

    private func update(_ view: ProseNSTextView, _ context: Context) {
        view.menuItems = menu
        view.answer = answer
        guard let document = prepare(context.coordinator, blocks: blocks, streaming: streaming, typeSize: typeSize,
                                     linker: linker, openURL: openURL, menu: menu) else { return }
        view.show(document)
    }

    func sizeThatFits(_ proposal: ProposedViewSize, nsView: ProseNSTextView, context: Context) -> CGSize? {
        let width = proposal.width.flatMap { $0.isFinite ? $0 : nil } ?? 400
        return CGSize(width: width, height: nsView.height(for: width))
    }
}

#endif
