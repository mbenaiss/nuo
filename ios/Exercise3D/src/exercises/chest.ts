import type { Exercise, Translate, Verdict } from "../exercises";
import { handleLine, load, LOAD_AT_RIGHT, notches, plain, pointer } from "./shared";

export function pecFly(t: Translate): Exercise {
  return {
    id: "pec-fly",
    path: "handL",
    cues: [pointer("elL", t("Elbow soft, fixed", "Coude souple, fixe"), 0, 66)],
    steps: [
      [t("Start", "Départ"), t("Arms open in line with your chest, elbows slightly bent, back flat on the pad.", "Bras ouverts dans l'alignement de la poitrine, coudes un peu fléchis, dos plaqué au dossier.")],
      [t("Close", "Ferme"), t("Bring the handles together as if hugging a tree. Breathe out, over 1 to 2 seconds.", "Rapproche les poignées comme pour enlacer un arbre. Souffle, en 1 à 2 secondes.")],
      [t("Closed", "Fermé"), t("Hands almost touching in front of your chest. Squeeze for half a second.", "Mains presque jointes devant la poitrine. Contracte une demi-seconde.")],
      [t("Return", "Retour"), t("Open over 3 seconds, breathing in. Stop when your elbows reach your chest line.", "Ouvre en 3 secondes en inspirant. Arrête-toi quand les coudes arrivent à hauteur du buste.")],
    ],
    avoid: [
      t("Opening the arms far behind the body", "Ouvrir les bras loin derrière le corps"),
      t("Bending and straightening the elbows", "Plier et tendre les coudes pendant le geste"),
      t("Shoulders rising towards the ears", "Les épaules qui montent vers les oreilles"),
    ],
    muscles: [
      { name: t("Chest", "Pectoraux"), level: plain(3) },
      { name: t("Front of the shoulders", "Avant des épaules"), level: plain(2) },
      { name: t("Biceps", "Biceps"), level: plain(1) },
    ],
    muscleNote: () => t("The chest closes the arms on its own: the triceps hardly help, unlike in a press.", "Les pectoraux ferment les bras seuls : les triceps n'aident presque pas, contrairement à un développé."),
    settings: [
      { kind: "seat", name: t("Seat", "Siège"), marks: [...handleLine, pointer("seat lever", t("Seat lever", "Levier du siège"), 40, 60)] },
      {
        kind: "grip",
        name: t("Hands", "Mains"),
        title: t("Wrists straight", "Poignets droits"),
        text: t("Hold the handles without crushing them, wrist in line with the forearm. The elbows lead, not the hands.", "Tiens les poignées sans les écraser, poignet dans l'axe de l'avant-bras. Ce sont les coudes qui mènent."),
        marks: [pointer("wrL", t("Wrist straight", "Poignet droit"), -20, -64)],
      },
      load(t),
    ],
    options: notches(5, -0.07, 0.07, [3]),
    optionsLabel: t("Seat height", "Hauteur du siège"),
    initial: 3,
    verdict: (notch): Verdict => {
      if (notch < 3) return { tone: "bad", title: t("Seat too low", "Siège trop bas"), text: t("The handles come up to your shoulders, which do the work instead of the chest. Raise the seat.", "Les poignées arrivent aux épaules, qui travaillent à la place des pectoraux. Monte le siège.") };
      if (notch > 3) return { tone: "bad", title: t("Seat too high", "Siège trop haut"), text: t("The handles are under your chest: your arms point down. Lower the seat.", "Les poignées passent sous la poitrine et tes bras descendent. Baisse le siège.") };
      return { tone: "good", title: t("Good setting", "Bon réglage"), text: t("Handles at mid-chest, arms level. The notch number may differ on your machine.", "Poignées au milieu de la poitrine, bras à l'horizontale. Le numéro du cran peut changer sur ta machine.") };
    },
    otherView: t("Front", "Face"),
    views: {
      move: { target: [0, 0.98, 0.05], around: 36, above: 12, width: 1.75, height: 1.85 },
      side: { target: [0, 0.95, -0.05], around: 90, above: 5, width: 1.95, height: 1.85 },
      other: { target: [0, 1.0, 0.1], around: 0, above: 8, width: 1.75, height: 1.85 },
      seat: { target: [0.05, 0.85, 0.05], around: 30, above: 8, width: 1.65, height: 1.35 },
      grip: { target: [0.45, 1.02, 0.05], around: 28, above: 14, width: 1.0, height: 0.85 },
      load: { target: [-0.15, 0.55, -0.6], around: -66, above: 10, width: 1.15, height: 1.2 },
      muscles: { target: [0, 1.0, 0.08], around: 24, above: 14, width: 1.5, height: 1.3 },
    },
  };
}

