import Foundation

/// An agent connected to a provider such as OpenRouter lists several hundred models: too many for a menu.
enum ModelSearch {
    /// Above this, a menu scrolls for too long on an iPhone and the list opens with a search field instead.
    static let menuLimit = 20

    static func isLong(_ models: [ModelInfo]) -> Bool { models.count > menuLimit }

    /// Every word of the query in the name or the id. Words are split on spaces only: “4.5” or “gpt-5” cut into
    /// single digits would match most of the list.
    static func filter(_ models: [ModelInfo], query: String) -> [ModelInfo] {
        let terms = ConversationSearchText.fold(query).split(whereSeparator: \.isWhitespace)
        guard !terms.isEmpty else { return models }
        return models.filter { model in
            let text = ConversationSearchText.fold(model.name + "\n" + model.id)
            return terms.allSatisfy { text.contains($0) }
        }
    }

    /// The model in use, then the agent's default one. A model in use that the agent no longer lists stays visible.
    static func pinned(_ models: [ModelInfo], current: String?) -> [ModelInfo] {
        var pinned: [ModelInfo] = []
        if let current, !current.isEmpty {
            pinned.append(models.first { $0.id == current } ?? ModelInfo(id: current, name: current))
        }
        if let standard = models.first(where: { $0.isDefault == true }), standard.id != current {
            pinned.append(standard)
        }
        return pinned
    }
}
