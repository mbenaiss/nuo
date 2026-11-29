import Foundation

/// Quality of a meal or a recipe out of 20, estimated by the bot from a few criteria (protein, fiber, sugars, salt,
/// saturated fat, processing).
struct FoodScore: Hashable {
    enum Level: Int, Hashable, Comparable {
        case excellent, good, poor, bad

        static func < (lhs: Self, rhs: Self) -> Bool { lhs.rawValue < rhs.rawValue }

        init?(_ text: String?) {
            switch text?.lowercased().trimmingCharacters(in: .whitespaces) {
            case "excellent", "great", "very good", "très bon", "tres bon": self = .excellent
            case "good", "ok", "fine", "bon", "correct": self = .good
            case "poor", "fair", "average", "medium", "moyen", "médiocre", "mediocre": self = .poor
            case "bad", "high", "very poor", "mauvais": self = .bad
            default: return nil
            }
        }

        /// Out of 4: six criteria make 24 points, scaled to 20.
        var points: Double {
            switch self {
            case .excellent: 4
            case .good: 3
            case .poor: 1.5
            case .bad: 0
            }
        }
    }

    struct Criterion: Hashable {
        var name: String
        var value: String?
        var level: Level
        var detail: String?
    }

    /// Between 0 and 20.
    var value: Double
    var summary: String?
    var criteria: [Criterion] = []
    var improve: String?

    var level: Level {
        switch value {
        case 15...: .excellent
        case 10..<15: .good
        case 5..<10: .poor
        default: .bad
        }
    }

    var strengths: [Criterion] { criteria.filter { $0.level <= .good } }
    var concerns: [Criterion] { criteria.filter { $0.level > .good } }

    /// "16", or "15.5" when the bot gave a half point.
    var label: String { value.formatted(.number.precision(.fractionLength(0...1))) }

    /// The score the criteria add up to, when the bot gave them without a value.
    static func value(of criteria: [Criterion]) -> Double? {
        guard !criteria.isEmpty else { return nil }
        let points = criteria.reduce(0) { $0 + $1.level.points }
        return (points / (4 * Double(criteria.count)) * 20).rounded()
    }

    /// `16`, `"16/20"` or `{"value":16,"summary":…,"criteria":[{"name","value","level","detail"}],"improve":…}`.
    init?(_ raw: Any?) {
        if let number = CardQuantity(raw, unit: nil)?.number {
            self.init(value: number)
            return
        }
        guard let object = raw as? [String: Any] else { return nil }
        let f = ResponseBlockParser.Fields(json: object)
        let criteria = ResponseBlockParser.objects(object["criteria"] ?? object["details"] ?? object["factors"]).compactMap { entry -> Criterion? in
            let e = ResponseBlockParser.Fields(json: entry)
            guard let name = e.string("name", "label", "criterion"), let level = Level(e.string("level", "rating", "grade")) else { return nil }
            return Criterion(name: name, value: e.string("value", "amount"), level: level, detail: e.string("detail", "note", "comment"))
        }
        guard let value = f.number("value", "score", "total") ?? Self.value(of: criteria) else { return nil }
        self.init(value: value, summary: f.string("summary", "verdict", "comment"), criteria: criteria, improve: f.string("improve", "tip", "advice"))
    }

    init(value: Double, summary: String? = nil, criteria: [Criterion] = [], improve: String? = nil) {
        self.value = min(20, max(0, value))
        self.summary = summary
        self.criteria = criteria
        self.improve = improve
    }
}

struct RecipeIngredient: Hashable {
    var group: String?
    var name: String
    /// For the recipe's `servings`; nil when the amount is only text ("to taste").
    var quantity: Double?
    var unit: String?
    var text: String?

    /// The amount for `servings` when the recipe was written for `base`: "320 g", "1½", or the bot's text.
    func amount(servings: Double, base: Int) -> String? {
        guard let quantity else { return text }
        let number = Self.format(quantity * servings / Double(max(1, base)), unit: unit)
        return unit.map { "\(number) \($0)" } ?? number
    }

    /// Grams and millilitres to the nearest 5 above 50, other amounts to the quarter, written ¼ ½ ¾.
    static func format(_ value: Double, unit: String?) -> String {
        let fine = ["g", "ml", "mg", "cl"].contains(unit?.lowercased() ?? "")
        if fine && value >= 50 { return Int((value / 5).rounded() * 5).formatted() }
        if value >= 10 { return Int(value.rounded()).formatted() }
        let quarters = Int((value * 4).rounded())
        let whole = quarters / 4
        let fraction = ["", "¼", "½", "¾"][quarters % 4]
        if whole == 0 { return fraction.isEmpty ? "0" : fraction }
        return "\(whole)\(fraction)"
    }
}

struct RecipeStep: Hashable {
    var text: String
    /// Minutes of the step's timer.
    var timer: Double?
    /// Ingredients the step uses, as the bot named them.
    var uses: [String] = []
    var tip: String?
}

/// `::recipe`: a recipe to cook step by step, with its nutrition per serving and its score out of 20.
struct RecipePayload: Hashable {
    var name: String
    var servings = 1
    var time: CardQuantity?
    var prep: String?
    var difficulty: String?
    var keeps: String?
    var calories: CardQuantity?
    var protein: CardQuantity?
    var carbs: CardQuantity?
    var fat: CardQuantity?
    var fiber: CardQuantity?
    var score: FoodScore?
    var ingredients: [RecipeIngredient] = []
    var steps: [RecipeStep] = []
    var note: String?

