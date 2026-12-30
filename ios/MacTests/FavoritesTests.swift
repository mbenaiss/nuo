import Foundation
import Testing

struct FavoritesTests {
    /// What is sent for the only card of `text`.
    private func kept(_ text: String) throws -> Favorite {
        let block = try #require(ResponseBlockParser.parse(text).first { !$0.isText })
        return try #require(block.favorite).favorite(in: text, conversationId: "c-1")
    }

    @Test(arguments: [
        #"::article {"name":"Damavand","brand":"Napapijri","price":"78 €","url":"https://www.lumen.example/damavand","colors":[{"name":"noir","hex":"1E1E23"}],"facts":[{"label":"Matière","value":"laine"}]}"#,
        #"::outfit {"id":"t-4","title":"Dîner en ville","occasion":"Samedi soir","pieces":[{"id":"p-1","name":"Pull marine","image":"/api/media/pull.jpg"}]}"#,
        #"::recipe {"name":"Pâtes au citron","servings":2,"time":15,"ingredients":[{"name":"Citron","quantity":1}],"steps":["Cuire","Mélanger"]}"#,
        #"::meal {"name":"Bol de saumon","calories":620}"#,
        #"::workout {"title":"Sortie longue","date":"2026-12-28","distance":"14 km"}"#,
        #"::place {"name":"Miradouro da Graça","address":"Calçada da Graça, Lisboa","rating":4.7}"#,
        #"::flight {"flight":"AF1024","date":"2027-01-08","from":{"code":"CDG","city":"Paris"},"to":{"code":"LIS","city":"Lisbonne"}}"#,
        #"::route {"from":"Lisbonne","to":"Sintra","duration":"40 min","transport":"transit"}"#,
        #"::event {"title":"Expo Vermeer","date":"2027-01-10T15:00:00.000Z","location":"Louvre"}"#,
        #"::contact {"name":"Julie Martin","phone":"+33 6 12 34 56 78"}"#,
        #"::media {"title":"Le guide de Sintra","url":"https://lumen.example/sintra"}"#,
        #"::photos {"title":"Sintra","urls":["https://cdn.lumen.example/1.jpg","https://cdn.lumen.example/2.jpg"]}"#,
        #"::image {"url":"https://cdn.lumen.example/3.jpg","caption":"Le palais"}"#,
        #"::nowplaying {"title":"Saudade","artist":"Cesária Évora"}"#,
        #"::cosmetic {"barcode":"3337875597197","name":"Crème mains"}"#,
        #"::artifact {"title":"Programme","name":"programme.pdf","url":"/api/media/a.pdf"}"#,
        #"::facts {"title":"Visa","items":[["Durée","90 jours"]]}"#,
    ])
    func aKeptCardIsDrawnAgainAsItWas(_ marker: String) throws {
        let favorite = try kept("Voilà :\n\n\(marker)\n\nÇa te va ?")
        #expect(favorite.card == marker)
        #expect(favorite.blocks == ResponseBlockParser.parse(marker))
        #expect(favorite.conversationId == "c-1")
        #expect(!favorite.title.isEmpty)
    }

    @Test(arguments: [
        #"::weather {"location":"Lisbonne","temperature":17}"#,
        #"::stock {"symbol":"AIR","price":"160 €"}"#,
        #"::parcel {"number":"6A123","status":"transit"}"#,
        #"::question {"question":"On part quand ?","options":["Samedi","Dimanche"]}"#,
        #"::callout {"text":"Pense au passeport"}"#,
        #"::facts {"items":[["Durée","90 jours"]]}"#,
        #"::artifact {"title":"Programme","name":"programme.pdf"}"#,
    ])
    func whatOnlyHoldsForAMomentHasNoHeart(_ marker: String) throws {
        let block = try #require(ResponseBlockParser.parse(marker).first)
        #expect(block.favorite == nil)
    }

