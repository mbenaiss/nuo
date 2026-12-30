import Foundation
import Testing

/// Names as the Coach writes them in a session, in French and in English.
struct MuscuExercise3DTests {
    @Test(arguments: ["Leg Press", "leg press (Matrix)", "Presse à cuisses", "PRESSE A CUISSES"])
    func theLegPressIsFound(name: String) {
        #expect(MuscuExercise3D(name: name, equipment: "machine") == .legPress)
        #expect(MuscuExercise3D(name: name, equipment: nil) == .legPress)
    }

    @Test(arguments: ["Développé incliné haltères", "Developpe incline halteres", "Incline Dumbbell Press"])
    func theInclinePressIsFoundByItsDumbbells(name: String) {
        #expect(MuscuExercise3D(name: name, equipment: nil) == .inclineDumbbellPress)
    }

    @Test func theCatalogSaysWhichInclinePressItIs() {
        #expect(MuscuExercise3D(name: "Développé incliné", equipment: "dumbbells") == .inclineDumbbellPress)
        #expect(MuscuExercise3D(name: "Développé incliné", equipment: "barbell") == nil)
        #expect(MuscuExercise3D(name: "Incline Press", equipment: nil) == nil)
    }

    /// Showing the setting of another machine would be worse than showing nothing.
    @Test(arguments: [
        "Single-Leg Press", "Presse à cuisses unilatérale", "Leg Press Calf Raise", "Mollets à la presse à cuisses", "45° Leg Press",
        "Développé couché haltères", "Curl incliné haltères", "Incline Leg Press", "Chest Press", "Leg Extension", "Seated Row",
    ])
    func anotherExerciseHasNo3DView(name: String) {
        let equipment = name.contains("haltères") ? "dumbbells" : "machine"
        #expect(MuscuExercise3D(name: name, equipment: equipment) == nil)
    }

    @Test func theLineUnderTheNameGivesTheLoadWhenKnown() {
        let french = Locale(identifier: "fr_FR")
        #expect(MuscuFormat.lift(sets: 3, reps: 10, kg: 73, locale: french) == "3 × 10 · 73 kg")
        #expect(MuscuFormat.lift(sets: 4, reps: 8, kg: 16.5, locale: french) == "4 × 8 · 16,5 kg")
        #expect(MuscuFormat.lift(sets: 3, reps: 12, kg: nil, locale: french) == "3 × 12")
    }
}