export function cableFly(t: Translate): Exercise {
  const verdicts: Record<number, Verdict> = {
    1: { tone: "plain", title: t("Low pulleys", "Poulies basses"), text: t("The hands go up as they close: more for the upper chest. A variant, not a mistake.", "Les mains montent en se fermant : plus pour le haut des pectoraux. Une variante, pas une erreur.") },
    2: { tone: "good", title: t("Good setting", "Bon réglage"), text: t("Both pulleys at chest height, at the same notch. Same movement as the machine.", "Les deux poulies à hauteur de poitrine, au même cran. Le même geste qu'à la machine.") },
    3: { tone: "plain", title: t("High pulleys", "Poulies hautes"), text: t("The hands go down as they close: more for the lower chest. A variant, not a mistake.", "Les mains descendent en se fermant : plus pour le bas des pectoraux. Une variante, pas une erreur.") },
  };
  return {
    id: "cable-fly",
    path: "handL",
    cues: [pointer("elL", t("Elbow soft, fixed", "Coude souple, fixe"), 0, 66)],
    steps: [
      [t("Start", "Départ"), t("One foot forward, body leaning slightly, arms open with elbows a little bent.", "Un pied devant, buste à peine penché, bras ouverts et coudes un peu fléchis.")],
      [t("Close", "Ferme"), t("Bring your hands together in front of your chest. Breathe out, over 1 to 2 seconds.", "Rapproche les mains devant la poitrine. Souffle, en 1 à 2 secondes.")],
      [t("Closed", "Fermé"), t("Hands almost touching, chest squeezed for half a second. The body has not moved.", "Mains presque jointes, pectoraux contractés une demi-seconde. Le buste n'a pas bougé.")],
      [t("Return", "Retour"), t("Open over 3 seconds, breathing in. Stop when your hands are level with your chest.", "Ouvre en 3 secondes en inspirant. Arrête-toi quand les mains arrivent au niveau du buste.")],
    ],
    avoid: [
      t("Pushing with the body to finish", "Pousser avec le buste pour finir"),
      t("Letting the cables pull the arms back", "Laisser les câbles tirer les bras en arrière"),
      t("Straightening the arms like a press", "Tendre les bras comme dans un développé"),
    ],
    muscles: [
      { name: t("Chest", "Pectoraux"), level: plain(3) },
      { name: t("Front of the shoulders", "Avant des épaules"), level: plain(2) },
      { name: t("Biceps", "Biceps"), level: plain(1) },
    ],
    muscleNote: () => t("The cable pulls all the way: the chest keeps working even with the hands together.", "Le câble tire jusqu'au bout : les pectoraux travaillent encore quand les mains se rejoignent."),
    settings: [
      { kind: "pulley", name: t("Pulleys", "Poulies"), marks: [{ draw: "line", from: "pulleyL", to: "ringL" }, pointer("pin", t("Pulley pin", "Goupille de la poulie"), -30, 70)] },
      {
        kind: "feet",
        name: t("Feet", "Pieds"),
        title: t("One foot forward", "Un pied devant"),
        text: t("Stand one step in front of the columns, so the cables stay taut. Change the front foot at each set.", "Place-toi un pas devant les colonnes pour que les câbles restent tendus. Change de pied à chaque série."),
        marks: [pointer({ at: "ankL", by: [0, -0.05, 0.1] }, t("Front foot", "Pied avant"), 30, -70)],
      },
    ],
    options: [1, 2, 3].map((value) => ({ value, label: [t("Low", "Basses"), t("Chest", "Poitrine"), t("High", "Hautes")][value - 1]!, good: value === 2, at: [0.86, 1.32, 1.78][value - 1]! })),
    optionsLabel: t("Pulley height", "Hauteur des poulies"),
    initial: 2,
    verdict: (option) => verdicts[option]!,
    otherView: t("Front", "Face"),
    views: {
      move: { target: [0, 0.98, 0.05], around: 26, above: 10, width: 1.95, height: 2.0 },
      side: { target: [0, 0.95, 0.15], around: 62, above: 8, width: 1.7, height: 1.95 },
      other: { target: [0, 0.98, 0], around: 0, above: 6, width: 2.35, height: 2.0 },
      pulley: { target: [0.72, 1.15, 0.0], around: -22, above: 8, width: 1.5, height: 1.5 },
      feet: { target: [0, 0.45, 0.05], around: 38, above: 16, width: 1.5, height: 1.2 },
      muscles: { target: [0, 1.25, 0.08], around: 18, above: 12, width: 1.45, height: 1.15 },
    },
  };
}

