import Foundation

/// `-demo`: a few invented posts, already read and filed, and one that Nuo hesitates about.
actor DemoIdeas {
    static let shared = DemoIdeas()
    /// Opened by `-demoScreen idea`.
    static let pasta = "de300001-0000-4000-8000-000000000001"

    private struct Entry {
        var summary: IdeaSummary
        var details: IdeaDetails
        var wardrobe: [Idea.Beside]?
        var finds: Idea.Finds?
        var used: [String] = []
    }

    private var subjects = [
        IdeaSubject(id: "recipes", name: String(localized: "Recipes"), emoji: "🍝", kind: .recipe),
        IdeaSubject(id: "trips", name: String(localized: "Trips"), emoji: "🌍", kind: .travel),
        IdeaSubject(id: "sport", name: String(localized: "Sport"), emoji: "💪", kind: .workout),
        IdeaSubject(id: "clothes", name: String(localized: "Clothes"), emoji: "👕", kind: .clothes),
        IdeaSubject(id: "tech", name: String(localized: "Tech"), emoji: "💻", kind: .tech),
        IdeaSubject(id: "habits", name: String(localized: "Habits"), emoji: "🌱", kind: .habit),
    ]
    private var entries: [Entry]
    private var nudges = true

    private init() {
        func post(_ number: Int, _ title: String, _ subject: String?, summary: String, status: IdeaStatus = .filed, question: IdeaQuestion? = nil) -> IdeaSummary {
            IdeaSummary(
                id: "de300001-0000-4000-8000-00000000000\(number)", title: title, status: status, subject: subject, summary: summary, author: "demo",
                url: "https://www.instagram.com/reel/DEMOpost\(number)/", image: "/demo/idea-\(number).jpg",
                savedAt: .now.addingTimeInterval(-Double(number) * 40_000), question: question)
        }
        entries = [
            Entry(
                summary: post(1, String(localized: "Lemon pasta in 15 minutes"), String(localized: "Recipes"), summary: String(localized: "One pan, no cream: the pasta water makes the sauce.")),
                details: IdeaDetails(
                    recipe: .init(
                        name: String(localized: "Lemon pasta in 15 minutes"), servings: 2, time: 15,
                        ingredients: [
                            .init(name: String(localized: "Spaghetti"), quantity: 200, unit: "g"),
                            .init(name: String(localized: "Lemon"), quantity: 1),
                            .init(name: String(localized: "Parmesan"), quantity: 50, unit: "g"),
                        ],
                        steps: [
                            .init(text: String(localized: "Cook the pasta in little water and keep a glass of it."), timer: 9),
                            .init(text: String(localized: "Off the heat, stir in the lemon, the parmesan and the water until it's creamy.")),
                        ]),
                    estimated: String(localized: "the quantities, not given in the video"))),
            Entry(
                summary: post(2, String(localized: "Three viewpoints in Lisbon"), String(localized: "Trips"), summary: String(localized: "Where to be at sunset, away from the crowds.")),
                details: IdeaDetails(places: [
                    .init(name: "Miradouro da Graça", city: "Lisboa", country: "Portugal"),
                    .init(name: "Miradouro de Santa Catarina", city: "Lisboa", country: "Portugal"),
                    .init(name: "Jardim do Torel", city: "Lisboa", country: "Portugal"),
                ])),
            Entry(
                summary: post(3, String(localized: "Core workout without equipment"), String(localized: "Sport"), summary: String(localized: "Four rounds, one minute of rest between them.")),
                details: IdeaDetails(workout: .init(minutes: 12, sets: 4, exercises: [
                    .init(name: String(localized: "Plank"), reps: 45, text: "45 s"), .init(name: String(localized: "Mountain climbers"), reps: 30),
                ]))),
            Entry(
                summary: post(4, String(localized: "Three navy and camel looks"), String(localized: "Clothes"), summary: String(localized: "Two colors, and it always works.")),
                details: IdeaDetails(clothes: [
                    .init(name: String(localized: "Navy sweater"), colors: [], look: 1), .init(name: String(localized: "Suede jacket"), colors: [], brand: "Atelier Nord", look: 1),
                    .init(name: String(localized: "Navy sweater"), colors: [], look: 2),
                ]),
                wardrobe: [.init(owned: .init(id: "demo-pull", name: String(localized: "Navy sweater"), image: nil)), .init(owned: nil), .init(owned: nil)],
                finds: .init(state: .done, pieces: [
                    .init(searched: true, articles: [
                        .init(exact: false, name: String(localized: "Navy sweater"), brand: "Lumen", price: "59 €", url: "https://example.com/sweater", note: String(localized: "Same knit, higher collar")),
                    ]),
                    .init(searched: true, articles: [
                        .init(exact: true, name: String(localized: "Suede jacket"), brand: "Atelier Nord", price: "349 €", url: "https://example.com/jacket"),
                        .init(exact: false, name: String(localized: "Suede jacket"), brand: "Lumen", price: "129 €", oldPrice: "179 €", url: "https://example.com/jacket-2"),
                    ]),
                    .init(searched: true, articles: []),
                ])),
            Entry(
                summary: post(5, String(localized: "Ten minutes outside when you wake up"), nil, summary: String(localized: "Daylight in the morning to sleep better at night."),
                              status: .asking, question: IdeaQuestion(text: String(localized: "A habit to try, or sport?"), options: [
                                  .init(label: "🌱 " + String(localized: "Habits"), subject: "habits"), .init(label: "💪 " + String(localized: "Sport"), subject: "sport"),
                              ])),
                details: IdeaDetails(habit: .init(title: String(localized: "Ten minutes outside when you wake up"), action: String(localized: "Go out within the hour, without sunglasses.")))),
        ]
    }

    func list() -> IdeaList {
        IdeaList(
            subjects: subjects.map { subject in
                var subject = subject
                subject.count = entries.count { $0.summary.subject == subject.name }
                return subject
            },
            ideas: entries.map(\.summary), moment: entries.contains { $0.summary.id == Self.pasta } ? .init(id: Self.pasta, when: "evening") : nil, nudges: nudges)
    }

    func idea(_ id: String) throws -> Idea {
        let entry = try entry(id)
        let kind = subjects.first { $0.name == entry.summary.subject }?.kind ?? .other
        let muscu = entry.details.workout.map { Idea.MuscuMatch(available: true, known: $0.exercises.indices.map { $0 == 0 }) }
        return Idea(summary: entry.summary, kind: kind, details: entry.details, wardrobe: entry.wardrobe, finds: entry.finds, muscu: muscu, used: entry.used)
    }

    func keep(url: String, note: String?) -> IdeaSummary {
        let summary = IdeaSummary(id: UUID().uuidString.lowercased(), title: String(localized: "Instagram post"), status: .unreadable, note: note, url: url, savedAt: .now)
        entries.insert(Entry(summary: summary, details: IdeaDetails()), at: 0)
        return summary
    }

    func place(_ id: String, _ subject: String) throws -> IdeaSummary {
        guard let subject = subjects.first(where: { $0.id == subject }) else { throw NuoError.notFound }
        return try change(id) {
            $0.summary.subject = subject.name
            $0.summary.status = .filed
            $0.summary.question = nil
        }
    }

    func setDone(_ id: String, _ done: Bool) throws -> IdeaSummary { try change(id) { $0.summary.doneOn = done ? "2026-01-01" : nil } }

    func use(_ id: String, _ action: IdeaAction) throws -> IdeaUse {
        _ = try change(id) { if !$0.used.contains(action.rawValue) { $0.used.append(action.rawValue) } }
        return IdeaUse(text: String(localized: "Done: in the demo, nothing leaves this screen."), idea: try idea(id))
    }

    func delete(_ id: String) { entries.removeAll { $0.summary.id == id } }

    func rename(_ id: String, name: String, emoji: String) throws {
        guard let index = subjects.firstIndex(where: { $0.id == id }), !name.isEmpty else { throw NuoError.notFound }
        let old = subjects[index].name
        subjects[index].name = name
        if !emoji.isEmpty { subjects[index].emoji = emoji }
        for entry in entries.indices where entries[entry].summary.subject == old { entries[entry].summary.subject = name }
    }

    func merge(_ id: String, into: String) throws {
        guard id != into, let from = subjects.first(where: { $0.id == id }), let target = subjects.first(where: { $0.id == into }) else { throw NuoError.notFound }
        for entry in entries.indices where entries[entry].summary.subject == from.name { entries[entry].summary.subject = target.name }
        subjects.removeAll { $0.id == id }
    }

    func setNudges(_ on: Bool) { nudges = on }

    private func entry(_ id: String) throws -> Entry {
        guard let entry = entries.first(where: { $0.summary.id == id }) else { throw NuoError.notFound }
        return entry
    }

    private func change(_ id: String, _ body: (inout Entry) -> Void) throws -> IdeaSummary {
        guard let index = entries.firstIndex(where: { $0.summary.id == id }) else { throw NuoError.notFound }
        body(&entries[index])
        return entries[index].summary
    }
}

