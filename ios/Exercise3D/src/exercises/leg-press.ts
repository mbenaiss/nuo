import type { Exercise, Translate } from "../exercises";

/** Knee angle at the start for each notch of the seat, measured on the modelled person. */
export const KNEE_ANGLES = [80, 82, 86, 89, 94, 99, 104, 110];

export function legPress(t: Translate): Exercise {
  return {
    id: "leg-press",
    steps: [
      [t("Start", "Départ"), t("Back and hips flat against the pad, knees at 90°, feet hip-width apart.", "Dos et fesses plaqués au dossier, genoux à 90°, pieds à la largeur des hanches.")],
      [t("Push", "Pousse"), t("Push with the whole foot, heels included. Breathe out, over 1 to 2 seconds.", "Pousse avec tout le pied, talons compris. Souffle, en 1 à 2 secondes.")],
      [t("Top", "En haut"), t("Legs almost straight. Keep your knees slightly bent, never locked.", "Jambes presque tendues. Garde les genoux un peu fléchis, sans les verrouiller.")],
      [t("Return", "Retour"), t("Come back over 3 seconds, breathing in. The weights must not slam.", "Reviens en 3 secondes en inspirant. Les poids ne doivent pas claquer.")],
    ],
    avoid: [
      t("Knees falling inward", "Les genoux qui rentrent vers l'intérieur"),
      t("The lower back lifting off the pad", "Le bas du dos qui décolle du dossier"),
      t("Heels lifting off the plate", "Les talons qui se soulèvent du plateau"),
    ],
    muscles: [
      { name: t("Quadriceps", "Quadriceps"), level: () => 3 },
      { name: t("Glutes", "Fessiers"), level: () => 2 },
      { name: t("Hamstrings", "Ischio-jambiers"), level: () => 1 },
      { name: t("Calves", "Mollets"), level: () => 1 },
    ],
    muscleNote: () => t("The quadriceps do most of the work. Feet higher on the plate: the glutes work more.", "Les quadriceps font l'essentiel. Pieds plus haut sur le plateau : les fessiers travaillent davantage."),
    settings: [
      { kind: "seat", name: t("Seat", "Siège") },
      {
        kind: "feet",
        name: t("Feet", "Pieds"),
        title: t("Middle of the plate", "Au milieu du plateau"),
        text: t("Hip-width apart, toes slightly out. The knee follows the foot, and the heel stays down.", "À la largeur des hanches, pointes légèrement ouvertes. Le genou suit la direction du pied, et le talon reste collé."),
      },
      {
        kind: "load",
        name: t("Load", "Charge"),
        title: t("The orange pin", "La goupille orange"),
        text: t("Push it all the way in under the plate you want. Turn it a little to check that it holds.", "Enfonce-la à fond sous la plaque voulue. Tourne-la un peu pour vérifier qu'elle est bien prise."),
      },
    ],
    options: KNEE_ANGLES.map((_, i) => ({ value: i + 1, label: String(i + 1), good: i === 3 || i === 4 })),
    optionsLabel: t("Seat notch", "Cran du siège"),
    initial: 4,
    verdict: (notch) => {
      const knee = KNEE_ANGLES[notch - 1]!;
      if (notch < 4) return { tone: "bad", title: t("Too close", "Trop près"), text: t(`Knee at ${knee}°: your hips may curl and your lower back lift off. Move the seat back.`, `Genou à ${knee}° : le bassin risque de s'enrouler et le bas du dos de décoller. Recule le siège.`) };
      if (notch === 4) return { tone: "good", title: t("Good setting", "Bon réglage"), text: t(`Knee at ${knee}° at the start, back flat. Look for this angle: the number may differ on your machine.`, `Genou à ${knee}° au départ, dos à plat. Cherche cet angle : le numéro peut changer sur ta machine.`) };
      if (notch === 5) return { tone: "good", title: t("Still good", "Encore bon"), text: t(`Knee at ${knee}° at the start: a slightly shorter movement, useful if your knees are sensitive.`, `Genou à ${knee}° au départ : un peu moins d'amplitude, utile si tes genoux sont sensibles.`) };
      return { tone: "bad", title: t("Too far", "Trop loin"), text: t(`Knee at ${knee}°: you lose the lower half of the movement. Bring the seat forward.`, `Genou à ${knee}° : tu perds la moitié basse du mouvement. Avance le siège.`) };
    },
    otherView: t("Behind", "Derrière"),
    views: {
      move: { target: [0, 0.76, 0.22], around: 62, above: 9, width: 2.0, height: 1.75 },
      side: { target: [0, 0.74, 0.25], around: 90, above: 4, width: 2.05, height: 1.75 },
      other: { target: [0, 0.85, -0.1], around: 151, above: 22, width: 1.5, height: 1.8 },
      seat: { target: [0, 0.68, 0.12], around: 72, above: 10, width: 1.6, height: 1.35 },
      feet: { target: [0, 0.82, 0.55], around: 138, above: 24, width: 1.05, height: 0.95 },
      load: { target: [-0.12, 0.55, 1.02], around: -68, above: 10, width: 1.15, height: 1.15 },
      muscles: { target: [0, 0.8, 0.15], around: 64, above: 14, width: 1.65, height: 1.4 },
    },
  };
}
