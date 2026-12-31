import Foundation
import Testing

struct RecipeCardTests {
    private func only(_ text: String) -> ResponseBlock? {
        let blocks = ResponseBlockParser.parse(text)
        return blocks.count == 1 ? blocks[0] : nil
    }

    private let bowl = #"::recipe {"name":"Bowl poulet tikka","servings":2,"time":25,"prep":"Marinade 15 min","difficulty":"Facile","keeps":"Se garde 3 jours","calories":675,"protein":55,"carbs":72,"fat":17,"fiber":6,"score":{"value":16,"summary":"Riche en protéines, peu de sucres.","criteria":[{"name":"Protéines","value":"55 g","level":"excellent","detail":"Excellente quantité"},{"name":"Sel","value":"1,9 g","level":"poor"}],"improve":"Sale la marinade à moitié."},"ingredients":[{"group":"Bowl","name":"Blanc de poulet, en cubes","quantity":320,"unit":"g"},{"name":"Poivron","quantity":1},{"group":"Raita","name":"Skyr","quantity":100,"unit":"g"},{"name":"Menthe","text":"quelques feuilles"},"Sel"],"steps":[{"text":"Fais dorer le poulet 6 à 8 min.","timer":8,"uses":["Blanc de poulet","Poivron"],"tip":"Cuit quand il n'est plus rosé."},"Dresse le bol."]}"#