extension DemoBackend: NuoIdeasAPI {
    func ideas() async throws -> IdeaList { await DemoIdeas.shared.list() }
    func idea(id: String) async throws -> Idea { try await DemoIdeas.shared.idea(id) }
    func keepIdea(url: String, note: String?) async throws -> IdeaSummary { await DemoIdeas.shared.keep(url: url, note: note) }
    func importIdeas(_ archive: Data) async throws -> IdeaImport { IdeaImport(found: 0, added: 0) }
    func placeIdea(id: String, subject: String) async throws -> IdeaSummary { try await DemoIdeas.shared.place(id, subject) }
    func retryIdea(id: String) async throws -> IdeaSummary { try await DemoIdeas.shared.idea(id).summary }
    func searchShops(ideaId: String) async throws -> Idea { try await DemoIdeas.shared.idea(ideaId) }
    func discussIdea(id: String) async throws -> Conversation {
        let idea = try await DemoIdeas.shared.idea(id).summary
        return try await startConversation(botId: "cobot", title: idea.title, opening: String(localized: "What would you like to know about this video?"))
    }
    func setIdeaDone(id: String, done: Bool) async throws -> IdeaSummary { try await DemoIdeas.shared.setDone(id, done) }
    func useIdea(id: String, action: IdeaAction, at: Date?) async throws -> IdeaUse { try await DemoIdeas.shared.use(id, action) }
    func deleteIdea(id: String) async throws { await DemoIdeas.shared.delete(id) }
    func renameIdeaSubject(id: String, name: String, emoji: String) async throws { try await DemoIdeas.shared.rename(id, name: name, emoji: emoji) }
    func mergeIdeaSubject(id: String, into: String) async throws { try await DemoIdeas.shared.merge(id, into: into) }
    func setIdeaNudges(_ on: Bool) async throws { await DemoIdeas.shared.setNudges(on) }
}
