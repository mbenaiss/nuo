import Foundation

/// What Nuo made of the Reels and posts the user sent it (`/api/ideas`, gateway/src/ideas).
struct IdeaList: Codable, Hashable, Sendable {
    struct ImportProgress: Codable, Hashable, Sendable {
        var total: Int
        var read: Int
        var unreadable: Int
        var treated: Int { read + unreadable }
    }

    /// The idea worth seeing again now.
    struct Moment: Codable, Hashable, Sendable {
        var id: String
        /// `evening`, `weekend` or `again`.
        var when: String
    }

    var subjects: [IdeaSubject]
    var ideas: [IdeaSummary]
    var `import`: ImportProgress?
    var moment: Moment?
    var nudges: Bool

    /// Sent and not read yet; what an import still has to read counts apart.
    var reading: [IdeaSummary] { ideas.filter { $0.status == .reading && $0.imported != true } }
    var asking: [IdeaSummary] { ideas.filter { $0.status == .asking } }
    var unreadable: [IdeaSummary] { ideas.filter { $0.status == .unreadable } }
    /// Those on a shelf.
    var filed: [IdeaSummary] { ideas.filter { $0.subject != nil && $0.status != .reading } }

    func ideas(of subject: IdeaSubject) -> [IdeaSummary] { ideas.filter { $0.subject == subject.name } }
    func subject(id: String) -> IdeaSubject? { subjects.first { $0.id == id } }
    func subject(of idea: IdeaSummary) -> IdeaSubject? { subjects.first { $0.name == idea.subject } }

    /// The subjects that hold something, the fullest first.
    var shelves: [IdeaSubject] {
        subjects.filter { $0.count > 0 }.sorted { $0.count == $1.count ? $0.name.localizedCompare($1.name) == .orderedAscending : $0.count > $1.count }
    }

    /// Every word somewhere in the idea, accents and case aside.
    func search(_ text: String) -> [IdeaSummary] {
        let words = Self.fold(text).split(whereSeparator: \.isWhitespace)
        guard !words.isEmpty else { return [] }
        return ideas.filter { idea in
            let haystack = Self.fold([idea.title, idea.summary, idea.subject, idea.author, idea.note].compactMap { $0 }.joined(separator: " "))
            return words.allSatisfy { haystack.contains($0) }
        }
    }

    private static func fold(_ text: String) -> String { text.folding(options: [.caseInsensitive, .diacriticInsensitive], locale: nil) }

    /// How long to wait before asking the gateway again; nil when nothing is being read.
    var refreshDelay: Duration? {
        if !reading.isEmpty { return .seconds(4) }
        return self.import == nil ? nil : .seconds(45)
    }
}

/// Which sheet an idea gets. A gateway may know more of them than this app.
enum IdeaKind: String, Codable, Sendable {
    case recipe, travel, workout, clothes, tech, habit, other

    init(from decoder: any Decoder) throws {
        self = IdeaKind(rawValue: try decoder.singleValueContainer().decode(String.self)) ?? .other
    }
}

struct IdeaSubject: Codable, Hashable, Sendable, Identifiable {
    var id: String
    var name: String
    var emoji: String
    var kind: IdeaKind
    var count = 0

    init(id: String, name: String, emoji: String, kind: IdeaKind, count: Int = 0) {
        self.id = id
        self.name = name
        self.emoji = emoji
        self.kind = kind
        self.count = count
    }

    init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(String.self, forKey: .id)
        name = try c.decode(String.self, forKey: .name)
        emoji = try c.decode(String.self, forKey: .emoji)
        kind = try c.decode(IdeaKind.self, forKey: .kind)
        count = try c.decodeIfPresent(Int.self, forKey: .count) ?? 0
    }
}

enum IdeaStatus: String, Codable, Sendable {
    case reading, asking, filed, unreadable

    init(from decoder: any Decoder) throws {
        self = IdeaStatus(rawValue: try decoder.singleValueContainer().decode(String.self)) ?? .filed
    }
}

/// Asked only when two subjects fit as well as each other.
struct IdeaQuestion: Codable, Hashable, Sendable {
    struct Option: Codable, Hashable, Sendable {
        var label: String
        var subject: String
    }

    var text: String
    var options: [Option]
}