    @Test func aRecipeReadsItsServingsNutritionIngredientsAndSteps() throws {
        guard case let .recipe(recipe)? = only(bowl) else { Issue.record("not a recipe card"); return }
        #expect(recipe.name == "Bowl poulet tikka")
        #expect(recipe.servings == 2)
        #expect(recipe.time == CardQuantity(text: nil, number: 25, unit: "min"))
        #expect(recipe.prep == "Marinade 15 min" && recipe.difficulty == "Facile" && recipe.keeps == "Se garde 3 jours")
        #expect(recipe.calories == CardQuantity(text: nil, number: 675, unit: "kcal"))
        #expect(recipe.protein?.number == 55 && recipe.fiber?.unit == "g")
        #expect(recipe.ingredients.map(\.name) == ["Blanc de poulet, en cubes", "Poivron", "Skyr", "Menthe", "Sel"])
        #expect(recipe.ingredients.map(\.group) == ["Bowl", "Bowl", "Raita", "Raita", "Raita"])
        #expect(recipe.groups.map(\.name) == ["Bowl", "Raita"])
        #expect(recipe.groups.map { $0.ingredients.map(\.index) } == [[0, 1], [2, 3, 4]])
        #expect(recipe.steps == [
            RecipeStep(text: "Fais dorer le poulet 6 à 8 min.", timer: 8, uses: ["Blanc de poulet", "Poivron"], tip: "Cuit quand il n'est plus rosé."),
            RecipeStep(text: "Dresse le bol."),
        ])
        let score = try #require(recipe.score)
        #expect(score.value == 16 && score.level == .excellent)
        #expect(score.strengths.map(\.name) == ["Protéines"])
        #expect(score.concerns.map(\.name) == ["Sel"])
        #expect(score.improve == "Sale la marinade à moitié.")
    }

    @Test func quantitiesFollowTheServingsPicked() throws {
        guard case let .recipe(recipe)? = only(bowl) else { Issue.record("not a recipe card"); return }
        let chicken = recipe.ingredients[0], pepper = recipe.ingredients[1], mint = recipe.ingredients[3], salt = recipe.ingredients[4]
        #expect(chicken.amount(servings: 2, base: 2) == "320 g")
        #expect(chicken.amount(servings: 1, base: 2) == "160 g")
        #expect(chicken.amount(servings: 3, base: 2) == "480 g")
        #expect(pepper.amount(servings: 1, base: 2) == "½")
        #expect(pepper.amount(servings: 3, base: 2) == "1½")
        #expect(mint.amount(servings: 4, base: 2) == "quelques feuilles")
        #expect(salt.amount(servings: 1, base: 2) == nil)
        #expect(recipe.use("Blanc de poulet", servings: 1) == "160 g · Blanc de poulet")
        #expect(recipe.use("Citron vert", servings: 1) == "Citron vert")
    }

    @Test func amountsRoundToWhatAKitchenMeasures() {
        #expect(RecipeIngredient.format(213, unit: "g") == "215")
        #expect(RecipeIngredient.format(52.4, unit: "ml") == "50")
        #expect(RecipeIngredient.format(37.5, unit: "g") == "38")
        #expect(RecipeIngredient.format(0.75, unit: nil) == "¾")
        #expect(RecipeIngredient.format(0.25, unit: "c. à c.") == "¼")
        #expect(RecipeIngredient.format(2, unit: nil) == "2")
        #expect(RecipeIngredient.format(0.05, unit: nil) == "0")
    }

    @Test func aScoreWithoutValueAddsUpItsCriteria() throws {
        let line = #"::recipe {"name":"Pâtes carbonara","score":{"criteria":[{"name":"Protéines","level":"bon"},{"name":"Fibres","level":"mauvais"},{"name":"Sucres ajoutés","level":"excellent"},{"name":"Sel","level":"moyen"},{"name":"Graisses saturées","level":"bad"},{"name":"Transformation","level":"good"},{"name":"Couleur","level":"jolie"}]}}"#
        guard case let .recipe(recipe)? = only(line) else { Issue.record("not a recipe card"); return }
        let score = try #require(recipe.score)
        #expect(score.criteria.count == 6)
        #expect(score.value == 10)
        #expect(score.level == .good)
    }

    @Test func aScoreIsANumberOrAnObjectBetweenZeroAndTwenty() {
        #expect(FoodScore(12)?.value == 12)
        #expect(FoodScore("14/20")?.value == 14)
        #expect(FoodScore(31)?.value == 20)
        #expect(FoodScore(["value": -2])?.value == 0)
        #expect(FoodScore(["summary": "Sans critère ni valeur"]) == nil)
        #expect(FoodScore(15.5)?.value == 15.5)
        #expect(FoodScore(16)?.label == "16")
        #expect(FoodScore(value: 4.9).level == .bad)
        #expect(FoodScore(value: 10).level == .good)
    }

    @Test func aRecipeNeedsAName() {
        #expect(only(#"::recipe {"servings":2,"steps":["Mélange."]}"#) == .paragraph(#"::recipe {"servings":2,"steps":["Mélange."]}"#))
    }

    @Test func aLoggedMealCarriesItsScoreAndTheDaysAverage() throws {
        let line = #"::meal {"name":"Bowl poulet tikka","meal":"Dîner","calories":675,"score":{"value":16,"summary":"Riche en protéines."},"goal":{"calories":2450},"day":{"calories":2140,"score":14}}"#
        guard case let .meal(meal)? = only(line) else { Issue.record("not a meal card"); return }
        #expect(meal.score?.value == 16 && meal.score?.summary == "Riche en protéines.")
        #expect(meal.day?.score == 14)
        #expect(meal.goal?.score == nil)
    }

    @Test func theClockSuggestsTheMeal() throws {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = try #require(TimeZone(identifier: "Europe/Paris"))
        func at(_ hour: Int, _ minute: Int) -> MealMoment {
            MealMoment.at(calendar.date(from: DateComponents(year: 2026, month: 11, day: 28, hour: hour, minute: minute))!, calendar: calendar)
        }
        #expect(at(7, 45) == .breakfast)
        #expect(at(12, 30) == .lunch)
        #expect(at(16, 15) == .snack)
        #expect(at(20, 44) == .dinner)
    }

    @Test func loggingTellsTheBotWhatWasEatenAndWhen() {
        let recipe = RecipePayload(name: "Bowl poulet tikka")
        #expect(recipe.logMessage(servings: 1, moment: .dinner) == "I cooked “Bowl poulet tikka”: log one serving for dinner.")
        #expect(recipe.logMessage(servings: 1.5, moment: .snack) == "I cooked “Bowl poulet tikka”: log 1½ servings as a snack.")
    }

    @Test func theWatchShowsARecipeInOneLine() {
        let line = #"::recipe {"name":"Bowl poulet tikka","calories":675,"score":16}"#
        #expect(MessageContent.blocks(line) == [.card(.compact(.init(kind: "RECIPE", symbol: "frying.pan.fill", tint: .neutral, title: "Bowl poulet tikka", detail: "675 kcal · 16/20")))])
    }
}
