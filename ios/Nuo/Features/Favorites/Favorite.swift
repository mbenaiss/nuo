import Foundation

/// What a card kept with a heart is about, for the list's filters.
enum FavoriteKind: String, Codable, CaseIterable, Sendable {
    case article, outfit, recipe, meal, trip, place, idea, workout, product, photo, music, event, contact, link, file, other

    /// A kind added by a newer gateway is still shown.
    init(from decoder: any Decoder) throws {
        self = try Self(rawValue: decoder.singleValueContainer().decode(String.self)) ?? .other
    }

    var label: String {
        switch self {
        case .article: String(localized: "Articles")
        case .outfit: String(localized: "Outfits")
        case .recipe: String(localized: "Recipes")
        case .meal: String(localized: "Meals")
        case .trip: String(localized: "Trips")
        case .place: String(localized: "Places")
        case .idea: String(localized: "Ideas")
        case .workout: String(localized: "Workouts")
        case .product: String(localized: "Products")
        case .photo: String(localized: "Photos")
        case .music: String(localized: "Music")
        case .event: String(localized: "Events")
        case .contact: String(localized: "Contacts")
        case .link: String(localized: "Links")
        case .file: String(localized: "Files")
        case .other: String(localized: "Other")
        }
    }

    var symbol: String {
        switch self {
        case .article: "bag"
        case .outfit: "tshirt"
        case .recipe: "frying.pan"
        case .meal: "fork.knife"
        case .trip: "airplane"
        case .place: "mappin.and.ellipse"
        case .idea: "lightbulb"
        case .workout: "figure.run"
        case .product: "barcode"
        case .photo: "photo"
        case .music: "music.note"
        case .event: "calendar"
        case .contact: "person"
        case .link: "link"
        case .file: "doc"
        case .other: "heart"
        }
    }
}

/// A card kept with a heart, as the gateway stores it (`/api/favorites`).
struct Favorite: Codable, Hashable, Identifiable, Sendable {
    /// Finds the same thing again in another answer: an article's address, a recipe's name…
    var key: String
    var kind: FavoriteKind
    var title: String
    var detail: String?
    var image: String?
    var url: String?
    /// The `::kind {json}` line that draws the card again.
    var card: String?
    var conversationId: String?
    var savedAt: Date

    var id: String { key }

    /// The saved card; empty when there is none, or when this app is too old to draw it.
    var blocks: [ResponseBlock] { card.map { ResponseBlockParser.parse($0).filter { !$0.isText } } ?? [] }

    var article: ArticlePayload? {
        guard case let .articles(payload)? = blocks.first, payload.items.count == 1 else { return nil }
        return payload.items.first
    }

    var ideaId: String? {
        guard kind == .idea, key.hasPrefix("idea:") else { return nil }
        return String(key.dropFirst("idea:".count))
    }

    /// The page behind it, never an address of the app itself.
    var link: URL? {
        guard let url, let link = URL(string: url), ["http", "https"].contains(link.scheme?.lowercased()) else { return nil }
        return link
    }
}

extension [Favorite] {
    /// The kinds present, in the order of the enum.
    var kinds: [FavoriteKind] {
        let present = Set(map(\.kind))
        return FavoriteKind.allCases.filter(present.contains)
    }

    func matching(_ search: String, kind: FavoriteKind? = nil) -> [Favorite] {
        let words = Self.fold(search).split(separator: " ")
        return filter { favorite in
            guard kind == nil || favorite.kind == kind else { return false }
            let text = Self.fold([favorite.title, favorite.detail, favorite.kind.label].compactMap { $0 }.joined(separator: " "))
            return words.allSatisfy { text.contains($0) }
        }
    }

    private static func fold(_ text: String) -> String { text.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: .current) }
}