struct IdeaSummary: Codable, Hashable, Sendable, Identifiable {
    var id: String
    var title: String
    var status: IdeaStatus
    /// The subject's name.
    var subject: String?
    var summary: String?
    var author: String?
    /// The user's own words, sent with the post.
    var note: String?
    var url: String
    var image: String?
    var savedAt: Date
    var doneOn: String?
    var question: IdeaQuestion?
    var imported: Bool?

    var link: URL? {
        guard let link = URL(string: url), link.scheme?.lowercased() == "https" else { return nil }
        return link
    }
}

struct IdeaDetails: Codable, Hashable, Sendable {
    struct Recipe: Codable, Hashable, Sendable {
        struct Ingredient: Codable, Hashable, Sendable {
            var name: String
            var quantity: Double?
            var unit: String?
            var text: String?
        }

        struct Step: Codable, Hashable, Sendable {
            var text: String
            var timer: Double?
        }

        var name: String
        var servings: Int
        var time: Double?
        var difficulty: String?
        var ingredients: [Ingredient]
        var steps: [Step]
    }

    struct Place: Codable, Hashable, Sendable {
        var name: String
        var city: String?
        var country: String?
        var why: String?

        /// What Maps looks for.
        var query: String { [name, city, country].compactMap { $0 }.joined(separator: ", ") }
        var area: String { [city, country].compactMap { $0 }.joined(separator: ", ") }
    }

    struct Workout: Codable, Hashable, Sendable {
        struct Exercise: Codable, Hashable, Sendable {
            var name: String
            var reps: Int
            var text: String?
        }

        var minutes: Int?
        var sets: Int
        var exercises: [Exercise]
    }

    struct Garment: Codable, Hashable, Sendable {
        var name: String
        var category: String?
        var colors: [String]
        /// Only when the post gives them.
        var brand: String?
        var model: String?
        /// The outfit it is worn in, from 1, when the post shows several.
        var look: Int?

        var reference: String? {
            let parts = [brand, model].compactMap { $0 }
            return parts.isEmpty ? nil : parts.joined(separator: " · ")
        }

        /// How it is named to a bot.
        var wanted: String { reference.map { "\(name) (\($0))" } ?? name }
    }

    /// An outfit, each garment with its place in `clothes`, which `Idea.wardrobe` follows.
    struct Look: Hashable, Sendable {
        struct Piece: Hashable, Sendable {
            var index: Int
            var garment: Garment
        }

        var number: Int
        var pieces: [Piece]
    }

    var looks: [Look] {
        var looks: [Look] = []
        for (index, garment) in (clothes ?? []).enumerated() {
            let number = garment.look ?? 1, piece = Look.Piece(index: index, garment: garment)
            if let at = looks.firstIndex(where: { $0.number == number }) { looks[at].pieces.append(piece) } else { looks.append(Look(number: number, pieces: [piece])) }
        }
        return looks.sorted { $0.number < $1.number }
    }

    struct Habit: Codable, Hashable, Sendable {
        var title: String
        var action: String
        var why: String?
    }

    var recipe: Recipe?
    var places: [Place]?
    var workout: Workout?
    var clothes: [Garment]?
    var steps: [String]?
    var habit: Habit?
    var points: [String]?
    /// A claim without a source, a risk.
    var caution: String?
    /// What the post sells.
    var ad: String?
    /// What was worked out rather than read or heard.
    var estimated: String?
}

/// An idea with everything read in its post.
struct Idea: Decodable, Hashable, Sendable, Identifiable {
    struct Owned: Codable, Hashable, Sendable {
        var id: String
        var name: String
        var image: String?
        var link: URL? { URL(string: "nuo://data/garde_robe/\(id)") }
    }

    struct Beside: Codable, Hashable, Sendable {
        var owned: Owned?
    }

    struct MuscuMatch: Codable, Hashable, Sendable {
        var available: Bool
        var known: [Bool]
    }

    /// What the shops have for the clothes of the post, which the gateway looks for by itself.
    struct Finds: Codable, Hashable, Sendable {
        /// `idle`: never looked for (an import, an idea from before).
        enum State: String, Codable, Sendable {
            case idle = "none", searching, done

            init(from decoder: any Decoder) throws {
                self = State(rawValue: try decoder.singleValueContainer().decode(String.self)) ?? .done
            }
        }

