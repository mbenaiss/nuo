import SwiftUI
#if canImport(UIKit)
import UIKit
typealias ProseFont = UIFont
typealias ProseColor = UIColor
#else
import AppKit
typealias ProseFont = NSFont
typealias ProseColor = NSColor
#endif

/// A textual block of an answer, as the text view of a run of blocks lays it out.
struct ProseBlock: Equatable {
    enum Kind: Equatable {
        case heading(level: Int)
        case paragraph
        case bullets
        case steps(start: Int)
        /// A quote, or the part of one a chat row shows: its bar is rounded only where the quote starts or ends.
        case quote(isFirst: Bool, isLast: Bool)
    }

    let kind: Kind
    let items: [String]
}

enum ProseSegment: Equatable {
    /// Consecutive textual blocks: one text view, so that a selection runs across them.
    case prose([ProseBlock])
    /// Anything else (cards, code, tables, dividers) stays its own view.
    case piece(TranscriptPiece)
}

enum ProseGrouping {
    static func segments(_ pieces: [TranscriptPiece]) -> [ProseSegment] {
        var result: [ProseSegment] = []
        var run: [ProseBlock] = []
        for piece in pieces {
            if let block = block(of: piece) {
                run.append(block)
            } else {
                if !run.isEmpty { result.append(.prose(run)); run = [] }
                result.append(.piece(piece))
            }
        }
        if !run.isEmpty { result.append(.prose(run)) }
        return result
    }

    static func block(of piece: TranscriptPiece) -> ProseBlock? {
        switch piece {
        case let .block(.heading(level, text)): ProseBlock(kind: .heading(level: level), items: [text])
        case let .block(.paragraph(text)): ProseBlock(kind: .paragraph, items: [text])
        case let .block(.bulletList(items)) where !items.isEmpty: ProseBlock(kind: .bullets, items: items)
        case let .block(.numberedSteps(items)) where !items.isEmpty: ProseBlock(kind: .steps(start: 1), items: items)
        case let .block(.quote(text)): ProseBlock(kind: .quote(isFirst: true, isLast: true), items: [text])
        case let .steps(items, start) where !items.isEmpty: ProseBlock(kind: .steps(start: start), items: items)
        case let .quote(slice): ProseBlock(kind: .quote(isFirst: slice.isFirst, isLast: slice.isLast), items: [slice.text])
        default: nil
        }
    }
}

/// Fonts and colours of an answer's prose. The colours come from the app's palette (`ProseStyle.app`), so that the
/// text view matches the cards; this file does not depend on the theme.
struct ProseStyle {
    var typeSize: DynamicTypeSize = .large
    let ink: ProseColor
    let secondary: ProseColor
    let tertiary: ProseColor

    static let barWidth = TextMetrics.quoteBarWidth
    /// Gap between a list's marker and its text.
    static let markerGap = Spacing.xs
    static let blockGap: CGFloat = 10
    /// A heading sits this far lower than the other blocks, as the `Text` it replaces did.
    static let headingLift = Spacing.xxs
    /// A heading's glyphs sit this much higher in its text view line than in a `Text` line, which the space above it
    /// takes back and the space under it gives up (measured against the `Text` rendering on each platform).
    static let headingSettle: CGFloat = {
        #if canImport(UIKit)
        1.5
        #else
        3.25
        #endif
    }()

    func font(_ style: ProseFont.TextStyle) -> ProseFont {
        #if canImport(UIKit)
        UIFont.preferredFont(forTextStyle: style, compatibleWith: UITraitCollection(preferredContentSizeCategory: typeSize.contentSizeCategory))
        #else
        NSFont.preferredFont(forTextStyle: style)
        #endif
    }

    var body: ProseFont { font(.body) }

    /// The text styles of the prose, each with the SwiftUI font its `Text` had.
    enum Role: Hashable {
        case body
        case heading(level: Int)

        var swiftUIFont: Font {
            switch self {
            case .body: .body
            case let .heading(level): level <= 1 ? .title2.bold() : level == 2 ? .title3.bold() : .headline
            }
        }
    }

    func font(for role: Role) -> ProseFont {
        switch role {
        case .body: body
        case let .heading(level): heading(level: level)
        }
    }

    /// TextKit lays lines out taller than the `Text` the prose replaces (it rounds ascent and descent up), so the
    /// spacing between lines gives back what each line gained: the pitch of a paragraph stays the same.
    @MainActor
    func lineSpacing(for role: Role) -> CGFloat {
        max(0, TextMetrics.lineSpacing - (ProseProbe.kitLine(font(for: role)) - ProseProbe.textLine(role, typeSize: typeSize)))
    }