    /// Ingredients in the order the bot listed them, under their group.
    var groups: [(name: String?, ingredients: [(index: Int, ingredient: RecipeIngredient)])] {
        var groups: [(name: String?, ingredients: [(index: Int, ingredient: RecipeIngredient)])] = []
        for (index, ingredient) in ingredients.enumerated() {
            if let last = groups.indices.last, groups[last].name == ingredient.group {
                groups[last].ingredients.append((index, ingredient))
            } else {
                groups.append((ingredient.group, [(index, ingredient)]))
            }
        }
        return groups
    }

    /// A step's ingredient with its amount for `servings` when the recipe lists it, as the bot wrote it otherwise.
    func use(_ name: String, servings: Double) -> String {
        let key = name.lowercased()
        guard let match = ingredients.first(where: {
            let ingredient = $0.name.lowercased()
            return ingredient.hasPrefix(key) || key.hasPrefix(ingredient)
        }), let amount = match.amount(servings: servings, base: self.servings) else { return name }
        return "\(amount) · \(name)"
    }
}

extension ResponseBlockParser {
    static func recipe(_ json: [String: Any]) -> RecipePayload? {
        let f = Fields(json: json)
        guard let name = f.string("name", "title", "dish") else { return nil }
        let macros = f.object("nutrition") ?? f.object("macros") ?? f.object("perServing") ?? f
        func macro(_ unit: String, _ keys: String...) -> CardQuantity? {
            for key in keys {
                if let value = CardQuantity(json[key], unit: unit) ?? CardQuantity(macros.json[key], unit: unit) { return value }
            }
            return nil
        }
        var group: String?
        let ingredients = ((json["ingredients"] ?? json["items"]) as? [Any] ?? []).compactMap { entry -> RecipeIngredient? in
            guard let entry = entry as? [String: Any] else { return text(entry).map { RecipeIngredient(group: group, name: $0) } }
            let e = Fields(json: entry)
            if let section = e.string("group", "section", "part") { group = section }
            guard let name = e.string("name", "ingredient", "food", "label") else { return nil }
            return RecipeIngredient(
                group: group, name: name, quantity: e.number("quantity", "qty", "amount"),
                unit: e.string("unit"), text: e.string("text", "portion", "note"))
        }
        let steps = ((json["steps"] ?? json["instructions"]) as? [Any] ?? []).compactMap { entry -> RecipeStep? in
            guard let entry = entry as? [String: Any] else { return text(entry).map { RecipeStep(text: $0) } }
            let e = Fields(json: entry)
            guard let text = e.string("text", "step", "instruction") else { return nil }
            return RecipeStep(
                text: text, timer: e.number("timer", "minutes", "duration"), uses: e.strings("uses", "ingredients"),
                tip: e.string("tip", "note"))
        }
        return RecipePayload(
            name: name, servings: max(1, f.int("servings", "portions", "serves") ?? 1),
            time: f.quantity("min", "time", "duration", "totalTime"),
            prep: f.string("prep", "rest", "marinade"), difficulty: f.string("difficulty", "level"),
            keeps: f.string("keeps", "storage"),
            calories: macro("kcal", "calories", "kcal", "energy"), protein: macro("g", "protein", "proteins"),
            carbs: macro("g", "carbs", "carbohydrates"), fat: macro("g", "fat", "fats", "lipids"),
            fiber: macro("g", "fiber", "fibre", "fibers"),
            score: FoodScore(json["score"] ?? json["quality"]),
            ingredients: ingredients, steps: steps, note: f.string("note", "comment"))
    }
}

/// When a cooked recipe is eaten, for the message that asks the bot to log it.
enum MealMoment: CaseIterable, Hashable {
    case breakfast, lunch, dinner, snack

    /// The moment the clock suggests: breakfast until 10:30, lunch until 15:00, a snack until 18:00, then dinner.
    static func at(_ date: Date, calendar: Calendar = .current) -> MealMoment {
        let parts = calendar.dateComponents([.hour, .minute], from: date)
        let minutes = (parts.hour ?? 12) * 60 + (parts.minute ?? 0)
        switch minutes {
        case ..<630: return .breakfast
        case ..<900: return .lunch
        case ..<1080: return .snack
        default: return .dinner
        }
    }

    var label: String {
        switch self {
        case .breakfast: String(localized: "Breakfast")
        case .lunch: String(localized: "Lunch")
        case .dinner: String(localized: "Dinner")
        case .snack: String(localized: "Snack")
        }
    }

    /// Ends the logging message: "for dinner", "as a snack".
    var phrase: String {
        switch self {
        case .breakfast: String(localized: "for breakfast")
        case .lunch: String(localized: "for lunch")
        case .dinner: String(localized: "for dinner")
        case .snack: String(localized: "as a snack")
        }
    }
}

extension RecipePayload {
    /// What the app sends the bot once the user says they ate the recipe; the bot logs it with its own tool.
    func logMessage(servings: Double, moment: MealMoment) -> String {
        let amount = servings == 1 ? String(localized: "one serving") : String(localized: "\(RecipeIngredient.format(servings, unit: nil)) servings")
        return String(localized: "I cooked “\(name)”: log \(amount) \(moment.phrase).")
    }
}
