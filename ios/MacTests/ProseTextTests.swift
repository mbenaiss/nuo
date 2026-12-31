import AppKit
import Foundation
import SwiftUI
import Testing

@MainActor
struct ProseTextTests {
    private func document(_ blocks: [ProseBlock], streaming: Bool = false) -> ProseDocument {
        ProseText.document(blocks, style: ProseStyle.fixture, streaming: streaming) { markdown, _ in inlineMarkdown(markdown) }
    }

    private func copied(_ blocks: [ProseBlock]) -> String {
        let text = document(blocks).text
        return ProseText.plainText(text, range: NSRange(location: 0, length: text.length))
    }

    private let lisbon: [ProseBlock] = [
        ProseBlock(kind: .heading(level: 2), items: ["Morning"]),
        ProseBlock(kind: .bullets, items: ["Coffee at **LX Factory**", "Walk to Belém"]),
        ProseBlock(kind: .paragraph, items: ["Book the tram before 10:00.\nTickets are cheaper online."]),
    ]

    // MARK: Grouping

    @Test func consecutiveProseBlocksFormOneRunAndCardsSplitIt() {
        let pieces: [TranscriptPiece] = [
            .block(.heading(level: 2, text: "Itinerary")),
            .block(.paragraph("Three stops in Lisbon.")),
            .block(.bulletList(["LX Factory", "Belém"])),
            .block(.code(language: "swift", body: "let stops = 3")),
            .block(.numberedSteps(["Book the tram", "Buy the tickets"])),
            .block(.divider),
            .quote(QuoteSlice(text: "Sunset is at 18:42.", isFirst: false, isLast: true)),
        ]
        let segments = ProseGrouping.segments(pieces)
        #expect(segments.count == 5)
        guard case let .prose(first) = segments[0] else { Issue.record("expected prose first"); return }
        #expect(first.map(\.kind) == [.heading(level: 2), .paragraph, .bullets])
        #expect(segments[1] == .piece(pieces[3]))
        guard case let .prose(second) = segments[2] else { Issue.record("expected prose after the code"); return }
        #expect(second.map(\.kind) == [.steps(start: 1)])
        #expect(segments[3] == .piece(.block(.divider)))
        guard case let .prose(third) = segments[4] else { Issue.record("expected the quote"); return }
        #expect(third.map(\.kind) == [.quote(isFirst: false, isLast: true)])
    }

    @Test func aDividerAndACardAreNotProse() {
        #expect(ProseGrouping.block(of: .block(.divider)) == nil)
        #expect(ProseGrouping.block(of: .block(.table(TablePayload(header: ["Bot"], rows: [["Cobot"]])))) == nil)
    }

    @Test func aRowsStepsKeepTheirNumbering() {
        let block = ProseGrouping.block(of: .steps(["Rinse the rice", "Add the chicken"], start: 4))
        #expect(block == ProseBlock(kind: .steps(start: 4), items: ["Rinse the rice", "Add the chicken"]))
        let text = document([block!]).text.string
        #expect(text == "4.\tRinse the rice\n5.\tAdd the chicken")
    }

    // MARK: Attributed text

    @Test func blocksAreSeparatedByLineBreaksNotByViews() {
        #expect(document(lisbon).text.string == "Morning\n\u{2022}\tCoffee at LX Factory\n\u{2022}\tWalk to Belém\nBook the tram before 10:00.\u{2028}Tickets are cheaper online.")
    }

    @Test func gapsBetweenBlocksAreParagraphSpacing() {
        let text = document(lisbon).text
        func spacing(at index: Int) -> CGFloat {
            (text.attribute(.paragraphStyle, at: index, effectiveRange: nil) as! NSParagraphStyle).paragraphSpacingBefore
        }
        let string = text.string as NSString
        #expect(spacing(at: 0) == 0)
        // The gap a stack of `Text` views had, less what the paragraph above already takes in the text view.
        let style = ProseStyle.fixture
        let headingExcess = style.excess(role: .heading(level: 2), lineSpacing: 0)
        #expect(spacing(at: string.range(of: "Coffee").location) == 10 - headingExcess - ProseStyle.headingSettle)
        #expect(spacing(at: string.range(of: "Walk").location) == TextMetrics.listItemGap - bodyExcess)
        #expect(spacing(at: string.range(of: "Book").location) == 10 - bodyExcess)
        #expect(ProseText.insets(lisbon, style: style).top == ProseStyle.headingLift + ProseStyle.headingSettle)
    }

