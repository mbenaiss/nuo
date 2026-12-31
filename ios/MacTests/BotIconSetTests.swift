import Foundation
import Testing

struct BotIconSetTests {
    private func bot(_ id: String, _ emoji: String, _ name: String, icon: String? = nil, createdMinute: Double) throws -> Bot {
        let icon = icon.map { #","icon":"\#($0)""# } ?? ""
        let json = ##"{"name":"\##(name)","emoji":"\##(emoji)","color":"#E0EEFF","description":"","agent":"codex","model":"gpt-5","instructions":"","toolServers":[],"permissionPolicy":"ask"\##(icon)}"##
        let config = try JSONDecoder().decode(BotConfig.self, from: Data(json.utf8))
        let created = Date(timeIntervalSince1970: 1_790_000_000 + createdMinute * 60)
        return Bot(id: id, published: BotVersion(version: 1, config: config, publishedAt: created), createdAt: created, updatedAt: created)
    }

    private func family() throws -> [Bot] {
        [
            try bot("cobot", "🦊", "Cobot", createdMinute: 0),
            try bot("voyages", "✈️", "Voyages", createdMinute: 1),
            try bot("coach", "🏃", "Coach", createdMinute: 2),
            try bot("maison", "🏠", "Maison", createdMinute: 3),
        ]
    }

    @Test func eachBotTakesTheCharacterOfItsJob() throws {
        let cast = BotIconSet.series(.plush).cast(for: try family()).mapValues(\.id)
        #expect(cast == ["cobot": "plush-assistant", "voyages": "plush-travel", "coach": "plush-coach", "maison": "plush-home"])
    }

    @Test func aCharacterPickedByHandIsKeptInAnotherSet() throws {
        var bots = try family()
        bots[2] = try bot("coach", "🏃", "Coach", icon: "clay-cooking", createdMinute: 2)
        #expect(BotIconSet.series(.ink).cast(for: bots)["coach"]?.id == "ink-cooking")
    }

    @Test func noCharacterIsSharedBeforeTheSevenAreTaken() throws {
        var bots = try family()
        bots += [
            try bot("dev", "💻", "Dev", createdMinute: 4),
            try bot("courrier", "📝", "Courrier", createdMinute: 5),
            try bot("factures", "🧾", "Factures", createdMinute: 6),
        ]
        #expect(Set(BotIconSet.series(.wood).cast(for: bots).values).count == 7)
        bots.append(try bot("jardin", "🌱", "Jardin", createdMinute: 7))
        #expect(BotIconSet.series(.wood).cast(for: bots).count == 8)
    }

    @Test func theOrderOfTheListChangesNothing() throws {
        let bots = try family() + [bot("dev", "💻", "Dev", createdMinute: 4), bot("jardin", "🌱", "Jardin", createdMinute: 5)]
        #expect(BotIconSet.series(.duo).cast(for: bots) == BotIconSet.series(.duo).cast(for: bots.reversed()))
    }

    @Test func theSilhouettesTakeEveryIconOff() throws {
        #expect(BotIconSet.silhouettes.cast(for: try family()).isEmpty)
    }

    @Test func theSharedSetIsKnownOnlyWhenEveryBotHasIt() throws {
        #expect(BotIconSet.shared(by: try family()) == .silhouettes)
        let coach = try bot("coach", "🏃", "Coach", icon: "plush-coach", createdMinute: 2)
        let home = try bot("maison", "🏠", "Maison", icon: "plush-home", createdMinute: 3)
        #expect(BotIconSet.shared(by: [coach, home]) == .series(.plush))
        #expect(BotIconSet.shared(by: try family() + [coach]) == nil)
        #expect(BotIconSet.shared(by: []) == nil)
    }
}
