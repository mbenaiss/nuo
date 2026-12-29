import Foundation
import Testing

struct OutfitsCardTests {
    @Test func looksMadeOfTheWardrobeAreRead() {
        let text = #"""
        Il fait 6 °C et tu vois un client.
        ::outfits {"title":"Pour aujourd'hui","items":[{"id":"0b1c","title":"Marine et camel","occasion":"Bureau, 6 °C","note":"Le camel réchauffe le marine.","pieces":[{"id":"a1b2","name":"Pull col zippé marine","category":"Pulls","image":"/api/data/files?path=garde_robe%2Fa1b2%2Fphoto.jpg"},{"id":"d4e5","name":"Chino camel"},{"id":"x"}],"missing":["Bottines marron"]}]}
        """#
        let outfit = OutfitPayload(id: "0b1c", title: "Marine et camel", occasion: "Bureau, 6 °C", note: "Le camel réchauffe le marine.", pieces: [
            OutfitPiecePayload(id: "a1b2", name: "Pull col zippé marine", image: "/api/data/files?path=garde_robe%2Fa1b2%2Fphoto.jpg"),
            OutfitPiecePayload(id: "d4e5", name: "Chino camel"),
        ], missing: ["Bottines marron"])
        #expect(ResponseBlockParser.parse(text) == [.paragraph("Il fait 6 °C et tu vois un client."), .outfits(OutfitsPayload(title: "Pour aujourd'hui", items: [outfit]))])
    }

    @Test func aSingleOutfitMayStandWithoutAList() {
        let parsed = ResponseBlockParser.parse(#"::outfit {"title":"Dimanche","pieces":[{"id":"a1b2","name":"Sweat gris"}]}"#)
        #expect(parsed == [.outfits(OutfitsPayload(title: nil, items: [OutfitPayload(title: "Dimanche", pieces: [OutfitPiecePayload(id: "a1b2", name: "Sweat gris")])]))])
    }

    @Test func anOutfitWithoutAPieceStaysText() {
        let line = #"::outfits {"title":"Pour aujourd'hui","items":[{"title":"Rien","pieces":[]}]}"#
        #expect(ResponseBlockParser.parse(line) == [.paragraph(line)])
    }

    @Test func aPieceOpensInTheWardrobe() {
        #expect(OutfitPiecePayload(id: "a1b2", name: "Sweat gris").link?.absoluteString == "nuo://data/garde_robe/a1b2")
        #expect(OutfitPiecePayload(name: "Sweat gris").link == nil)
    }

    @Test func theMessageNamesTheOutfitWorn() {
        #expect(OutfitPayload(title: "Marine et camel", pieces: []).wearing.contains("Marine et camel"))
    }
}