    private var bodyExcess: CGFloat {
        let style = ProseStyle.fixture
        return style.excess(role: .body, lineSpacing: style.lineSpacing(for: .body))
    }

    @Test func aHeadingInTheMiddleSitsLowerThanOtherBlocks() {
        let text = document([ProseBlock(kind: .paragraph, items: ["Intro"]), ProseBlock(kind: .heading(level: 2), items: ["Evening"])]).text
        let style = text.attribute(.paragraphStyle, at: (text.string as NSString).range(of: "Evening").location, effectiveRange: nil) as! NSParagraphStyle
        #expect(style.paragraphSpacingBefore == 14 + ProseStyle.headingSettle - bodyExcess)
    }

    @Test func inlineMarkupBecomesFontsColoursAndLinks() {
        let blocks = [ProseBlock(kind: .paragraph, items: ["Open `lisbon-sunday.md`, **now**, *later* and [the guide](https://example.com/lisbon)."])]
        let text = document(blocks).text
        let string = text.string as NSString
        let code = text.attributes(at: string.range(of: "lisbon-sunday.md").location, effectiveRange: nil)
        #expect((code[.font] as! NSFont).isFixedPitch)
        #expect(code[.backgroundColor] != nil)
        let strong = text.attributes(at: string.range(of: "now").location, effectiveRange: nil)
        #expect((strong[.font] as! NSFont).fontDescriptor.symbolicTraits.contains(.bold))
        let emphasis = text.attributes(at: string.range(of: "later").location, effectiveRange: nil)
        #expect((emphasis[.font] as! NSFont).fontDescriptor.symbolicTraits.contains(.italic))
        let link = text.attributes(at: string.range(of: "the guide").location, effectiveRange: nil)
        #expect(link[.link] as? URL == URL(string: "https://example.com/lisbon"))
    }

    @Test func headingsAreBoldAndLargerThanBody() {
        let text = document([ProseBlock(kind: .heading(level: 1), items: ["Sunday in Lisbon"]), ProseBlock(kind: .paragraph, items: ["Slow day."])]).text
        let heading = text.attribute(.font, at: 0, effectiveRange: nil) as! NSFont
        let body = text.attribute(.font, at: text.length - 1, effectiveRange: nil) as! NSFont
        #expect(heading.pointSize > body.pointSize)
        #expect(heading.fontDescriptor.symbolicTraits.contains(.bold))
    }

    @Test func aQuoteIsIndentedAndMarkedForItsBar() {
        let blocks = [ProseBlock(kind: .quote(isFirst: true, isLast: false), items: ["The queue moves faster after 16:00."])]
        let result = document(blocks)
        let style = result.text.attribute(.paragraphStyle, at: 0, effectiveRange: nil) as! NSParagraphStyle
        #expect(style.headIndent == ProseStyle.barWidth + Spacing.sm)
        #expect(result.text.attribute(.proseQuote, at: 0, effectiveRange: nil) as? Int == 1)
        #expect(ProseText.insets(blocks, style: .fixture).bottom > ProseText.insets([ProseBlock(kind: .quote(isFirst: true, isLast: true), items: ["x"])], style: .fixture).bottom)
    }

    @Test func listItemsHangUnderTheirText() {
        let text = document([ProseBlock(kind: .steps(start: 9), items: ["Book the tram", "Buy the tickets"])]).text
        let style = text.attribute(.paragraphStyle, at: 0, effectiveRange: nil) as! NSParagraphStyle
        #expect(style.firstLineHeadIndent == 0)
        #expect(style.headIndent > Spacing.sm)
        #expect(style.tabStops.first?.location == style.headIndent)
    }

    // MARK: Copy

    @Test func copyKeepsBlankLinesBetweenBlocksAndListMarkers() {
        #expect(copied(lisbon) == "Morning\n\n\u{2022} Coffee at LX Factory\n\u{2022} Walk to Belém\n\nBook the tram before 10:00.\nTickets are cheaper online.")
    }

    @Test func copyOfAPartTakesOnlyWhatIsSelected() {
        let text = document(lisbon).text
        let string = text.string as NSString
        let start = string.range(of: "Walk").location
        let range = NSRange(location: start, length: string.length - start)
        #expect(ProseText.plainText(text, range: range) == "Walk to Belém\n\nBook the tram before 10:00.\nTickets are cheaper online.")
    }

