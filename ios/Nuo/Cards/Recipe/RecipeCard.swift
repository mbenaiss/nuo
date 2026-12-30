import SwiftUI

/// Recipes logged from a card during this launch: a card scrolled back into view says "Logged" again.
@MainActor enum RecipeMemory {
    static var logged: Set<String> = []
}

/// `::recipe` in the conversation: score, nutrition per serving and the first ingredients, with Cook and Log.
struct RecipeCard: View {
    let payload: RecipePayload
    @Environment(\.sendCardPrompt) private var sendPrompt
    @State private var opened: RecipeModeView.Page?
    @State private var logged = false

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.md) {
            CardHeader(symbol: "frying.pan.fill", tint: .accent, title: payload.name, subtitle: subtitle) {
                if let calories = payload.calories {
                    VStack(alignment: .trailing, spacing: 0) {
                        Text(calories.value(maxFraction: 0))
                            .font(.system(.title2, design: .rounded, weight: .bold).monospacedDigit())
                            .foregroundStyle(Color.ink).lineLimit(1)
                        if calories.text == nil, let unit = calories.unit {
                            Text(unit).font(.caption.weight(.medium)).foregroundStyle(Color.text2)
                        }
                    }
                    .fixedSize()
                    .accessibilityElement(children: .combine)
                }
                FavoriteButton(favorite: ResponseBlock.recipe(payload).favorite)
            }
            if let score = payload.score {
                FoodScoreChip(score: score) { opened = .score }
            }
            nutrition
            if !payload.ingredients.isEmpty { ingredients }
            actions
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .card()
        .onAppear { logged = RecipeMemory.logged.contains(payload.name) }
        .sheet(item: $opened) { page in
            RecipeModeView(recipe: payload, start: page, canLog: sendPrompt != nil && !logged) { message in
                RecipeMemory.logged.insert(payload.name)
                logged = true
                sendPrompt?.send(message)
            }
        }
    }

    private var subtitle: String {
        var parts = [String(localized: "Recipe"), RecipeText.servings(Double(payload.servings))]
        if let time = payload.time { parts.append(time.line(maxFraction: 0)) }
        return parts.joined(separator: " · ")
    }

    @ViewBuilder private var nutrition: some View {
        let macros = RecipeText.macros(payload)
        if !macros.isEmpty {
            VStack(alignment: .leading, spacing: Spacing.xs) {
                MacroSplit(macros: macros)
                // Fiber stays out of the tiles so that protein, carbs and fat fit in one row with their full names.
                TileGrid(minimum: 92) {
                    ForEach(macros.filter { $0.kcalPerGram != nil }, id: \.label) { macro in
                        StatTile(label: macro.label, quantity: macro.quantity, dot: macro.color)
                    }
                }
            }
        }
    }

    private var ingredients: some View {
        VStack(alignment: .leading, spacing: Spacing.xxs) {
            Kicker(text: String(localized: "Ingredients · \(payload.ingredients.count)"), symbol: "list.bullet", tint: Color.text2)
            VStack(spacing: 0) {
                ForEach(Array(payload.ingredients.prefix(2).enumerated()), id: \.offset) { _, ingredient in
                    HStack(alignment: .firstTextBaseline, spacing: Spacing.xs) {
                        Text(ingredient.name).font(.subheadline).foregroundStyle(Color.ink)
                        Spacer(minLength: Spacing.xs)
                        if let amount = ingredient.amount(servings: Double(payload.servings), base: payload.servings) {
                            Text(amount).font(.caption.monospacedDigit()).foregroundStyle(Color.text2).lineLimit(1).fixedSize()
                        }
                    }
                    .padding(.vertical, Spacing.xs)
                    Divider().overlay(Color.line)
                }
                if payload.ingredients.count > 2 {
                    Text(verbatim: "+ " + payload.ingredients.dropFirst(2).map(\.name).joined(separator: ", "))
                        .font(.subheadline).foregroundStyle(Color.text2).lineLimit(1)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(.vertical, Spacing.xs)
                }
            }
        }
    }

    private var actions: some View {
        HStack(spacing: Spacing.xs) {
            Button {
                Haptics.tap()
                opened = payload.ingredients.isEmpty ? .steps : .ingredients
            } label: {
                Label(String(localized: "Cook"), systemImage: "play.fill")
                    .font(.subheadline.weight(.semibold)).foregroundStyle(.white)
                    .frame(maxWidth: .infinity).padding(.vertical, Spacing.sm)
                    .background(Color.accent, in: Capsule())
            }
            .buttonStyle(.plain)
            .disabled(payload.steps.isEmpty && payload.ingredients.isEmpty)
            if logged {
                Label(String(localized: "Logged"), systemImage: "checkmark")
                    .font(.subheadline.weight(.semibold)).foregroundStyle(Color.good)
                    .padding(.horizontal, Spacing.md).padding(.vertical, Spacing.sm)
                    .background(Color.good.opacity(0.14), in: Capsule())
            } else if sendPrompt != nil {
                Button {
                    Haptics.tap()
                    opened = .finish
                } label: {
                    Label(String(localized: "Log"), systemImage: "plus")
                        .font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                        .padding(.horizontal, Spacing.md).padding(.vertical, Spacing.sm)
                        .background(Color.chip, in: Capsule())
                }
                .buttonStyle(.plain)
            }
        }
    }
}

/// Words shared by the recipe card, recipe mode and the message that logs a recipe.
enum RecipeText {
    /// "1 serving", "1½ servings".
    static func servings(_ count: Double) -> String {
        count == 1 ? String(localized: "1 serving") : String(localized: "\(RecipeIngredient.format(count, unit: nil)) servings")
    }

    static func macros(_ recipe: RecipePayload, scale: Double = 1) -> [MealCard.Macro] {
        func scaled(_ quantity: CardQuantity?) -> CardQuantity? {
            guard let quantity else { return nil }
            guard scale != 1, let number = quantity.number, quantity.text == nil else { return quantity }
            return CardQuantity(text: nil, number: (number * scale).rounded(), unit: quantity.unit)
        }
        return [
            scaled(recipe.protein).map { MealCard.Macro(label: String(localized: "Protein"), quantity: $0, color: MealCard.proteinColor, kcalPerGram: 4) },
            scaled(recipe.carbs).map { MealCard.Macro(label: String(localized: "Carbs"), quantity: $0, color: MealCard.carbsColor, kcalPerGram: 4) },
            scaled(recipe.fat).map { MealCard.Macro(label: String(localized: "Fat"), quantity: $0, color: MealCard.fatColor, kcalPerGram: 9) },
            scaled(recipe.fiber).map { MealCard.Macro(label: String(localized: "Fiber"), quantity: $0, color: MealCard.fiberColor, kcalPerGram: nil) },
        ].compactMap { $0 }
    }
}