    /// What a one-line paragraph takes in the text view beyond the `Text` line it replaces. TextKit keeps the line spacing
    /// under the last line of a paragraph too, which a `Text` does not.
    @MainActor
    func excess(role: Role, lineSpacing: CGFloat) -> CGFloat {
        ProseProbe.kitLine(font(for: role)) - ProseProbe.textLine(role, typeSize: typeSize) + lineSpacing
    }

    func heading(level: Int) -> ProseFont {
        switch level {
        case ...1: Self.bold(font(.title2))
        case 2: Self.bold(font(.title3))
        default: font(.headline)
        }
    }

    var code: ProseFont {
        let size = font(.callout).pointSize
        #if canImport(UIKit)
        return UIFont.monospacedSystemFont(ofSize: size, weight: .regular)
        #else
        return NSFont.monospacedSystemFont(ofSize: size, weight: .regular)
        #endif
    }

    var stepNumber: ProseFont {
        let size = body.pointSize
        #if canImport(UIKit)
        return UIFont.monospacedDigitSystemFont(ofSize: size, weight: .semibold)
        #else
        return NSFont.monospacedDigitSystemFont(ofSize: size, weight: .semibold)
        #endif
    }

    static func bold(_ font: ProseFont) -> ProseFont { with(font, bold: true, italic: false) }

    static func with(_ font: ProseFont, bold: Bool, italic: Bool) -> ProseFont {
        #if canImport(UIKit)
        var traits = font.fontDescriptor.symbolicTraits
        if bold { traits.insert(.traitBold) }
        if italic { traits.insert(.traitItalic) }
        guard let descriptor = font.fontDescriptor.withSymbolicTraits(traits) else { return font }
        return UIFont(descriptor: descriptor, size: font.pointSize)
        #else
        var traits = font.fontDescriptor.symbolicTraits
        if bold { traits.insert(.bold) }
        if italic { traits.insert(.italic) }
        return NSFont(descriptor: font.fontDescriptor.withSymbolicTraits(traits), size: font.pointSize) ?? font
        #endif
    }
}

extension DynamicTypeSize {
    #if canImport(UIKit)
    var contentSizeCategory: UIContentSizeCategory {
        switch self {
        case .xSmall: .extraSmall
        case .small: .small
        case .medium: .medium
        case .large: .large
        case .xLarge: .extraLarge
        case .xxLarge: .extraExtraLarge
        case .xxxLarge: .extraExtraExtraLarge
        case .accessibility1: .accessibilityMedium
        case .accessibility2: .accessibilityLarge
        case .accessibility3: .accessibilityExtraLarge
        case .accessibility4: .accessibilityExtraExtraLarge
        case .accessibility5: .accessibilityExtraExtraExtraLarge
        @unknown default: .large
        }
    }
    #endif
}

extension NSAttributedString.Key {
    /// On the line break between two blocks, so that a copy keeps the blank line between paragraphs.
    static let proseBlockBreak = NSAttributedString.Key("nuo.proseBlockBreak")
    /// On a quote's characters: whether it starts and ends in this text (its bar is rounded there).
    static let proseQuote = NSAttributedString.Key("nuo.proseQuote")
}

/// What a run of blocks looks like in its text view.
struct ProseDocument {
    let text: NSAttributedString
    /// Room above and under the text that the `Text` views it replaces left around it.
    let topInset: CGFloat
    let bottomInset: CGFloat
}

enum ProseText {
    /// Line separator inside a paragraph: the soft line break of a block, which takes no paragraph spacing.
    static let softBreak = "\u{2028}"

