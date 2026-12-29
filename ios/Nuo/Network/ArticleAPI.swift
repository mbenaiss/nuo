import Foundation

/// Where an article is shown: the gateway judges it with what the conversation's bot, or the user's stylist, knows of them.
enum ArticleOrigin: Hashable, Sendable {
    case conversation(String), idea(String)

    var conversationId: String? { if case let .conversation(id) = self { id } else { nil } }
    var ideaId: String? { if case let .idea(id) = self { id } else { nil } }
}

/// The details of an article a bot found; separate from `NuoAPI` so that the demo backend goes without.
protocol NuoArticleAPI: Sendable {
    /// Opens the shop's page in the gateway's browser: every photo and what the page says.
    func articleDetails(url: String, from: ArticleOrigin) async throws -> ArticleDetails
    func articleReview(_ article: ArticlePayload, from: ArticleOrigin) async throws -> ArticleReview
}

extension NuoClient: NuoArticleAPI {
    /// The browser may have to start, then the shop's page to load, then the opinion to be written.
    private static let patience: TimeInterval = 110

    func articleDetails(url: String, from: ArticleOrigin) async throws -> ArticleDetails {
        struct Body: Encodable { let url: String; let conversationId: String?; let ideaId: String? }
        return try await patiently("/api/articles/details", Body(url: url, conversationId: from.conversationId, ideaId: from.ideaId))
    }

    func articleReview(_ article: ArticlePayload, from: ArticleOrigin) async throws -> ArticleReview {
        struct Body: Encodable {
            let conversationId: String?
            let ideaId: String?
            let url: String?
            let name: String
            let brand: String?
            let price: String?
            let oldPrice: String?
            let facts: [ArticleReview.Fact]
            let note: String?
        }
        return try await patiently("/api/articles/review", Body(
            conversationId: from.conversationId, ideaId: from.ideaId, url: article.link?.absoluteString, name: article.name, brand: article.brand,
            price: article.price, oldPrice: article.oldPrice,
            facts: article.facts.map { ArticleReview.Fact(label: $0.key, value: $0.value) }, note: article.note))
    }

    private func patiently<Reply: Decodable>(_ path: String, _ body: some Encodable) async throws -> Reply {
        var request = try makeRequest("POST", path, body: body)
        request.timeoutInterval = Self.patience
        let (data, _) = try await perform(request)
        do {
            return try NuoJSON.decoder().decode(Reply.self, from: data)
        } catch {
            throw NuoError.decoding(String(describing: error).prefix(160).description)
        }
    }
}
