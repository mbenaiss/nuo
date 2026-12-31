import XCTest

final class HeldRepliesTests: XCTestCase {
    func testGivesBackTheReplyWithItsTag() {
        let held = HeldReplies()
        held.keep(["Voyages", "Budget"], tag: "W/\"a\"", for: "/api/bots")
        XCTAssertEqual(held.reply("/api/bots")?.tag, "W/\"a\"")
        XCTAssertEqual(held.reply("/api/bots")?.value as? [String], ["Voyages", "Budget"])
        XCTAssertNil(held.reply("/api/conversations"))
    }

    func testAReplyWithoutATagReplacesTheOneHeld() {
        let held = HeldReplies()
        held.keep(["Voyages"], tag: "W/\"a\"", for: "/api/bots")
        held.keep([String](), tag: nil, for: "/api/bots")
        XCTAssertNil(held.reply("/api/bots"))
    }

    func testKeepsTheLastOnesUsed() {
        let held = HeldReplies(limit: 2)
        held.keep(1, tag: "1", for: "/api/conversations/lisbonne/messages")
        held.keep(2, tag: "2", for: "/api/conversations/porto/messages")
        _ = held.reply("/api/conversations/lisbonne/messages")
        held.keep(3, tag: "3", for: "/api/conversations/seville/messages")
        XCTAssertNotNil(held.reply("/api/conversations/lisbonne/messages"))
        XCTAssertNil(held.reply("/api/conversations/porto/messages"))
        XCTAssertNotNil(held.reply("/api/conversations/seville/messages"))
    }

    func testForgetsAllOfADeletedConversationAndNothingElse() {
        let held = HeldReplies()
        held.keep(1, tag: "1", for: "/api/conversations/c1")
        held.keep(2, tag: "2", for: "/api/conversations/c1/messages")
        held.keep(3, tag: "3", for: "/api/conversations/c10/messages")
        held.forget(under: "/api/conversations/c1")
        XCTAssertNil(held.reply("/api/conversations/c1"))
        XCTAssertNil(held.reply("/api/conversations/c1/messages"))
        XCTAssertNotNil(held.reply("/api/conversations/c10/messages"))
    }
}