export function inclineMachinePress(t: Translate): Exercise {
  return {
    id: "incline-machine-press",
    path: "handL",
    cues: [{ draw: "line", from: "elL", to: "wrL" }],
    steps: [
      [t("Start", "Départ"), t("Handles level with your upper chest, back and hips against the pads, elbows under your hands.", "Poignées à hauteur du haut de la poitrine, dos et fesses plaqués, coudes sous les mains.")],
      [t("Push", "Pousse"), t("Press up and forward: the arms close by themselves. Breathe out, over 1 to 2 seconds.", "Pousse vers le haut et l'avant : les bras se referment seuls. Souffle, en 1 à 2 secondes.")],
      [t("Top", "En haut"), t("Arms almost straight, shoulders still against the pad. Do not lock your elbows.", "Bras presque tendus, épaules toujours contre le dossier. Ne verrouille pas les coudes.")],
      [t("Return", "Retour"), t("Come back over 3 seconds, breathing in. The weights must not touch between two reps.", "Reviens en 3 secondes en inspirant. Les poids ne doivent pas se poser entre deux répétitions.")],
    ],
    avoid: [
      t("Shoulders leaving the pad at the top", "Les épaules qui décollent du dossier en haut"),
      t("Arching to push harder", "Se cambrer pour pousser plus fort"),
      t("Wrists bent backward", "Les poignets cassés vers l'arrière"),
    ],
    muscles: [
      { name: t("Upper chest", "Haut des pectoraux"), level: plain(3) },
      { name: t("Middle and lower chest", "Milieu et bas des pectoraux"), level: plain(2) },
      { name: t("Front of the shoulders", "Avant des épaules"), level: plain(2) },
      { name: t("Triceps", "Triceps"), level: plain(2) },
    ],
    muscleNote: () => t("The handles close in as they rise: this is what brings the upper chest in at the end.", "Les poignées se rapprochent en montant : c'est ce qui fait travailler le haut des pectoraux jusqu'au bout."),
    settings: [
      { kind: "seat", name: t("Seat", "Siège"), marks: [...handleLine, pointer("seat lever", t("Seat lever", "Levier du siège"), 40, 60)] },
      {
        kind: "grip",
        name: t("Hands", "Mains"),
        title: t("Bar in the heel of the hand", "La barre dans le talon de la main"),
        text: t("The thumb goes round the handle, the wrist stays above the elbow. This way the push goes straight.", "Le pouce fait le tour de la poignée, le poignet reste au-dessus du coude. La poussée part droit."),
        marks: [{ draw: "line", from: "elL", to: "wrL" }, pointer("handL", t("Thumb closed", "Pouce fermé"), 0, -60)],
      },
      load(t),
    ],
    options: notches(5, -0.07, 0.07, [3]),
    optionsLabel: t("Seat height", "Hauteur du siège"),
    initial: 3,
    verdict: (notch): Verdict => {
      if (notch < 3) return { tone: "bad", title: t("Seat too low", "Siège trop bas"), text: t("The handles start near your neck: the shoulders take over. Raise the seat.", "Les poignées partent près du cou : les épaules prennent le dessus. Monte le siège.") };
      if (notch > 3) return { tone: "bad", title: t("Seat too high", "Siège trop haut"), text: t("The handles start under your chest and the elbows go far back. Lower the seat.", "Les poignées partent sous la poitrine et les coudes reculent trop. Baisse le siège.") };
      return { tone: "good", title: t("Good setting", "Bon réglage"), text: t("Handles at the upper chest, elbows under the hands. The notch number may differ on your machine.", "Poignées au haut de la poitrine, coudes sous les mains. Le numéro du cran peut changer sur ta machine.") };
    },
    otherView: t("Front", "Face"),
    views: {
      move: { target: [0, 0.85, -0.02], around: 44, above: 13, width: 1.7, height: 1.75 },
      side: { target: [0, 0.8, -0.15], around: 90, above: 5, width: 1.9, height: 1.7 },
      other: { target: [-0.1, 0.88, 0], around: 4, above: 12, width: 1.7, height: 1.75 },
      seat: { target: [0.05, 0.75, 0.02], around: 42, above: 10, width: 1.45, height: 1.3 },
      grip: { target: [0.25, 0.98, 0.05], around: 38, above: 14, width: 0.95, height: 0.85 },
      load: LOAD_AT_RIGHT,
      muscles: { target: [0, 0.95, -0.05], around: 30, above: 20, width: 1.3, height: 1.2 },
    },
  };
}
