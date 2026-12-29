import Foundation
import Testing

struct IdeasTests {
    private func list() throws -> IdeaList {
        try NuoJSON.decoder().decode(IdeaList.self, from: Data(#"""
        {"subjects":[{"id":"r","name":"Recettes","emoji":"🍝","kind":"recipe","count":1},{"id":"d","name":"Déco","emoji":"🪴","kind":"garden","count":2},{"id":"v","name":"Voyages","emoji":"🌍","kind":"travel","count":0}],
         "ideas":[
          {"id":"1","title":"Pâtes au citron","status":"filed","subject":"Recettes","summary":"Une seule poêle","author":"demo","url":"https://www.instagram.com/reel/AAAAAA/","savedAt":"2026-12-29T18:00:00.000Z"},
          {"id":"2","title":"Étagère d'angle","status":"asking","url":"https://www.instagram.com/p/BBBBBB/","savedAt":"2026-12-28T18:00:00.000Z","question":{"text":"Déco ou bricolage ?","options":[{"label":"Déco","subject":"d"}]}},
          {"id":"3","title":"Publication Instagram","status":"reading","url":"javascript:alert(1)","savedAt":"2026-12-27T18:00:00.000Z","imported":true}],
         "import":{"total":10,"read":3,"unreadable":2},"moment":{"id":"1","when":"evening"},"nudges":true}
        """#.utf8))
    }

    @Test func theGatewaysListIsRead() throws {
        let list = try list()
        #expect(list.subjects[1].kind == .other)
        #expect(list.shelves.map(\.id) == ["d", "r"])
        #expect(list.asking.map(\.id) == ["2"])
        #expect(list.reading.isEmpty)
        #expect(list.filed.map(\.id) == ["1"])
        #expect(list.import?.treated == 5)
        #expect(list.subject(of: list.ideas[0])?.emoji == "🍝")
        #expect(list.ideas[2].link == nil)
    }

    @Test func theSearchIgnoresAccentsAndCase() throws {
        let list = try list()
        #expect(list.search("PATES poele").map(\.id) == ["1"])
        #expect(list.search("etagere").map(\.id) == ["2"])
        #expect(list.search("pâtes lisbonne").isEmpty)
        #expect(list.search("  ").isEmpty)
    }

    @Test func theScreenKeepsUpOnlyWhileSomethingIsRead() throws {
        var list = try list()
        #expect(list.refreshDelay == .seconds(45))
        list.ideas[2].imported = nil
        #expect(list.refreshDelay == .seconds(4))
        list.ideas.removeLast()
        list.import = nil
        #expect(list.refreshDelay == nil)
    }

    @Test func aRecipeGoesToTheCookingScreen() throws {
        let idea = try NuoJSON.decoder().decode(Idea.self, from: Data(#"""
        {"id":"1","title":"Pâtes au citron","status":"filed","subject":"Recettes","url":"https://www.instagram.com/reel/AAAAAA/","savedAt":"2026-12-29T18:00:00.000Z","kind":"recipe","used":["groceries"],
         "details":{"recipe":{"name":"Pâtes","servings":2,"time":15,"ingredients":[{"name":"Citron","quantity":1}],"steps":[{"text":"Cuire","timer":9}]},"estimated":"les quantités"}}
        """#.utf8))
        let recipe = try #require(idea.cooking)
        #expect(recipe.servings == 2)
        #expect(recipe.time?.number == 15)
        #expect(recipe.steps == [RecipeStep(text: "Cuire", timer: 9)])
        #expect(idea.used == ["groceries"])
        #expect(idea.wardrobe == nil)
    }

    @Test func eachOutfitKeepsItsGarmentsAndTheirPlace() throws {
        let details = try NuoJSON.decoder().decode(IdeaDetails.self, from: Data(#"""
        {"clothes":[{"name":"Pull","colors":[],"look":1},{"name":"Blouson","colors":["Marine"],"brand":"Suitsupply","model":"Blouson zippé","look":2},{"name":"Chino","colors":[],"look":1}]}
        """#.utf8))
        #expect(details.looks.map(\.number) == [1, 2])
        #expect(details.looks[0].pieces.map(\.index) == [0, 2])
        #expect(details.looks[1].pieces[0].garment.wanted == "Blouson (Suitsupply · Blouson zippé)")
        // From a gateway before the outfits: one, without a number.
        #expect(IdeaDetails(clothes: [.init(name: "Pull", colors: [])]).looks.map(\.pieces.count) == [1])
        #expect(IdeaDetails().looks.isEmpty)
    }

    @Test func aPostIsKnownByItsLink() {
        let taken = [
            "https://www.instagram.com/reel/DEMOlemon15/?igsh=abc", "https://instagram.com/p/DEMOlemon15", "https://www.instagram.com/someone/reel/DEMOlemon15/",
            "https://www.instagram.com/share/reel/BAdemo123", "https://www.instagram.com/share/BAdemo123/",
        ]
        for link in taken { #expect(IdeaLink.isPost(URL(string: link)!), "\(link)") }
        let refused = [
            "https://www.instagram.com/someone/", "https://www.instagram.com/stories/someone/123456/", "https://instagram.com.example.org/reel/DEMOlemon15/",
            "https://www.instagram.com:8443/reel/DEMOlemon15/", "ftp://www.instagram.com/reel/DEMOlemon15/",
        ]
        for link in refused { #expect(!IdeaLink.isPost(URL(string: link)!), "\(link)") }
    }

    @Test func onlyOnePostAtATimeIsKept() {
        let one = "https://www.instagram.com/reel/DEMOlemon15/?igsh=abc"
        #expect(IdeaLink.only(in: ["Regarde ça \(one)", "https://www.instagram.com/p/DEMOlemon15/"])?.absoluteString == one)
        #expect(IdeaLink.only(in: [one, "https://www.instagram.com/reel/DEMOother99/"]) == nil)
        #expect(IdeaLink.only(in: ["https://example.org/a"]) == nil)
        #expect(IdeaLink.only(in: []) == nil)
    }
}
