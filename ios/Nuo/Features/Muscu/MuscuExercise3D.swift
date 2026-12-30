import Foundation

/// The exercises shown in 3D (Resources/Exercise3D, built from ios/Exercise3D), found by the name the Coach gave them.
/// The raw value is the page's own identifier.
enum MuscuExercise3D: String, CaseIterable, Sendable {
    case legPress = "leg-press"
    case hackSquat = "hack-squat"
    case legCurl = "leg-curl"
    case legExtension = "leg-extension"
    case pecFly = "pec-fly"
    case cableFly = "cable-fly"
    case inclineMachinePress = "incline-machine-press"
    case inclineDumbbellPress = "incline-dumbbell-press"
    case shoulderPress = "shoulder-press"
    case dumbbellShoulderPress = "shoulder-press-dumbbell"
    case latPulldown = "lat-pulldown"
    case cablePulldown = "cable-pulldown"
    case seatedRow = "seated-row"
    case cableRow = "cable-row"
    case tricepsRope = "triceps-rope"
    case tricepsBar = "triceps-bar"
    case hammerCurl = "hammer-curl"
    case curlBar = "curl-bar"

    /// Its small picture for the lists, a file of the app.
    var picture: String { "exercise-3d-\(rawValue).jpg" }

    private enum Tool { case machine, dumbbells, cable, other }

    /// `equipment` is the catalog's code: « Développé incliné » alone does not say dumbbells, machine or barbell. Showing
    /// how to set another machine would be worse than showing nothing, so what is not sure has no 3D view.
    init?(name: String, equipment: String?) {
        let name = name.folding(options: [.caseInsensitive, .diacriticInsensitive], locale: nil)
        let words = Set(name.split { !$0.isLetter && !$0.isNumber }.map(String.init))
        let says = { (parts: String...) in parts.contains { name.contains($0) } }
        // One arm or one leg at a time is another movement.
        guard !says("single", "one arm", "one-arm", "one leg", "one-leg", "unilat", "un bras", "une main", "une jambe", "alterne") else { return nil }

        // What the name says comes before the catalog: « Tirage vertical poulie haute » is the pulldown done on a cable.
        let tool: Tool? = if says("poulie", "cable", "corde", "rope") { .cable }
            else if says("haltere", "dumbbell") { .dumbbells }
            else if says("barre", "barbell", "smith", "kettlebell", "elastique") { .other }
            else if says("machine", "converging", "diverging", "matrix") { .machine }
            else {
                switch equipment {
                case "machine": .machine
                case "dumbbells": .dumbbells
                case "cable": .cable
                case .some: .other
                case nil: nil
                }
            }
        guard let found = Self.legs(says, tool) ?? Self.chest(says, tool) ?? Self.back(says, words, tool) ?? Self.arms(says, words, tool) else { return nil }
        self = found
    }

    private typealias Says = (String...) -> Bool

    private static func legs(_ says: Says, _ tool: Tool?) -> Self? {
        if says("leg press", "presse a cuisses") {
            // Calf raises, and the machines whose seat is not set this way.
            return says("calf", "calves", "mollet", "incline", "vertical", "45") ? nil : .legPress
        }
        if says("hack squat") { return tool == .other || says("inverse", "reverse") ? nil : .hackSquat }
        if says("leg curl") {
            guard !says("couche", "lying", "prone", "debout", "standing", "nordic"), tool == .machine || says("assis", "seated") else { return nil }
            return .legCurl
        }
        if says("leg extension") { return tool == nil || tool == .machine ? .legExtension : nil }
        return nil
    }

    private static func chest(_ says: Says, _ tool: Tool?) -> Self? {
        if says("pec fly", "pec deck", "butterfly", "chest fly", "cable fly", "crossover", "ecarte") {
            guard !says("rear", "reverse", "inverse", "oiseau", "incline", "decline", "couche", "sit-up", "situp") else { return nil }
            return tool == .cable ? .cableFly : tool == .machine ? .pecFly : nil
        }
        if says("incline"), says("developpe", "press"), !says("leg press", "cuisses") {
            return tool == .dumbbells ? .inclineDumbbellPress : tool == .machine ? .inclineMachinePress : nil
        }
        if says("shoulder press", "developpe epaule", "developpe militaire") {
            guard !says("debout", "standing", "arnold") else { return nil }
            return tool == .dumbbells ? .dumbbellShoulderPress : tool == .machine ? .shoulderPress : nil
        }
        return nil
    }

    private static func back(_ says: Says, _ words: Set<String>, _ tool: Tool?) -> Self? {
        if says("pulldown", "pull-down", "pull down", "tirage vertical", "tirage poitrine") {
            // The other grips are not the one shown.
            guard !says("triceps", "bras tendus", "straight", "nuque", "neck", "serre", "close", "supination", "neutre", "neutral", "corde", "rope") else { return nil }
            return tool == .cable ? .cablePulldown : tool == .machine ? .latPulldown : nil
        }
        if !words.isDisjoint(with: ["row", "rowing"]) || says("tirage horizontal") {
            guard !says("penche", "bent", "upright", "menton", "renegade", "haute", "high", "face", "debout", "standing") else { return nil }
            return tool == .cable ? .cableRow : tool == .machine ? .seatedRow : nil
        }
        return nil
    }

    private static func arms(_ says: Says, _ words: Set<String>, _ tool: Tool?) -> Self? {
        let rope = says("corde", "rope")
        if says("tricep", "pushdown", "push-down", "push down") {
            guard tool == .cable || says("pushdown", "push-down", "push down"), tool != .dumbbells else { return nil }
            guard !says("overhead", "au-dessus", "au dessus", "nuque", "derriere", "kickback", "inverse", "reverse", "supination") else { return nil }
            return rope ? .tricepsRope : .tricepsBar
        }
        guard words.contains("curl"), tool == .cable else { return nil }
        guard !says("leg", "haute", "high", "overhead", "incline", "inverse", "reverse", "pupitre", "preacher", "poignet", "wrist", "concentr") else { return nil }
        if says("marteau", "hammer") { return .hammerCurl }
        return rope ? nil : .curlBar
    }
}