    @Test func eachArticleOfACarouselIsKeptAlone() throws {
        let text = #"""
        Deux pulls :
        ::articles {"title":"Pulls","items":[
          {"name":"Damavand","price":"78 €","url":"https://lumen.example/a"},
          {"name":"Col roulé","price":"59 €","image":"//cdn.lumen.example/b.jpg","url":"https://lumen.example/b?taille=M&couleur=noir"}
        ]}
        """#
        guard case let .articles(payload) = try #require(ResponseBlockParser.parse(text).last) else { return #expect(Bool(false)) }
        #expect(ResponseBlock.articles(payload).favorite == nil)
        let second = try #require(payload.items[1].favorite).favorite(in: text, conversationId: nil)
        #expect(second.key == "article:https://lumen.example/b?taille=M&couleur=noir")
        #expect(second.article == payload.items[1])
        #expect(second.card?.contains("\n") == false)
        // The same article found again another day, at another price, is the same favorite.
        var again = payload.items[1]
        again.price = "49 €"
        #expect(again.favorite?.key == second.key)
    }

    @Test func anArticleOutsideAMessageWritesItsOwnCard() throws {
        let article = ArticlePayload(
            name: "Veste \"suède\"", brand: "Atelier Nord", price: "349 €", oldPrice: "420 €", badge: "Soldes", image: "https://cdn.lumen.example/v.jpg",
            url: "https://lumen.example/v", colors: [ArticleColor(name: "camel", hex: 0x0B8B5A), ArticleColor(name: "noir")],
            facts: [FactItem(key: "Matière", value: "Suède")], note: "Taille grand\nPrends un S")
        let favorite = try #require(article.favorite).favorite(in: nil, conversationId: nil)
        #expect(favorite.article == article)
        #expect(favorite.detail == "Atelier Nord · 349 €")
    }

    @Test func itemsOfMixedAndSingleKindCarouselsAreFound() throws {
        let text = #"""
        ::carousel {"kind":"place","items":[{"name":"Graça"},{"name":"Alfama","address":"Lisboa"}]}
        ::carousel {"items":[{"type":"recipe","name":"Pastéis"},{"type":"flight","from":"CDG","to":"LIS"}]}
        """#
        let cards = ResponseBlockParser.parse(text).flatMap { block -> [ResponseBlock] in if case let .carousel(items) = block { items } else { [] } }
        #expect(cards.count == 4)
        for card in cards {
            let favorite = try #require(card.favorite).favorite(in: text, conversationId: nil)
            #expect(favorite.blocks == [card])
        }
    }

    @Test func aMarkerMissingItsLastBraceIsClosed() throws {
        let favorite = try kept(#"::recipe {"name":"Soupe","steps":["Mixer"]"#)
        #expect(favorite.card == #"::recipe {"name":"Soupe","steps":["Mixer"]}"#)
    }

    @Test func aPhotoOfABoardIsKeptAsAPhoto() throws {
        let photo = InspirationPayload(id: "3", image: "https://cdn.lumen.example/look.jpg", source: "Pinterest", url: "https://pin.example/3", caption: nil)
        let favorite = try #require(photo.favorite).favorite(in: nil, conversationId: nil)
        #expect(favorite.kind == .photo)
        #expect(favorite.title == "Pinterest")
        #expect(favorite.link?.absoluteString == "https://pin.example/3")
        #expect(favorite.blocks == [.image(ImagePayload(url: photo.image))])
    }

    @Test func anIdeaOpensItsOwnScreen() throws {
        let idea = IdeaPayload(id: "ab-12", title: "Pâtes au citron", subject: "Recettes", image: nil, why: "Pour ce soir")
        let favorite = try #require(idea.favorite).favorite(in: nil, conversationId: nil)
        #expect(favorite.ideaId == "ab-12")
        #expect(favorite.link == nil)
    }

    @Test func aPictureWrittenInItsAddressIsNotSent() {
        let track = NowPlayingPayload(title: "Saudade", artwork: "data:image/png;base64," + String(repeating: "A", count: 5000), isPlaying: false)
        #expect(ResponseBlock.nowPlaying(track).favorite?.image == nil)
        #expect(ResponseBlock.image(ImagePayload(url: "data:" + String(repeating: "A", count: 5000))).favorite == nil)
    }

    @Test func theGatewaysListIsReadAndFiltered() throws {
        let list = try NuoJSON.decoder().decode([Favorite].self, from: Data(#"""
        [{"key":"recipe:pâtes au citron","kind":"recipe","title":"Pâtes au citron","detail":"15 min","savedAt":"2026-12-30T11:00:00.000Z"},
         {"key":"boat:1","kind":"boat","title":"Voilier","url":"nuo://settings","savedAt":"2026-12-29T11:00:00.000Z"},
         {"key":"place:graça|","kind":"place","title":"Graça","card":"::belvedere {\"name\":\"Graça\"}","savedAt":"2026-12-28T11:00:00.000Z"}]
        """#.utf8))
        #expect(list.map(\.kind) == [.recipe, .other, .place])
        #expect(list.kinds == [.recipe, .place, .other])
        #expect(list.matching("PATES citron").map(\.title) == ["Pâtes au citron"])
        #expect(list.matching("", kind: .place).map(\.title) == ["Graça"])
        #expect(list[1].link == nil)
        // A card of a newer app is not shown as text.
        #expect(list[2].blocks.isEmpty)
    }
}