    @Test func copyDropsTheNonBreakingSpacesOfInlineCode() {
        let text = document([ProseBlock(kind: .paragraph, items: ["Run `make mac-test` first."])]).text
        #expect(ProseText.plainText(text, range: NSRange(location: 0, length: text.length)) == "Run make mac-test first.")
    }

    // MARK: Selection over several views

    private func reach(_ top: CGFloat, _ bottom: CGFloat, pointer: CGFloat, index: Int = 40) -> NSRange? {
        ProseText.reach(top: top, bottom: bottom, origin: (top: 200, bottom: 300), pointer: pointer, length: 100) { index }
    }

    @Test func aDragDownTakesTheViewsItPassedAndTheStartOfTheOneItIsIn() {
        #expect(reach(310, 400, pointer: 450) == NSRange(location: 0, length: 100))
        #expect(reach(410, 500, pointer: 450) == NSRange(location: 0, length: 40))
        #expect(reach(510, 600, pointer: 450) == nil)
        #expect(reach(100, 190, pointer: 450) == nil)
    }

    @Test func aDragUpTakesTheEndOfTheViewItIsInAndTheViewsItPassed() {
        #expect(reach(100, 190, pointer: 50) == NSRange(location: 0, length: 100))
        #expect(reach(0, 90, pointer: 50) == NSRange(location: 40, length: 60))
        #expect(reach(0, 90, pointer: 50, index: 100) == nil)
        #expect(reach(310, 400, pointer: 50) == nil)
    }

    @Test func aDragInsideItsOwnViewReachesNoOther() {
        #expect(reach(310, 400, pointer: 250) == nil)
        #expect(reach(100, 190, pointer: 250) == nil)
    }

    @Test func theTextsOfSeveralViewsAreCopiedAsOneAnswer() {
        #expect(ProseText.joined(["Morning", "", "Book the tram."]) == "Morning\n\nBook the tram.")
        #expect(ProseText.joined(["\u{2022} Coffee", "\u{2022} Walk to Belém\n\nEvening"]) == "\u{2022} Coffee\n\u{2022} Walk to Belém\n\nEvening")
        #expect(ProseText.joined(["9. Alfama", "10. Graça"]) == "9. Alfama\n10. Graça")
    }

    // MARK: Streaming

    @Test func anAnswerThatGrowsKeepsItsStartAndTheSelectionIn() {
        let storage = NSTextStorage()
        let early = document([ProseBlock(kind: .paragraph, items: ["Sunset is at 18:42 and the tram"])]).text
        let later = document([ProseBlock(kind: .paragraph, items: ["Sunset is at 18:42 and the tram stops at 23:30."])]).text
        ProseStorage.update(storage, to: early)
        let kept = ProseStorage.update(storage, to: later)
        #expect(kept == early.length)
        #expect(storage.isEqual(to: later))
    }

    @Test func aNewBlockLeavesEarlierParagraphsUntouched() {
        let storage = NSTextStorage()
        let one = document([ProseBlock(kind: .paragraph, items: ["Boarding opens at 12:25."])]).text
        let two = document([
            ProseBlock(kind: .paragraph, items: ["Boarding opens at 12:25."]),
            ProseBlock(kind: .bullets, items: ["Gate B12"]),
        ]).text
        ProseStorage.update(storage, to: one)
        let kept = ProseStorage.update(storage, to: two)
        #expect(kept == one.length)
        #expect(storage.string == "Boarding opens at 12:25.\n\u{2022}\tGate B12")
    }

    @Test func aChangeOfStyleInTheStartReplacesIt() {
        let storage = NSTextStorage()
        let plain = document([ProseBlock(kind: .paragraph, items: ["Gate B12"])]).text
        let heading = document([ProseBlock(kind: .heading(level: 2), items: ["Gate B12"])]).text
        ProseStorage.update(storage, to: plain)
        #expect(ProseStorage.update(storage, to: heading) == 0)
        #expect(storage.isEqual(to: heading))
    }
}

private extension ProseStyle {
    static let fixture = ProseStyle(ink: .labelColor, secondary: .secondaryLabelColor, tertiary: .tertiaryLabelColor)
}

extension Color {
    static let chip = Color(white: 0.9)
    static let accentInk = Color.orange
}