    /// `render` gives the inline markup of one item as an `AttributedString`; `streamingTail` is true for the very
    /// last item of an answer still arriving, which must not be cached.
    @MainActor
    static func document(
        _ blocks: [ProseBlock], style: ProseStyle, streaming: Bool,
        render: (_ markdown: String, _ streamingTail: Bool) -> AttributedString
    ) -> ProseDocument {
        let result = NSMutableAttributedString()
        var first = true
        var topInset: CGFloat = 0
        var bottomInset: CGFloat = 0
        var previousExcess: CGFloat = 0
        for (blockIndex, block) in blocks.enumerated() {
            let lastBlock = blockIndex == blocks.count - 1
            let markerWidth = Self.markerWidth(block, style: style)
            for (itemIndex, item) in block.items.enumerated() {
                let tail = streaming && lastBlock && itemIndex == block.items.count - 1
                let inline = render(item, tail)
                if !first {
                    // The line break after a paragraph belongs to it, spacing included: the next paragraph's is its own.
                    var attributes = terminatorAttributes(of: result)
                    if itemIndex == 0 { attributes[.proseBlockBreak] = true }
                    result.append(NSAttributedString(string: "\n", attributes: attributes))
                }
                // The gap a `Text` stack had, less what the paragraph above already takes in the text view.
                let gap: CGFloat
                if itemIndex > 0 {
                    gap = TextMetrics.listItemGap
                } else if case .heading = block.kind {
                    gap = ProseStyle.blockGap + ProseStyle.headingLift + ProseStyle.headingSettle
                } else {
                    gap = ProseStyle.blockGap
                }
                let spacing = first ? 0 : max(0, gap - previousExcess)
                if first, case .heading = block.kind { topInset = ProseStyle.headingLift + ProseStyle.headingSettle }
                let paragraph = Self.paragraph(block, itemIndex: itemIndex, markerWidth: markerWidth, spacing: spacing, style: style, inline: inline)
                result.append(paragraph.text)
                previousExcess = paragraph.excess
                if case .heading = block.kind { previousExcess += ProseStyle.headingSettle }
                first = false
            }
            if lastBlock, case let .quote(_, isLast) = block.kind, !isLast { bottomInset = TextMetrics.lineSpacing }
        }
        return ProseDocument(text: result, topInset: topInset, bottomInset: bottomInset)
    }

    private static func terminatorAttributes(of text: NSAttributedString) -> [NSAttributedString.Key: Any] {
        guard text.length > 0 else { return [:] }
        let last = text.attributes(at: text.length - 1, effectiveRange: nil)
        var result: [NSAttributedString.Key: Any] = [:]
        for key in [NSAttributedString.Key.font, .foregroundColor, .paragraphStyle, .proseQuote] {
            if let value = last[key] { result[key] = value }
        }
        return result
    }

    private static func markerWidth(_ block: ProseBlock, style: ProseStyle) -> CGFloat {
        switch block.kind {
        case .bullets:
            return Spacing.sm
        case let .steps(start):
            let attributes: [NSAttributedString.Key: Any] = [.font: style.stepNumber]
            let widest = block.items.indices.map { NSAttributedString(string: "\($0 + start).", attributes: attributes).size().width }.max() ?? 0
            return max(Spacing.sm, ceil(widest))
        default:
            return 0
        }
    }

    @MainActor
    private static func paragraph(
        _ block: ProseBlock, itemIndex: Int, markerWidth: CGFloat, spacing: CGFloat, style: ProseStyle, inline: AttributedString
    ) -> (text: NSAttributedString, excess: CGFloat) {
        let paragraphStyle = NSMutableParagraphStyle()
        paragraphStyle.paragraphSpacingBefore = spacing
        paragraphStyle.lineBreakMode = .byWordWrapping
        let role: ProseStyle.Role
        let base: ProseFont
        let color: ProseColor
        var lead = NSAttributedString()
        switch block.kind {
        case let .heading(level):
            role = .heading(level: level)
            base = style.font(for: role)
            color = style.ink
        case .paragraph:
            role = .body
            base = style.font(for: role)
            color = style.ink
            paragraphStyle.lineSpacing = style.lineSpacing(for: role)
        case .bullets:
            role = .body
            base = style.font(for: role)
            color = style.ink
            paragraphStyle.lineSpacing = style.lineSpacing(for: role)
            lead = NSAttributedString(string: "\u{2022}\t", attributes: [.font: base, .foregroundColor: style.tertiary])
            indent(paragraphStyle, markerWidth: markerWidth)
        case let .steps(start):
            role = .body
            base = style.font(for: role)
            color = style.ink
            paragraphStyle.lineSpacing = style.lineSpacing(for: role)
            lead = NSAttributedString(string: "\(itemIndex + start).\t", attributes: [.font: style.stepNumber, .foregroundColor: style.secondary])
            indent(paragraphStyle, markerWidth: markerWidth)
        case .quote:
            role = .body
            base = style.font(for: role)
            color = style.secondary
            paragraphStyle.lineSpacing = style.lineSpacing(for: role)
            let inset = ProseStyle.barWidth + Spacing.sm
            paragraphStyle.firstLineHeadIndent = inset
            paragraphStyle.headIndent = inset
        }
        let body = convert(inline, base: base, color: color, style: style)
        let out = NSMutableAttributedString(attributedString: lead)
        out.append(body)
        out.addAttribute(.paragraphStyle, value: paragraphStyle, range: NSRange(location: 0, length: out.length))
        if case let .quote(isFirst, isLast) = block.kind {
            out.addAttribute(.proseQuote, value: (isFirst ? 1 : 0) | (isLast ? 2 : 0), range: NSRange(location: 0, length: out.length))
        }
        return (out, style.excess(role: role, lineSpacing: paragraphStyle.lineSpacing))
    }

