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
        #expect(received.first?.isFitnessCoach == false)
    }

    @Test func theCoachStaysTheCoachOnTheWatch() throws {
        let json = ##"{"name":"Coach","emoji":"🏋️","color":"#E3F6E8","description":"Séances de force de Julie Martin","agent":"claude","model":"claude-opus-5-5","instructions":"Tu prépares les séances de squat et de développé couché.","toolServers":["whoop","fitness","nuo"],"permissionPolicy":"ask"}"##
        let config = try JSONDecoder().decode(BotConfig.self, from: Data(json.utf8))
        let coach = Bot(id: "coach", published: BotVersion(version: 2, config: config, publishedAt: now), createdAt: now, updatedAt: now)
        #expect(coach.isFitnessCoach)
        let data = try #require(WatchBotsPayload.encode([coach]))
        let received = try #require(WatchBotsPayload.decode(data))
        // Only the marker crosses over: the other servers and the instructions stay on the iPhone.
        #expect(received.first?.config?.toolServers == [Bot.fitnessServer])
        #expect(received.first?.config?.instructions.isEmpty == true)
        #expect(received.first?.isFitnessCoach == true)
        // The watch's own cache keeps it too: the entry is there at launch, before any network.
        let cache = try #require(WatchCache(gateway: "https://relais.example.com", bots: [coach], recents: []).encoded())
        let restored = try #require(WatchCache.decode(cache, gateway: "https://relais.example.com"))
        #expect(restored.bots.first?.isFitnessCoach == true)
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

    @Test func theNextMeetingRisesInTheStackAsItComes() throws {
        let standup = now.addingTimeInterval(2 * 3600)
        let end = standup.addingTimeInterval(30 * 60)
        // Hours ahead: barely there, until three hours before.
        let early = try #require(SmartStackRelevance.agenda(start: standup, end: end, now: now.addingTimeInterval(-3 * 3600)))
        #expect(early.score == 5)
        #expect(early.duration == 2 * 3600)
        // Within three hours: raised until half an hour before.
        let soon = try #require(SmartStackRelevance.agenda(start: standup, end: end, now: now))
        #expect(soon.score == 40)
        #expect(soon.duration == 90 * 60)
        // From half an hour before until it ends: on top.
        let onTop = try #require(SmartStackRelevance.agenda(start: standup, end: end, now: standup.addingTimeInterval(-10 * 60)))
        #expect(onTop.score == 100)
        #expect(onTop.duration == 40 * 60)
        #expect(SmartStackRelevance.agenda(start: standup, end: end, now: end) == nil)
        #expect(SmartStackRelevance.agenda(start: nil, end: nil, now: now) == nil)
    }

    @Test func aReminderForgottenForDaysDoesNotHoldTheStack() throws {
        let dentist = now.addingTimeInterval(40 * 60)
        let dueSoon = try #require(SmartStackRelevance.reminders(dueDates: [dentist], now: now))
        #expect(dueSoon.score == 60)
        #expect(dueSoon.duration == 40 * 60)
        #expect(SmartStackRelevance.reminders(dueDates: [now.addingTimeInterval(3 * 3600)], now: now) == nil)
        let justLate = try #require(SmartStackRelevance.reminders(dueDates: [now.addingTimeInterval(-30 * 60), dentist], now: now))
        #expect(justLate.score == 80)
        #expect(justLate.duration == 90 * 60)
        #expect(SmartStackRelevance.reminders(dueDates: [now.addingTimeInterval(-3 * 86400)], now: now) == nil)
    }

    @Test func aFreshReplyStaysUpForHalfAnHour() throws {
        let reply = try #require(SmartStackRelevance.lastReply(at: now.addingTimeInterval(-10 * 60), now: now))
        #expect(reply.score == 70)
        #expect(reply.duration == 20 * 60)
        #expect(SmartStackRelevance.lastReply(at: now.addingTimeInterval(-31 * 60), now: now) == nil)
        #expect(SmartStackRelevance.lastReply(at: nil, now: now) == nil)
    }

    @Test func theTimelinesRedrawWhereAScoreChanges() {
        let standup = now.addingTimeInterval(2 * 3600)
        #expect(SmartStackRelevance.agendaPoints(starts: [standup], now: now) == [standup.addingTimeInterval(-30 * 60)])
        let review = now.addingTimeInterval(5 * 3600)
        #expect(SmartStackRelevance.agendaPoints(starts: [review], now: now) == [now.addingTimeInterval(2 * 3600), now.addingTimeInterval(4.5 * 3600)])
        let dentist = now.addingTimeInterval(2 * 3600)
        #expect(SmartStackRelevance.reminderPoints(dueDates: [dentist], now: now) == [now.addingTimeInterval(3600), now.addingTimeInterval(4 * 3600)])
    }

    @Test func theChoicesTheBotOffersBecomePills() {
        let slot = OfferedQuestion(options: ["Ce soir 19 h", "Demain 7 h", "ce soir 19 h", "  ", "Samedi matin", "Dimanche", "Lundi"], multiple: false)
        let pills = WatchSuggestions.afterAnswer("Quel créneau pour la séance ?", questions: [slot])
        #expect(pills.map(\.text) == ["Ce soir 19 h", "Demain 7 h", "Samedi matin", "Dimanche"])
        #expect(pills.allSatisfy { $0.kind == .choice })
        // No card: yes or no to a question, thanks or more otherwise.
        #expect(WatchSuggestions.afterAnswer("J'ajoute le rappel « Dentiste » jeudi ?", questions: []).map(\.text) == ["Yes", "No", "Tell me more"])
        #expect(WatchSuggestions.afterAnswer("C'est noté.", questions: []).map(\.text) == ["Thanks", "Tell me more"])
    }

    @Test func aCardThatNeedsAFullAnswerGetsNoPills() {
        let slot = OfferedQuestion(options: ["Ce soir 19 h", "Demain 7 h"], multiple: false)
        let terrain = OfferedQuestion(options: ["Piste", "Route"], multiple: false)
        #expect(WatchSuggestions.afterAnswer("Deux questions avant de caler la séance.", questions: [slot, terrain]).isEmpty)
        let gear = OfferedQuestion(options: ["Montre", "Ceinture cardio", "Gourde"], multiple: true)
        #expect(WatchSuggestions.afterAnswer("Qu'est-ce que tu emportes ?", questions: [gear]).isEmpty)
    }

    @Test func aNewConversationStartsFromTheCommandsAndTheLastAsks() {
        let pills = WatchSuggestions.starters(commands: ["seance", "repas", "poids"], recent: ["Mon allure moyenne cette semaine", "Combien de km en novembre"])
        #expect(pills.map(\.text) == ["/seance", "/repas", "Mon allure moyenne cette semaine", "Combien de km en novembre"])
        // A command is a button: its name without the slash, still sent as the command.
        #expect(pills.map(\.label) == ["Seance", "Repas", "Mon allure moyenne cette semaine", "Combien de km en novembre"])
        #expect(pills.map(\.kind) == [.command, .command, .recent, .recent])
        #expect(WatchSuggestions.starters(commands: [], recent: []).isEmpty)
    }

    @Test func theLastAsksKeepTheLatestThreeWithoutRepeats() {
        var recent: [String] = []
        for ask in ["Mon allure moyenne", "/seance", "Combien de km en novembre", "mon allure moyenne", "Prochaine course ?", "Météo pour courir demain"] {
            recent = WatchSuggestions.remember(ask, in: recent)
        }
        #expect(recent == ["Météo pour courir demain", "Prochaine course ?", "mon allure moyenne"])
        let dictation = String(repeating: "Prépare-moi un plan de dix semaines pour le semi de Paris ", count: 3)
        #expect(WatchSuggestions.remember(dictation, in: recent) == recent)
    }

    @Test func shortPillsShareARowAndLongOnesStandAlone() {
        let pills = ["Oui", "Non", "Plus tard dans la soirée", "Merci", "Dis-m'en plus", "Ok"].map { WatchSuggestion($0) }
        #expect(WatchSuggestions.rows(pills).map { $0.map(\.text) } == [["Oui", "Non"], ["Plus tard dans la soirée"], ["Merci", "Dis-m'en plus"], ["Ok"]])
    }

    @Test func onlyAPillOfSeveralWordsWraps() {
        #expect(WatchSuggestions.lineLimit("Dis-m'en plus") == 2)
        #expect(WatchSuggestions.lineLimit("Entraînement") == 1)
    }
}
