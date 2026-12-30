import type { Exercise, Translate, Verdict } from "../exercises";

/**
 * How the effort moves with the backrest: upper chest, rest of the chest, front of the shoulders. Trend measured with
 * a barbell on 30 trained people (Rodríguez-Ridao et al., 2020, PMC7579505), turned into three levels.
 */
const EFFORT: Record<number, [1 | 2 | 3, 1 | 2 | 3, 1 | 2 | 3]> = { 0: [2, 3, 2], 15: [2, 2, 2], 30: [3, 2, 2], 45: [2, 1, 3], 60: [1, 1, 3] };

export function inclineDumbbellPress(t: Translate): Exercise {
  const verdicts: Record<number, Verdict> = {
    0: { tone: "plain", title: t("Flat bench", "Banc plat"), text: t("The upper, middle and lower chest work about the same.", "Le haut, le milieu et le bas des pectoraux travaillent à peu près autant.") },
    15: { tone: "plain", title: t("Slight incline", "Légèrement incliné"), text: t("The upper chest starts to take a little more.", "Le haut des pectoraux commence à prendre un peu plus.") },
    30: { tone: "good", title: t("Good setting", "Bon réglage"), text: t("This is where the upper chest works most.", "C'est ici que le haut des pectoraux travaille le plus.") },
    45: { tone: "bad", title: t("A bit high", "Un peu haut"), text: t("The front of the shoulders takes over from the chest.", "L'avant des épaules prend le dessus sur les pectoraux.") },
    60: { tone: "bad", title: t("Too high", "Trop haut"), text: t("The shoulders do most of the pushing. Keep this angle for them.", "Ce sont surtout les épaules qui poussent. Garde cet angle pour elles.") },
  };
  return {
    id: "incline-dumbbell-press",
    steps: [
      [t("Start", "Départ"), t("Dumbbells on each side of the upper chest, forearms vertical.", "Haltères de chaque côté du haut de la poitrine, avant-bras bien verticaux.")],
      [t("Push", "Pousse"), t("Press the dumbbells above your shoulders. Breathe out, over 1 to 2 seconds.", "Monte les haltères au-dessus des épaules. Souffle, en 1 à 2 secondes.")],
      [t("Top", "En haut"), t("Arms almost straight, dumbbells close without touching. Shoulders down.", "Bras presque tendus, haltères proches sans se toucher. Épaules basses.")],
      [t("Return", "Retour"), t("Lower over 3 seconds, breathing in, elbows slightly tucked, not flared.", "Descends en 3 secondes en inspirant, coudes un peu rentrés, pas en croix.")],
    ],
    avoid: [
      t("Elbows flared at 90° from the torso", "Les coudes écartés à 90° du buste"),
      t("Hips lifting off the seat", "Les fesses qui décollent de l'assise"),
      t("Wrists bent backward", "Les poignets cassés vers l'arrière"),
    ],
    muscles: [
      { name: t("Upper chest", "Haut des pectoraux"), level: (angle) => EFFORT[angle]![0] },
      { name: t("Middle and lower chest", "Milieu et bas des pectoraux"), level: (angle) => EFFORT[angle]![1] },
      { name: t("Front of the shoulders", "Avant des épaules"), level: (angle) => EFFORT[angle]![2] },
      { name: t("Triceps", "Triceps"), level: () => 1 },
    ],
    muscleNote: (angle) =>
      t(
        `Backrest at ${angle}°. Change the angle in Settings to see the effort move. Trend measured with a barbell on 30 trained people, 2020 study.`,
        `Dossier à ${angle}°. Change l'angle dans Réglages pour voir l'effort se déplacer. Tendance mesurée à la barre, 30 pratiquants, étude de 2020.`,
      ),
    settings: [
      { kind: "angle", name: t("Backrest", "Dossier") },
      {
        kind: "feet",
        name: t("Feet", "Pieds"),
        title: t("Flat and firmly planted", "À plat, bien ancrés"),
        text: t("Slide your hips to the back of the seat, then set your feet flat, slightly wider than your hips.", "Recule les fesses au fond de l'assise, puis pose les pieds à plat, un peu plus larges que les hanches."),
      },
      {
        kind: "pin",
        name: t("Pin", "Goupille"),
        title: t("Pull, set, release", "Tire, règle, relâche"),
        text: t("Pull the orange knob, raise the backrest, then release into a hole. Press on the backrest before you lie down.", "Tire le bouton orange, lève le dossier, puis relâche dans un trou. Appuie sur le dossier avant de t'allonger."),
      },
    ],
    options: [0, 15, 30, 45, 60].map((angle) => ({ value: angle, label: `${angle}°`, good: angle === 30 })),
    optionsLabel: t("Backrest angle", "Angle du dossier"),
    initial: 30,
    verdict: (angle) => verdicts[angle]!,
    otherView: t("Front", "Face"),
    views: {
      move: { target: [0, 0.8, -0.18], around: 52, above: 15, width: 1.75, height: 1.75 },
      side: { target: [0, 0.76, -0.2], around: 90, above: 5, width: 1.95, height: 1.7 },
      other: { target: [0, 0.9, -0.2], around: 8, above: 18, width: 1.6, height: 2.1 },
      angle: { target: [0, 0.62, -0.28], around: 82, above: 7, width: 1.75, height: 1.45 },
      feet: { target: [0, 0.4, 0.18], around: 48, above: 18, width: 1.3, height: 1.05 },
      pin: { target: [-0.05, 0.3, -0.32], around: -72, above: 8, width: 0.95, height: 0.8 },
      muscles: { target: [0, 0.84, -0.3], around: 34, above: 30, width: 1.25, height: 1.25 },
    },
  };
}