    private static func indent(_ paragraph: NSMutableParagraphStyle, markerWidth: CGFloat) {
        let text = markerWidth + ProseStyle.markerGap
        paragraph.firstLineHeadIndent = 0
        paragraph.headIndent = text
        paragraph.tabStops = [NSTextTab(textAlignment: .left, location: text, options: [:])]
        paragraph.defaultTabInterval = text
    }

    /// The inline markup as platform attributes: the SwiftUI font and colour attributes of an `AttributedString` do not
    /// survive the bridge, so each run is rebuilt from its intent, link and colours.
    static func convert(_ inline: AttributedString, base: ProseFont, color: ProseColor, style: ProseStyle) -> NSAttributedString {
        let result = NSMutableAttributedString()
        for run in inline.runs {
            let text = String(inline[run.range].characters).replacingOccurrences(of: "\n", with: softBreak)
            let intent = run.inlinePresentationIntent ?? []
            var attributes: [NSAttributedString.Key: Any] = [.foregroundColor: color]
            if intent.contains(.code) {
                attributes[.font] = style.code
            } else {
                attributes[.font] = ProseStyle.with(base, bold: intent.contains(.stronglyEmphasized), italic: intent.contains(.emphasized))
            }
            if intent.contains(.strikethrough) { attributes[.strikethroughStyle] = NSUnderlineStyle.single.rawValue }
            if let foreground = run.foregroundColor { attributes[.foregroundColor] = ProseColor(foreground) }
            if let background = run.backgroundColor { attributes[.backgroundColor] = ProseColor(background) }
            if run.underlineStyle != nil { attributes[.underlineStyle] = NSUnderlineStyle.single.rawValue }
            if let link = run.link { attributes[.link] = link }
            result.append(NSAttributedString(string: text, attributes: attributes))
        }
        return result
    }

    /// What a copy puts on the pasteboard: paragraphs apart by a blank line, list markers kept, no soft-break or
    /// non-breaking characters.
    static func plainText(_ text: NSAttributedString, range: NSRange) -> String {
        let range = NSIntersectionRange(range, NSRange(location: 0, length: text.length))
        guard range.length > 0 else { return "" }
        var out = ""
        text.enumerateAttribute(.proseBlockBreak, in: range) { value, run, _ in
            var piece = (text.string as NSString).substring(with: run)
            piece = piece.replacingOccurrences(of: softBreak, with: "\n")
                .replacingOccurrences(of: "\u{00A0}", with: " ")
                .replacingOccurrences(of: "\t", with: " ")
            if value != nil { piece = piece.replacingOccurrences(of: "\n", with: "\n\n") }
            out += piece
        }
        return out
    }
}

extension ProseText {
    /// Room the `Text` views this replaces left above a heading and under a quote that goes on in the next row.
    @MainActor
    static func insets(_ blocks: [ProseBlock], style: ProseStyle) -> (top: CGFloat, bottom: CGFloat) {
        var top: CGFloat = 0
        var bottom: CGFloat = 0
        if case .heading? = blocks.first?.kind { top = ProseStyle.headingLift + ProseStyle.headingSettle }
        if let last = blocks.last {
            let role: ProseStyle.Role
            switch last.kind {
            case let .heading(level): role = .heading(level: level)
            default:
                role = .body
            }
            // The run is pulled up by what its last line takes beyond a `Text` line. The text view's measured height leaves
            // out the spacing under that line (paragraph positions do not), so only the line itself counts. A quote that
            // goes on in the next row keeps its bar running through the gap instead.
            bottom = -style.excess(role: role, lineSpacing: 0)
            if case let .quote(_, isLast) = last.kind, !isLast { bottom += TextMetrics.lineSpacing }
        }
        return (top, bottom)
    }
}

