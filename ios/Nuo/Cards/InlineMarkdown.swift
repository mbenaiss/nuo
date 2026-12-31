import SwiftUI

private final class AttributedBox {
    let value: AttributedString
    init(_ value: AttributedString) { self.value = value }
}

private enum InlineMarkdownCache {
    nonisolated(unsafe) static let shared: NSCache<NSString, AttributedBox> = {
        let cache = NSCache<NSString, AttributedBox>()
        cache.countLimit = 512
        return cache
    }()
}

enum InlineCode {
    /// Non-breaking spaces inside code spans: a span that wraps would split its chip background across two lines.
    static func unbreakable(_ text: AttributedString) -> AttributedString {
        var result = AttributedString()
        for run in text.runs {
            var piece = AttributedString(text[run.range])
            if run.inlinePresentationIntent?.contains(.code) == true, piece.characters.contains(" ") {
                piece = AttributedString(String(piece.characters).replacingOccurrences(of: " ", with: "\u{00A0}"), attributes: run.attributes)
            }
            result.append(piece)
        }
        return result
    }
}

/// `cacheable: false` for text still streaming: every delta is a new string that would push finished ones out.
func inlineMarkdown(_ string: String, cacheable: Bool = true) -> AttributedString {
    let key = string as NSString
    if let cached = InlineMarkdownCache.shared.object(forKey: key) { return cached.value }
    let options = AttributedString.MarkdownParsingOptions(interpretedSyntax: .inlineOnlyPreservingWhitespace)
    var result = (try? AttributedString(markdown: string, options: options)) ?? AttributedString(string)
    result = InlineCode.unbreakable(result)
    for run in result.runs where run.inlinePresentationIntent?.contains(.code) == true {
        result[run.range].font = .system(.callout, design: .monospaced)
        result[run.range].backgroundColor = Color.chip
    }
    for run in result.runs where run.link != nil {
        result[run.range].foregroundColor = Color.accentInk
    }
    if cacheable { InlineMarkdownCache.shared.setObject(AttributedBox(result), forKey: key) }
    return result
}
