import Foundation
import Testing

struct InspirationsCardTests {
    private let board = InspirationsPayload(title: "Lesquelles te ressemblent ?", items: [
        InspirationPayload(id: "1", image: "/api/media/m1.jpg", source: "Pinterest", url: "https://www.pinterest.com/pin/1/", caption: "Manteau long, col montant"),
        InspirationPayload(id: "2", image: "/api/media/m2.jpg", source: "Instagram"),
        InspirationPayload(id: "12", image: "https://i.lumen.example/12.jpg"),
    ])

    @Test func aBoardOfPhotosIsRead() {
        let text = #"""
        Voici deux directions.
        ::inspirations {"title":"Lesquelles te ressemblent ?","items":[{"id":1,"image":"/api/media/m1.jpg","source":"Pinterest","url":"https://www.pinterest.com/pin/1/","caption":"Manteau long, col montant"},{"id":2,"image":"/api/media/m2.jpg","source":"Instagram"},{"id":12,"image":"//i.lumen.example/12.jpg"},{"id":13}]}
        """#
        #expect(ResponseBlockParser.parse(text) == [.paragraph("Voici deux directions."), .inspirations(board)])
    }

    @Test func photosWithoutANumberTakeTheirPlaceAndNoneIsUsedTwice() {
        let parsed = ResponseBlockParser.parse(#"::inspirations {"items":[{"image":"/api/media/a.jpg"},{"image":"/api/media/b.jpg"},{"id":2,"image":"/api/media/c.jpg"}]}"#)
        guard case let .inspirations(payload)? = parsed.first else {
            Issue.record("not a board")
            return
        }
        #expect(payload.items.map(\.id) == ["1", "2", "3"])
    }

    @Test func aBoardWithoutPhotosStaysText() {
        let line = #"::inspirations {"title":"Lesquelles ?","items":[]}"#
        #expect(ResponseBlockParser.parse(line) == [.paragraph(line)])
    }

    @Test func theAnswerNamesThePhotosInTheirOrderThenTheComment() {
        #expect(board.message(picked: ["12", "1"], comment: " plutôt en marine \n", others: nil) == "Lesquelles te ressemblent ? → 1, 12, plutôt en marine")
        #expect(board.message(picked: [], comment: "", others: "Montre-m'en d'autres") == "Lesquelles te ressemblent ? → Montre-m'en d'autres")
    }

    @Test func theSentAnswerIsReadBackWithOrWithoutAComment() {
        for comment in ["", "plutôt en marine, sans capuche"] {
            #expect(board.picked(in: board.message(picked: ["1", "12"], comment: comment, others: nil), among: [[board.question]]) == ["1", "12"])
        }
        #expect(board.picked(in: "Aucune, je préfère plus sobre", among: [[board.question]]).isEmpty)
    }
}
