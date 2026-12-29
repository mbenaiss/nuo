import Foundation
import Testing

struct ArticlesCardTests {
    private let damavand = ArticlePayload(
        name: "Damavand", brand: "Napapijri", price: "78 €", oldPrice: "130 €", badge: nil,
        image: "https://cdn.lumen.example/damavand.jpg", url: "https://www.lumen.example/damavand",
        colors: [ArticleColor(name: "noir", hex: 0x1E1E23)], facts: [FactItem(key: "Matière", value: "100 % laine")], note: nil)

    @Test func pullsFoundOnTheWebBecomeOneCarousel() {
        let text = #"""
        Oui, et plusieurs sont à moins de 80 €.
        ::articles {"title":"2 pulls, de 65 à 78 €","items":[{"name":"Damavand","brand":"Napapijri","price":"78 €","oldPrice":"130 €","image":"https://cdn.lumen.example/damavand.jpg","url":"https://www.lumen.example/damavand","colors":[{"name":"noir","hex":"#1E1E23"}],"facts":[{"label":"Matière","value":"100 % laine"}]},{"name":"Pull col zippé","brand":"Galeries Lafayette","price":"65 €","badge":"Le moins cher","colors":["noir","marine"]}]}
        """#
        #expect(ResponseBlockParser.parse(text) == [
            .paragraph("Oui, et plusieurs sont à moins de 80 €."),
            .articles(ArticlesPayload(title: "2 pulls, de 65 à 78 €", items: [
                damavand,
                ArticlePayload(name: "Pull col zippé", brand: "Galeries Lafayette", price: "65 €", badge: "Le moins cher",
                               colors: [ArticleColor(name: "noir"), ArticleColor(name: "marine")]),
            ])),
        ])
    }

    @Test func articlesGivenOneByOneOrInACarouselAreGrouped() {
        let names = ["Damavand", "Pull col zippé"]
        let expected = [ResponseBlock.articles(ArticlesPayload(title: nil, items: names.map { ArticlePayload(name: $0, price: "78 €") }))]
        #expect(ResponseBlockParser.parse("""
        ::article {"name":"Damavand","price":"78 €"}
        ::article {"name":"Pull col zippé","price":"78 €"}
        """) == expected)
        #expect(ResponseBlockParser.parse(#"::carousel {"kind":"article","items":[{"name":"Damavand","price":"78 €"},{"name":"Pull col zippé","price":"78 €"}]}"#) == expected)
    }

    @Test func aProductOnSaleWithoutBarcodeIsAnArticleAndAFoodStaysAFood() {
        #expect(ResponseBlockParser.parse(#"::product {"name":"Damavand","price":"78 €"}"#)
            == [.articles(ArticlesPayload(title: nil, items: [ArticlePayload(name: "Damavand", price: "78 €")]))])
        #expect(ResponseBlockParser.parse(#"::product {"barcode":"3664346306584","portion_g":20}"#)
            == [.product(ProductPayload(barcode: "3664346306584", portion: 20))])
    }

    @Test func anArticleWithoutANameStaysText() {
        let line = #"::articles {"items":[{"price":"78 €"}]}"#
        #expect(ResponseBlockParser.parse(line) == [.paragraph(line)])
    }

    @Test func pricesAreReadAsShopsWriteThem() {
        #expect(ArticlePayload.amount("65 €") == 65)
        #expect(ArticlePayload.amount("79,99 €") == 79.99)
        #expect(ArticlePayload.amount("1\u{202F}099,90 €") == 1099.9)
        #expect(ArticlePayload.amount("$1,099.90") == 1099.9)
        #expect(ArticlePayload.amount("$1,099") == 1099)
        #expect(ArticlePayload.amount("65 € à 80 €") == nil)
        #expect(ArticlePayload.amount("Prix sur demande") == nil)
    }

    @Test func theDiscountNeedsAHigherOldPrice() {
        #expect(damavand.discount == 40)
        #expect(ArticlePayload(name: "Pull col zippé", price: "71,56 €", oldPrice: "79,95 €").discount == 10)
        #expect(ArticlePayload(name: "Pull col zippé", price: "78 €", oldPrice: "78 €").discount == nil)
        #expect(ArticlePayload(name: "Pull col zippé", price: "78 €").discount == nil)
    }

    @Test func shopImagesAreLoadedOverHTTPSAndOnlyWebLinksOpen() {
        #expect(ArticlePayload.secureImage("//cdn.lumen.example/a.jpg") == "https://cdn.lumen.example/a.jpg")
        #expect(ArticlePayload.secureImage("http://cdn.lumen.example/a.jpg") == "https://cdn.lumen.example/a.jpg")
        #expect(ArticlePayload.secureImage("/api/media/a.jpg") == "/api/media/a.jpg")
        #expect(damavand.link?.host() == "www.lumen.example")
        #expect(ArticlePayload(name: "Damavand", url: "nuo://settings").link == nil)
    }

    private let details = ArticleDetails(
        images: ["//cdn.lumen.example/1.jpg", "https://cdn.lumen.example/2.jpg"], rating: .init(value: 4.6, best: 5, count: 128),
        colors: ["noir"], sizes: [.init(name: "M", available: true), .init(name: "L", available: false), .init(name: "XL")], materials: ["100 % laine"])

    @Test func theShopsPhotosReplaceTheCardsAndOneThatFailsLeaves() {
        #expect(damavand.photos(nil) == ["https://cdn.lumen.example/damavand.jpg"])
        #expect(damavand.photos(details) == ["https://cdn.lumen.example/1.jpg", "https://cdn.lumen.example/2.jpg"])
        #expect(damavand.photos(details, refused: ["https://cdn.lumen.example/1.jpg"]) == ["https://cdn.lumen.example/2.jpg"])
        #expect(damavand.photos(details, refused: ["https://cdn.lumen.example/1.jpg", "https://cdn.lumen.example/2.jpg"]) == ["https://cdn.lumen.example/damavand.jpg"])
        #expect(ArticlePayload(name: "Damavand").photos(nil).isEmpty)
    }

    @Test func factsAreNeverSaidTwice() {
        let page = ArticlePayload(name: "Damavand").rows(details, nil)
        #expect(page.map(\.value).prefix(3) == ["noir", "100 % laine", "M, XL"])
        #expect(page.count == 4)
        // The card's own facts already hold the material and the sizes.
        #expect(damavand.rows(details, nil).map(\.value).prefix(2) == ["noir", "100 % laine"])
        #expect(damavand.rows(details, nil).count == 3)
        let review = ArticleReview(score: 7.5, verdict: "Bon achat", opinion: "Un vrai pull d'hiver.", pros: [], cons: [], facts: [.init(label: "Coupe", value: "droite")], basis: "page")
        #expect(damavand.rows(nil, review) == [FactItem(key: "Coupe", value: "droite")])
    }

    @Test func theGatewaysAnswersAreRead() throws {
        let page = try JSONDecoder().decode(ArticleDetails.self, from: Data(#"{"url":"https://www.lumen.example/damavand","problem":"refuses automated visits","images":[],"colors":[],"sizes":[],"materials":[]}"#.utf8))
        #expect(page.problem != nil && damavand.photos(page) == ["https://cdn.lumen.example/damavand.jpg"])
        let review = try JSONDecoder().decode(ArticleReview.self, from: Data(#"{"score":4,"verdict":"À laisser","opinion":"Trop cher.","pros":[],"cons":["Matière inconnue"],"facts":[],"basis":"card"}"#.utf8))
        #expect(review.level == .poor && review.fromCardOnly)
    }
}
