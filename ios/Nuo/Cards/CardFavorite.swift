import Foundation

/// What a heart on a card keeps, and how the same thing is recognized in another answer.
struct CardFavorite: Hashable {
    var key: String
    var kind: FavoriteKind
    var title: String
    var detail: String?
    var image: String?
    var url: String?
    /// The card it draws again.
    var block: ResponseBlock
    /// Its marker, for what is also shown outside a message (an article of an idea) or cut out of a larger card.
    var marker: String?

    private static let longest = 4000

    init?(_ kind: FavoriteKind, id: String?, title: String?, detail: [String?] = [], image: String? = nil, url: String? = nil,
          block: ResponseBlock, marker: String? = nil) {
        guard let title = title?.trimmingCharacters(in: .whitespacesAndNewlines).nilIfEmpty,
              let id = id?.trimmingCharacters(in: .whitespacesAndNewlines).nilIfEmpty, id.utf16.count <= Self.longest else { return nil }
        key = "\(kind.rawValue):\(id)"
        self.kind = kind
        self.title = title
        self.detail = detail.compactMap { $0?.nilIfEmpty }.joined(separator: " · ").nilIfEmpty
        // The gateway refuses an address longer than this, such as a picture written in the address itself.
        self.image = image.flatMap { $0.utf16.count <= Self.longest ? $0 : nil }
        self.url = url.flatMap { $0.utf16.count <= Self.longest ? $0 : nil }
        self.block = block
        self.marker = marker
    }

    /// The favorite to send; `text` is the message that shows the card.
    func favorite(in text: String?, conversationId: String?, now: Date = .now) -> Favorite {
        Favorite(key: key, kind: kind, title: title, detail: detail, image: image, url: url,
                 card: text.flatMap { ResponseBlockParser.source(of: block, in: $0) } ?? marker,
                 conversationId: conversationId, savedAt: now)
    }
}

extension ResponseBlock {
    /// Nil for what only holds for a moment (weather, a stock, a parcel, a chart), for what waits an answer, and for a card
    /// of several things, whose hearts are on each of them.
    var favorite: CardFavorite? {
        switch self {
        case let .articles(payload): payload.items.count == 1 ? payload.items[0].favorite : nil
        case let .outfits(payload): payload.items.count == 1 ? payload.items[0].favorite : nil
        case let .ideas(payload): payload.items.count == 1 ? payload.items[0].favorite : nil
        case let .recipe(recipe):
            CardFavorite(.recipe, id: recipe.name.lowercased(), title: recipe.name, detail: [recipe.time?.plain, recipe.calories?.plain], block: self)
        case let .meal(meal):
            CardFavorite(.meal, id: meal.name?.lowercased(), title: meal.name, detail: [meal.calories?.plain], block: self)
        case let .workout(workout):
            CardFavorite(.workout, id: Self.id(workout.title ?? workout.sport, workout.date, workout.time), title: workout.title ?? workout.sport?.capitalized,
                         detail: [workout.duration?.plain, workout.distance?.plain], block: self)
        case let .place(place):
            CardFavorite(.place, id: Self.id(place.name, place.address), title: place.name, detail: [place.category, place.address], url: place.url, block: self)
        case let .flight(trip):
            CardFavorite(.trip, id: Self.id(trip.number, trip.date, trip.fromCode, trip.toCode),
                         title: "\(trip.fromCity ?? trip.fromCode) → \(trip.toCity ?? trip.toCode)", detail: [trip.number, trip.date, trip.departure], url: trip.url, block: self)
        case let .route(route):
            CardFavorite(.trip, id: Self.id(route.from, route.to, route.transport), title: "\(route.from) → \(route.to)", detail: [route.duration, route.distance],
                         url: route.mapsURL?.absoluteString, block: self)
        case let .event(event):
            CardFavorite(.event, id: Self.id(event.title, event.date), title: event.title, detail: [event.day, event.location], url: event.joinURL, block: self)
        case let .contact(contact):
            CardFavorite(.contact, id: Self.id(contact.name, contact.phone, contact.email), title: contact.name,
                         detail: [contact.organization, contact.phone ?? contact.email], block: self)
        case let .media(media):
            CardFavorite(.link, id: media.url ?? media.title, title: media.title, detail: [media.subtitle], url: media.url, block: self)
        case let .photos(photos):
            CardFavorite(.photo, id: photos.urls.first, title: photos.title ?? String(localized: "Photos"), detail: [photos.subtitle], image: photos.urls.first, block: self)
        case let .image(image):
            CardFavorite(.photo, id: image.url, title: image.caption ?? String(localized: "Photo"), image: image.url, block: self)
        case let .nowPlaying(track):
            CardFavorite(.music, id: Self.id(track.title, track.artist), title: track.title, detail: [track.artist, track.album], image: track.artwork, url: track.url, block: self)
        case let .cosmetic(product):
            CardFavorite(.product, id: product.barcode, title: product.name, detail: [product.brand], image: product.image, block: self)
        case let .artifact(file):
            // Without an address the file is still being published, or failed.
            CardFavorite(.file, id: file.url, title: file.title, detail: [file.name], url: file.url, block: self)
        case let .facts(facts):
            CardFavorite(.other, id: facts.title.map { title in ([title] + facts.items.map(\.key)).joined(separator: "|") }, title: facts.title,
                         detail: [facts.items.first.map { "\($0.key) \($0.value)" }], block: self)
        default: nil
        }
    }