/// Replaces only what differs between a text storage and the text that should replace it: while an answer streams, the
/// start of it stays put, and so does a selection there.
enum ProseStorage {
    /// Returns the length of the start that was kept.
    @discardableResult
    static func update(_ storage: NSTextStorage, to new: NSAttributedString) -> Int {
        guard !storage.isEqual(to: new) else { return storage.length }
        let old = storage.string as NSString
        let next = new.string as NSString
        var kept = 0
        let limit = min(old.length, next.length)
        while kept < limit, old.character(at: kept) == next.character(at: kept) { kept += 1 }
        if kept > 0, UTF16.isLeadSurrogate(old.character(at: kept - 1)) { kept -= 1 }
        var location = 0
        while location < kept {
            var oldRun = NSRange()
            var newRun = NSRange()
            let range = NSRange(location: 0, length: kept)
            let oldAttributes = storage.attributes(at: location, longestEffectiveRange: &oldRun, in: range)
            let newAttributes = new.attributes(at: location, longestEffectiveRange: &newRun, in: range)
            if !NSDictionary(dictionary: oldAttributes).isEqual(to: newAttributes) {
                kept = location
                break
            }
            location += max(1, min(oldRun.length - (location - oldRun.location), newRun.length - (location - newRun.location)))
        }
        storage.beginEditing()
        storage.replaceCharacters(
            in: NSRange(location: kept, length: storage.length - kept),
            with: new.attributedSubstring(from: NSRange(location: kept, length: new.length - kept)))
        storage.endEditing()
        return kept
    }
}

/// Heights of one line of text, measured once instead of assumed: in the text view's own layout (TextKit rounds
/// ascent and descent up) and in the `Text` the prose replaces.
@MainActor
enum ProseProbe {
    private static var kit: [String: CGFloat] = [:]
    private static var text: [String: CGFloat] = [:]

    static func kitLine(_ font: ProseFont) -> CGFloat {
        let key = "\(font.fontName)|\(font.pointSize)"
        if let cached = kit[key] { return cached }
        let content = NSTextContentStorage()
        let layout = NSTextLayoutManager()
        content.addTextLayoutManager(layout)
        let container = NSTextContainer(size: CGSize(width: 10_000, height: CGFloat.greatestFiniteMagnitude))
        container.lineFragmentPadding = 0
        layout.textContainer = container
        content.textStorage?.setAttributedString(NSAttributedString(string: "Ag", attributes: [.font: font]))
        layout.ensureLayout(for: layout.documentRange)
        let height = layout.usageBoundsForTextContainer.height
        kit[key] = height
        return height
    }

    static func textLine(_ role: ProseStyle.Role, typeSize: DynamicTypeSize) -> CGFloat {
        let key = "\(role)|\(typeSize)"
        if let cached = text[key] { return cached }
        let view = SwiftUI.Text("Ag").font(role.swiftUIFont).dynamicTypeSize(typeSize)
        #if canImport(UIKit)
        let height = UIHostingController(rootView: view).sizeThatFits(in: CGSize(width: 10_000, height: 10_000)).height
        #else
        let height = NSHostingView(rootView: view).fittingSize.height
        #endif
        text[key] = height
        return height
    }
}

// A selection that runs over several text views (`ProseReach`).
extension ProseText {
    /// What a view holds of a drag that started in `origin` and is now at `pointer`, all measured downwards.
    static func reach(
        top: CGFloat, bottom: CGFloat, origin: (top: CGFloat, bottom: CGFloat), pointer: CGFloat, length: Int, index: () -> Int
    ) -> NSRange? {
        if top >= origin.bottom, pointer > top {
            let end = pointer >= bottom ? length : min(index(), length)
            return end > 0 ? NSRange(location: 0, length: end) : nil
        }
        if bottom <= origin.top, pointer < bottom {
            let start = pointer <= top ? 0 : min(index(), length)
            return start < length ? NSRange(location: start, length: length - start) : nil
        }
        return nil
    }

    /// The texts of the views one under the other: a list that went on in the next row keeps its lines together.
    static func joined(_ texts: [String]) -> String {
        texts.filter { !$0.isEmpty }.reduce(into: "") { result, text in
            if !result.isEmpty {
                let last = result.split(separator: "\n").last ?? "", first = text.split(separator: "\n").first ?? ""
                result += isItem(last) && isItem(first) ? "\n" : "\n\n"
            }
            result += text
        }
    }

    private static func isItem(_ line: Substring) -> Bool {
        line.hasPrefix("\u{2022} ") || line.prefixMatch(of: #/\d+\. /#) != nil
    }
}
