import Foundation
import Testing

struct WatchTuningTests {
    private let now = Date(timeIntervalSince1970: 1_796_752_000)

    private func bot(_ id: String, _ name: String, instructions: String = "Tu suis les séances de course de Julie Martin.") throws -> Bot {
        let json = ##"{"name":"\##(name)","emoji":"🏃","color":"#E3F6E8","description":"Repas, séances, WHOOP","agent":"claude","model":"claude-opus-5-5","instructions":"\##(instructions)","toolServers":["whoop","nuo"],"permissionPolicy":"ask","commands":[{"name":"seance","description":"Séance du jour","action":{"type":"tool"}}]}"##
        let config = try JSONDecoder().decode(BotConfig.self, from: Data(json.utf8))
        return Bot(id: id, published: BotVersion(version: 3, config: config, publishedAt: now), createdAt: now, updatedAt: now,
                   lastMessageAt: now, lastMessagePreview: "Séance du jour : 6 × 800 m à 4:35/km")
    }

    @Test func aRaiseOfTheWristReloadsAtMostOncePerMinute() {
        #expect(WatchRefresh.isDue(lastLoad: nil, now: now, force: false))
        #expect(!WatchRefresh.isDue(lastLoad: now.addingTimeInterval(-20), now: now, force: false))
        #expect(WatchRefresh.isDue(lastLoad: now.addingTimeInterval(-61), now: now, force: false))
        // A pull to refresh or the end of a turn never waits.
        #expect(WatchRefresh.isDue(lastLoad: now.addingTimeInterval(-5), now: now, force: true))
    }

    @Test func pollingSlowsDownWhileTheAnswerDoesNotChange() {
        #expect(AnswerPolling.delay(unchanged: 0, liveFeed: false) == 1.5)
        #expect(AnswerPolling.delay(unchanged: 1, liveFeed: false) == 2.25)
        #expect(AnswerPolling.delay(unchanged: 40, liveFeed: false) == AnswerPolling.longest)
        let delays = (0..<10).map { AnswerPolling.delay(unchanged: $0, liveFeed: false) }
        #expect(delays == delays.sorted())
        // The iPhone already streams the answer: the stored copy is only read to see the end.
        #expect(AnswerPolling.delay(unchanged: 0, liveFeed: true) == AnswerPolling.behindLiveFeed)
    }

    @Test func theCacheComesBackForItsOwnGatewayOnly() throws {
        let conversation = Conversation(id: "c-coach-1", botId: "coach", title: "Séance du jour", useDraft: false, createdAt: now, updatedAt: now)
        let cache = WatchCache(gateway: "https://relais.example.com", bots: [try bot("coach", "Coach")], recents: [conversation])
        let data = try #require(cache.encoded())
        let restored = try #require(WatchCache.decode(data, gateway: "https://relais.example.com"))
        #expect(restored.bots.map(\.id) == ["coach"])
        #expect(restored.recents.map(\.id) == ["c-coach-1"])
        #expect(restored.recents.first?.updatedAt == now)
        #expect(WatchCache.decode(data, gateway: "https://autre-passerelle.example.com") == nil)
        #expect(WatchCache.decode(Data("pas du json".utf8), gateway: "https://relais.example.com") == nil)
    }

    @Test func theCacheKeepsTheLatestRecentsOnly() throws {
        let recents = (0..<12).map { index in
            Conversation(id: "c-\(index)", botId: "coach", title: "Séance \(index)", useDraft: false, createdAt: now, updatedAt: now)
        }
        #expect(WatchCache(gateway: "https://relais.example.com", bots: [], recents: recents).recents.count == WatchCache.maxRecents)
    }

    @Test func theIPhoneSendsOnlyWhatTheWatchShows() throws {
        let coach = try bot("coach", "Coach")
        let data = try #require(WatchBotsPayload.encode([coach]))
        let received = try #require(WatchBotsPayload.decode(data))
        let config = try #require(received.first?.config)
        #expect(config.name == "Coach")
        #expect(config.emoji == "🏃")
        #expect(config.commands?.map(\.name) == ["seance"])
        #expect(received.first?.lastMessagePreview == "Séance du jour : 6 × 800 m à 4:35/km")
        #expect(config.instructions.isEmpty)
        #expect(config.toolServers.isEmpty)
    }

    @Test func aListTooBigForTheContextIsNotSent() throws {
        let many = try (0..<400).map { try bot("bot-\($0)", "Assistant de l'équipe \($0)") }
        #expect(WatchBotsPayload.encode(many) == nil)
    }

    @Test func aQuestionGetsYesOrNoFirst() {
        #expect(QuickReply.suggestions(for: "J'ajoute le rappel « Dentiste » jeudi à 9 h ?") == [.yes, .no, .more])
        #expect(QuickReply.suggestions(for: "Ton vol AZ318 est à l'heure.\nTu veux le statut de la porte ?") == [.yes, .no, .more])
        #expect(QuickReply.suggestions(for: "C'est noté : 2 rappels ajoutés.") == [.thanks, .more])
        #expect(QuickReply.suggestions(for: "   ").isEmpty)
    }
}
