import Foundation
import Testing

struct IdeasCardTests {
    private let id = "0b1c2d3e-0000-4000-8000-000000000001"

    @Test func theIdeasBroughtBackAreRead() {
        let text = """
        Deux idées pour ce soir.
        ::ideas {"title":"Pour ce soir","items":[{"id":"\(id)","title":"Pâtes au citron","subject":"Recettes","image":"/api/data/files?path=idees%2Fa%2Fimage.jpg","why":"Tu as déjà les pâtes."},{"id":"../settings","title":"Non"},{"id":"\(id)"}]}
        """
        let idea = IdeaPayload(id: id, title: "Pâtes au citron", subject: "Recettes", image: "/api/data/files?path=idees%2Fa%2Fimage.jpg", why: "Tu as déjà les pâtes.")
        #expect(ResponseBlockParser.parse(text) == [.paragraph("Deux idées pour ce soir."), .ideas(IdeasPayload(title: "Pour ce soir", items: [idea]))])
        #expect(idea.link?.absoluteString == "nuo://ideas/\(id)")
    }

    @Test func aCardWithoutAnIdeaStaysText() {
        let line = #"::ideas {"title":"Rien","items":[]}"#
        #expect(ResponseBlockParser.parse(line) == [.paragraph(line)])
    }
}
