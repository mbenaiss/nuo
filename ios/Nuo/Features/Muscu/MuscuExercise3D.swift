import Foundation

/// The exercises shown in 3D (Resources/Exercise3D, built from ios/Exercise3D), found by the name the Coach gave them.
/// The raw value is the page's own identifier.
enum MuscuExercise3D: String, CaseIterable, Sendable {
    case legPress = "leg-press"
    case inclineDumbbellPress = "incline-dumbbell-press"

    /// `equipment` is the catalog's code: « Développé incliné » alone does not say dumbbells or barbell.
    init?(name: String, equipment: String?) {
        let name = name.folding(options: [.caseInsensitive, .diacriticInsensitive], locale: nil)
        let says = { (words: [String]) in words.contains { name.contains($0) } }
        if says(["leg press", "presse a cuisses"]) {
            // Calf raises, one leg at a time, and the machines whose seat is not set this way.
            let others = ["calf", "calves", "mollet", "single", "one leg", "one-leg", "unilat", "une jambe", "incline", "vertical", "45"]
            guard !says(others) else { return nil }
            self = .legPress
        } else if says(["incline"]), says(["developpe", "press"]) {
            guard says(["haltere", "dumbbell"]) || equipment == "dumbbells" else { return nil }
            self = .inclineDumbbellPress
        } else {
            return nil
        }
    }
}
