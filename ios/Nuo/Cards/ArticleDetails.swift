import Foundation

/// What the gateway read of an article on its shop's page (`POST /api/articles/details`).
struct ArticleDetails: Codable, Hashable, Sendable {
    struct Size: Codable, Hashable, Sendable {
        var name: String
        var available: Bool?
    }

    struct Rating: Codable, Hashable, Sendable {
        var value: Double
        var best: Double
        var count: Int?
    }

    /// Why the page could not be read; the rest is then empty.
    var problem: String?
    /// Every photo of the shop, the main one first.
    var images: [String]
    var price: String?
    var oldPrice: String?
    var available: Bool?
    var rating: Rating?
    var colors: [String]
    var sizes: [Size]
    var materials: [String]
}

/// Nuo's opinion of an article (`POST /api/articles/review`).
struct ArticleReview: Codable, Hashable, Sendable {
    struct Fact: Codable, Hashable, Sendable {
        var label: String
        var value: String
    }

    /// Out of 10, by half points.
    var score: Double
    var verdict: String
    var opinion: String
    var pros: [String]
    var cons: [String]
    var facts: [Fact]
    /// `card` when the shop's page could not be read: judged on what the bot wrote only.
    var basis: String

    var fromCardOnly: Bool { basis == "card" }

    enum Level { case good, fair, poor }
    var level: Level { score >= 7 ? .good : score >= 5 ? .fair : .poor }
}

extension ArticlePayload {
    /// The shop's photos once its page is read, else the one of the card; without those that refused to load.
    func photos(_ details: ArticleDetails?, refused: Set<String> = []) -> [String] {
        let found = (details?.images ?? []).map(Self.secureImage)
        let all = found.isEmpty ? [image].compactMap { $0 } : found
        let shown = all.filter { !refused.contains($0) }
        if shown.isEmpty, let image, !refused.contains(image) { return [image] }
        return shown
    }

    /// One list of facts, never two that say the same in other words: Nuo's, which starts from the card's and the page's,
    /// else the card's, else what the page gives.
    func rows(_ details: ArticleDetails?, _ review: ArticleReview?) -> [FactItem] {
        var rows: [FactItem]
        if let review, !review.facts.isEmpty {
            rows = review.facts.map { FactItem(key: $0.label, value: $0.value) }
        } else {
            rows = colorNames.map { [FactItem(key: String(localized: "Colors"), value: $0)] } ?? []
            rows += facts
            if facts.isEmpty, let details {
                if rows.isEmpty, !details.colors.isEmpty { rows.append(FactItem(key: String(localized: "Colors"), value: details.colors.joined(separator: ", "))) }
                if !details.materials.isEmpty { rows.append(FactItem(key: String(localized: "Material"), value: details.materials.joined(separator: ", "))) }
                let sizes = details.sizes.filter { $0.available != false }.map(\.name)
                if !sizes.isEmpty { rows.append(FactItem(key: String(localized: "Sizes left"), value: sizes.joined(separator: ", "))) }
            }
        }
        if let rating = details?.rating {
            let marks = "\(rating.value.formatted(.number.precision(.fractionLength(0...1))))/\(rating.best.formatted(.number.precision(.fractionLength(0))))"
            rows.append(FactItem(key: String(localized: "Customers' rating"), value: rating.count.map { "\(marks) (\($0.formatted()))" } ?? marks))
        }
        return rows
    }
}
