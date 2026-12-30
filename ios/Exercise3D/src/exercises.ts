import type { Vec3 } from "./pack";

export type Language = "en" | "fr";
export type ExerciseId = "leg-press" | "incline-dumbbell-press";
export type SettingKind = "seat" | "angle" | "feet" | "load" | "pin";
export type ViewName = "move" | "side" | "other" | "muscles" | SettingKind;

export interface View {
  target: Vec3;
  /** Around the person, 0 = in front, 90 = their left side; then above the horizon (degrees). */
  around: number;
  above: number;
  /** What must fit in the picture, in metres. */
  width: number;
  height: number;
}

export interface Verdict {
  tone: "good" | "bad" | "plain";
  title: string;
  text: string;
}

export interface Setting {
  kind: SettingKind;
  name: string;
  /** A setting without choices is explained: where it is and what to do. */
  title?: string;
  text?: string;
}

export interface Exercise {
  id: ExerciseId;
  /** Start, push, top, return. */
  steps: [title: string, text: string][];
  avoid: string[];
  /** In the order of the masks painted on the body; the level goes from 1 (light) to 3 (strong). */
  muscles: { name: string; level(option: number): 1 | 2 | 3 }[];
  muscleNote(option: number): string;
  settings: Setting[];
  /** Notches of the seat, or angles of the backrest: the first setting chooses among them. */
  options: { value: number; label: string; good: boolean }[];
  optionsLabel: string;
  /** The recommended one, shown first. */
  initial: number;
  verdict(option: number): Verdict;
  otherView: string;
  views: Partial<Record<ViewName, View>>;
}

/** Knee angle at the start for each notch of the seat, measured on the modelled person. */
export const KNEE_ANGLES = [80, 82, 86, 89, 94, 99, 104, 110];

export function exercise(id: ExerciseId, language: Language): Exercise {
  const t = (en: string, fr: string) => (language === "fr" ? fr : en);
  return id === "leg-press" ? legPress(t) : inclinePress(t);
}

type Translate = (en: string, fr: string) => string;

function legPress(t: Translate): Exercise {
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

/**
 * How the effort moves with the backrest: upper chest, rest of the chest, front of the shoulders. Trend measured with
 * a barbell on 30 trained people (Rodríguez-Ridao et al., 2020, PMC7579505), turned into three levels.
 */
const EFFORT: Record<number, [1 | 2 | 3, 1 | 2 | 3, 1 | 2 | 3]> = { 0: [2, 3, 2], 15: [2, 2, 2], 30: [3, 2, 2], 45: [2, 1, 3], 60: [1, 1, 3] };

function inclinePress(t: Translate): Exercise {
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

/** Labels of the screen itself. */
export function labels(language: Language) {
  const t = (en: string, fr: string) => (language === "fr" ? fr : en);
  return {
    move: t("Movement", "Mouvement"),
    settings: t("Settings", "Réglages"),
    muscles: t("Muscles", "Muscles"),
    side: t("Side", "Côté"),
    avoid: t("Avoid", "À éviter"),
    play: t("Play", "Lecture"),
    pause: t("Pause", "Pause"),
    progress: t("Position in the movement", "Avancement du mouvement"),
    stage: t("3D view of the exercise, turn it with your finger", "Vue 3D de l'exercice, à faire tourner du doigt"),
    loading: t("Preparing the 3D view", "Préparation de la vue 3D"),
    failed: t("The 3D view could not start on this device.", "La vue 3D n'a pas pu démarrer sur cet appareil."),
    levels: ["", t("Light", "Léger"), t("Medium", "Moyen"), t("Strong", "Fort")],
    seatLever: t("Seat lever", "Levier du siège"),
    pin: t("Pin", "Goupille"),
    heelDown: t("Heel down", "Talon collé"),
    footFlat: t("Foot flat", "Pied à plat"),
    forearm: t("Forearm vertical", "Avant-bras vertical"),
  };
}
export type Labels = ReturnType<typeof labels>;