        struct Article: Codable, Hashable, Sendable {
            /// The garment of the post itself; else one that looks like it.
            var exact: Bool
            var name: String
            var brand: String?
            var price: String
            var oldPrice: String?
            var available: Bool?
            var url: String
            var image: String?
            /// What is the same or differs.
            var note: String?

            /// The post rarely names the very article: without its model, the same brand and looks make it likely, no more.
            func card(for garment: IdeaDetails.Garment) -> ArticlePayload {
                let badge = !exact ? String(localized: "Looks like it") : garment.model == nil ? String(localized: "Probably the one") : String(localized: "The one in the post")
                return ArticlePayload(name: name, brand: brand, price: price, oldPrice: oldPrice, badge: badge, image: image, url: url, note: note)
            }
        }

        struct Piece: Codable, Hashable, Sendable {
            var searched: Bool
            /// The search went wrong, which does not mean that nothing exists.
            var failed: Bool?
            var articles: [Article]
        }

        var state: State
        /// In the order of `details.clothes`.
        var pieces: [Piece]
    }

    var summary: IdeaSummary
    var kind: IdeaKind
    var details: IdeaDetails
    var caption: String?
    var voice: String?
    /// The clothes of the post next to the user's, in the order of `details.clothes`.
    var wardrobe: [Beside]?
    /// Nil on a gateway that cannot look in shops.
    var finds: Finds?
    /// The exercises already in one of the user's sessions, in the order of `details.workout.exercises`.
    var muscu: MuscuMatch?
    /// The actions already taken.
    var used: [String]

    var id: String { summary.id }

    init(summary: IdeaSummary, kind: IdeaKind, details: IdeaDetails, caption: String? = nil, voice: String? = nil, wardrobe: [Beside]? = nil,
         finds: Finds? = nil, muscu: MuscuMatch? = nil, used: [String] = []) {
        self.summary = summary
        self.kind = kind
        self.details = details
        self.caption = caption
        self.voice = voice
        self.wardrobe = wardrobe
        self.finds = finds
        self.muscu = muscu
        self.used = used
    }

    private enum Keys: String, CodingKey { case kind, details, caption, voice, wardrobe, finds, muscu, used }

    init(from decoder: any Decoder) throws {
        summary = try IdeaSummary(from: decoder)
        let c = try decoder.container(keyedBy: Keys.self)
        kind = try c.decode(IdeaKind.self, forKey: .kind)
        details = try c.decode(IdeaDetails.self, forKey: .details)
        caption = try c.decodeIfPresent(String.self, forKey: .caption)
        voice = try c.decodeIfPresent(String.self, forKey: .voice)
        wardrobe = try c.decodeIfPresent([Beside].self, forKey: .wardrobe)
        finds = try c.decodeIfPresent(Finds.self, forKey: .finds)
        muscu = try c.decodeIfPresent(MuscuMatch.self, forKey: .muscu)
        used = try c.decodeIfPresent([String].self, forKey: .used) ?? []
    }

    /// How long to wait before asking the gateway again; nil when nothing is going on.
    var refreshDelay: Duration? {
        if summary.status == .reading { return .seconds(4) }
        return finds?.state == .searching ? .seconds(3) : nil
    }

    func found(_ index: Int) -> Finds.Piece? {
        guard let finds, finds.pieces.indices.contains(index) else { return nil }
        return finds.pieces[index]
    }

    /// The recipe as the cooking screen takes it.
    var cooking: RecipePayload? {
        guard let recipe = details.recipe, !recipe.ingredients.isEmpty || !recipe.steps.isEmpty else { return nil }
        return RecipePayload(
            name: recipe.name, servings: max(1, recipe.servings), time: recipe.time.map { CardQuantity(text: nil, number: $0, unit: "min") },
            difficulty: recipe.difficulty,
            ingredients: recipe.ingredients.map { RecipeIngredient(name: $0.name, quantity: $0.quantity, unit: $0.unit, text: $0.text) },
            steps: recipe.steps.map { RecipeStep(text: $0.text, timer: $0.timer) }, note: details.estimated)
    }
}

/// What an idea can become in the rest of Nuo.
enum IdeaAction: String, Sendable {
    case groceries, muscu, habit, remind
}