    private static func id(_ parts: String?...) -> String? {
        let parts = parts.map { $0?.lowercased() ?? "" }
        return parts.allSatisfy(\.isEmpty) ? nil : parts.joined(separator: "|")
    }
}

extension ArticlePayload {
    var favorite: CardFavorite? {
        CardFavorite(.article, id: url ?? [brand, name].compactMap { $0 }.joined(separator: "|").lowercased(), title: name, detail: [brand, price],
                     image: image, url: url, block: .articles(ArticlesPayload(items: [self])), marker: marker)
    }

    private var marker: String? {
        ResponseBlockParser.marker("article", [
            "name": name, "brand": brand, "price": price, "oldPrice": oldPrice, "badge": badge, "image": image, "url": url, "note": note,
            "colors": colors.isEmpty ? nil : colors.map { color in
                color.hex.map { ["name": color.name, "hex": "#" + String(format: "%06X", $0)] } ?? ["name": color.name]
            },
            "facts": facts.isEmpty ? nil : facts.map { ["label": $0.key, "value": $0.value] },
        ])
    }
}

extension OutfitPayload {
    var favorite: CardFavorite? {
        CardFavorite(.outfit, id: id ?? ([title] + pieces.map(\.name)).joined(separator: "|").lowercased(), title: title,
                     detail: [occasion, pieces.map(\.name).joined(separator: ", ")], image: pieces.lazy.compactMap(\.image).first,
                     block: .outfits(OutfitsPayload(items: [self])))
    }
}

extension IdeaPayload {
    var favorite: CardFavorite? {
        CardFavorite(.idea, id: id, title: title, detail: [subject], image: image, url: link?.absoluteString,
                     block: .ideas(IdeasPayload(items: [self])),
                     marker: ResponseBlockParser.marker("idea", ["id": id, "title": title, "subject": subject, "image": image]))
    }
}

extension InspirationPayload {
    /// Kept as a photo: the board it comes from is a question, answered once.
    var favorite: CardFavorite? {
        CardFavorite(.photo, id: image, title: caption ?? source ?? String(localized: "Photo"), detail: [caption == nil ? nil : source], image: image, url: url,
                     block: .image(ImagePayload(url: image, caption: caption)), marker: ResponseBlockParser.marker("image", ["url": image, "caption": caption]))
    }
}

private extension CardQuantity {
    var plain: String? {
        text ?? number.map { [$0.formatted(.number.precision(.fractionLength(0...1))), unit].compactMap { $0 }.joined(separator: " ") }
    }
}

private extension EventPayload {
    var day: String? {
        guard let date else { return nil }
        return NuoJSON.parseDate(date)?.formatted(.dateTime.weekday(.abbreviated).day().month(.abbreviated).locale(.current)) ?? date
    }
}

extension ResponseBlockParser {
    /// `::name {json}` on one line, without the empty values.
    static func marker(_ name: String, _ json: [String: Any?]) -> String? {
        guard let data = try? JSONSerialization.data(withJSONObject: json.compactMapValues { $0 }, options: [.sortedKeys, .withoutEscapingSlashes]),
              let text = String(data: data, encoding: .utf8) else { return nil }
        return "::\(name) \(text)"
    }

    /// The marker that draws `block` alone, taken from the message that shows it: its own line, or an item of a larger card.
    static func source(of block: ResponseBlock, in text: String) -> String? {
        for segment in CardMarkup.segments(in: text) {
            guard let name = segment.name, let brace = segment.text.firstIndex(of: "{") else { continue }
            var json = segment.text[brace...].replacingOccurrences(of: "\n", with: " ")
            json += CardMarkup.missingClosers(json) ?? ""
            let line = "::\(name) \(json)"
            if parse(line) == [block] { return line }
            guard let object = try? JSONSerialization.jsonObject(with: Data(json.utf8)) as? [String: Any] else { continue }
            if let item = items(of: name, object).first(where: { parse($0) == [block] }) { return item }
        }
        return nil
    }

    private static func items(of name: String, _ card: [String: Any]) -> [String] {
        let list = ["items", "articles", "outfits", "ideas"].lazy.compactMap { card[$0] as? [[String: Any]] }.first ?? []
        func kind(_ object: [String: Any], _ keys: [String]) -> String? { keys.lazy.compactMap { object[$0] as? String }.first?.lowercased().nilIfEmpty }
        let group = ["carousel", "cards", "list"].contains(name) ? kind(card, ["kind", "type"]) : name
        return list.compactMap { item in (group ?? kind(item, ["type", "kind"])).flatMap { marker($0, item) } }
    }
}
