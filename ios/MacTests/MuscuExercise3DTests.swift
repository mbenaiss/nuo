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

    /// His « Full body » session and its replacements, with the equipment the catalog gives.
    @Test(arguments: [
        ("Pec Fly", "machine", MuscuExercise3D.pecFly), ("Pec Fly poulie", "cable", .cableFly),
        ("Développé incliné machine", nil, .inclineMachinePress), ("Développé incliné haltères", "dumbbells", .inclineDumbbellPress),
        ("Converging Shoulder Press", "machine", .shoulderPress), ("Shoulder Press haltères", "dumbbells", .dumbbellShoulderPress),
        ("Diverging Lat Pulldown", "machine", .latPulldown), ("Tirage vertical poulie haute", "cable", .cablePulldown),
        ("Diverging Seated Row", "machine", .seatedRow), ("Rowing poulie basse", "cable", .cableRow),
        ("Leg Press", "machine", .legPress), ("Hack Squat", "machine", .hackSquat),
        ("Seated Leg Curl", "machine", .legCurl), ("Leg Extension", "machine", .legExtension),
        ("Extension triceps à la poulie corde", "cable", .tricepsRope), ("Extension triceps poulie barre", "cable", .tricepsBar),
        ("Curl marteau à la poulie corde", "cable", .hammerCurl), ("Curl poulie barre EZ", "cable", .curlBar),
    ] as [(String, String?, MuscuExercise3D)])
    func everyExerciseOfTheProgrammeIsFound(name: String, equipment: String?, model: MuscuExercise3D) {
        #expect(MuscuExercise3D(name: name, equipment: equipment) == model)
        // A session shown before the catalog has loaded; « Pec Fly » alone could be done with dumbbells.
        if !["Pec Fly"].contains(name) { #expect(MuscuExercise3D(name: name, equipment: nil) == model) }
    }

    @Test(arguments: [
        ("Machine Shoulder Press", MuscuExercise3D.shoulderPress), ("Dumbbell Shoulder Press", .dumbbellShoulderPress), ("Développé épaules haltères", .dumbbellShoulderPress),
        ("Cable Lat Pulldown", .cablePulldown), ("Seated Cable Row", .cableRow), ("Tirage horizontal poulie", .cableRow), ("Cable Crossover", .cableFly), ("Écarté à la poulie", .cableFly),
        ("Triceps Rope Pushdown", .tricepsRope), ("Triceps Pushdown", .tricepsBar), ("Cable Hammer Curl", .hammerCurl), ("Curl biceps à la poulie basse", .curlBar),
    ] as [(String, MuscuExercise3D)])
    func otherWaysToSayThemAreFound(name: String, model: MuscuExercise3D) {
        #expect(MuscuExercise3D(name: name, equipment: nil) == model)
    }

    /// Showing the setting of another machine would be worse than showing nothing.
    @Test(arguments: [
        "Single-Leg Press", "Presse à cuisses unilatérale", "Leg Press Calf Raise", "Mollets à la presse à cuisses", "45° Leg Press",
        "Développé couché haltères", "Curl incliné haltères", "Incline Leg Press", "Chest Press", "Biceps Curl", "Triceps Press", "Triceps Extension machine",
        "Rear Delt (Pec Fly inversé)", "Écarté couché haltères", "Leg Curl couché", "Prone Leg Curl", "Leg Extension unilatérale", "Hack Squat barre",
        "Shoulder Press kettlebell", "Push press", "Développé militaire barre", "Lat Pulldown prise serrée", "Pulldown bras tendus corde", "Tirage poulie visage (face pull)",
        "Rowing buste penché barre", "Rowing un bras haltère", "Renegade row haltères", "Curl marteau haltères", "Curl poulie haute", "Crunch poulie haute",
        "Extension triceps haltère", "Extension triceps poulie au-dessus de la tête corde", "Lateral Raise machine", "Calf Extension", "Back Extension", "Corde à sauter",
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
