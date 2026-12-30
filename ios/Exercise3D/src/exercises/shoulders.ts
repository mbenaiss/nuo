import type { Exercise, Translate, Verdict } from "../exercises";
import { handleLine, load, LOAD_AT_RIGHT, notches, plain, pointer } from "./shared";

export function shoulderPress(t: Translate): Exercise {
  return {
    id: "shoulder-press",
    path: "handL",
    cues: [{ draw: "line", from: "elL", to: "wrL" }],
    steps: [
      [t("Start", "Départ"), t("Handles level with your shoulders, elbows under your hands, back against the pad.", "Poignées à hauteur des épaules, coudes sous les mains, dos plaqué au dossier.")],
      [t("Push", "Pousse"), t("Press upwards: the arms close by themselves. Breathe out, over 1 to 2 seconds.", "Pousse vers le haut : les bras se referment seuls. Souffle, en 1 à 2 secondes.")],
      [t("Top", "En haut"), t("Arms almost straight, without locking your elbows. Keep your neck free.", "Bras presque tendus, sans verrouiller les coudes. Garde le cou dégagé.")],
      [t("Return", "Retour"), t("Come down over 3 seconds, breathing in, until your hands are back at your shoulders.", "Descends en 3 secondes en inspirant, jusqu'à ramener les mains aux épaules.")],
    ],
    avoid: [
      t("Arching the lower back", "Creuser le bas du dos"),
      t("Shrugging towards the ears", "Hausser les épaules vers les oreilles"),
      t("Coming down too low if the shoulder pinches", "Descendre trop bas si l'épaule pince"),
    ],
    muscles: [
      { name: t("Front of the shoulders", "Avant des épaules"), level: plain(3) },
      { name: t("Side of the shoulders", "Côté des épaules"), level: plain(2) },
      { name: t("Triceps", "Triceps"), level: plain(2) },
      { name: t("Upper chest", "Haut des pectoraux"), level: plain(1) },
    ],
    muscleNote: () => t("The shoulders start the push, the triceps finish it when the arms straighten.", "Les épaules lancent la poussée, les triceps la terminent quand les bras se tendent."),
    settings: [
      { kind: "seat", name: t("Seat", "Siège"), marks: [...handleLine, pointer("seat lever", t("Seat lever", "Levier du siège"), 40, 60)] },
      {
        kind: "grip",
        name: t("Hands", "Mains"),
        title: t("Wrist above the elbow", "Le poignet au-dessus du coude"),
        text: t("From the front, the forearm stays vertical. If the elbow drifts inward or outward, change your grip.", "De face, l'avant-bras reste vertical. Si le coude part vers l'intérieur ou l'extérieur, change de prise."),
        marks: [{ draw: "line", from: "elL", to: "wrL" }, pointer("elL", t("Elbow under the hand", "Coude sous la main"), 0, 64)],
      },
      load(t),
    ],
    options: notches(5, -0.07, 0.07, [3]),
    optionsLabel: t("Seat height", "Hauteur du siège"),
    initial: 3,
    verdict: (notch): Verdict => {
      if (notch < 3) return { tone: "bad", title: t("Seat too low", "Siège trop bas"), text: t("The handles start near your ears: you lose the bottom of the movement. Raise the seat.", "Les poignées partent près des oreilles : tu perds le bas du mouvement. Monte le siège.") };
      if (notch > 3) return { tone: "bad", title: t("Seat too high", "Siège trop haut"), text: t("The handles start below your shoulders, which are pulled back. Lower the seat.", "Les poignées partent sous les épaules, qui sont tirées en arrière. Baisse le siège.") };
      return { tone: "good", title: t("Good setting", "Bon réglage"), text: t("Handles level with the shoulders. The notch number may differ on your machine.", "Poignées à hauteur des épaules. Le numéro du cran peut changer sur ta machine.") };
    },
    otherView: t("Front", "Face"),
    views: {
      move: { target: [0, 0.95, -0.02], around: 42, above: 11, width: 1.7, height: 1.95 },
      side: { target: [0, 0.92, -0.15], around: 90, above: 5, width: 1.9, height: 1.9 },
      other: { target: [-0.1, 0.98, 0], around: 4, above: 8, width: 1.7, height: 1.95 },
      seat: { target: [0.05, 0.85, 0.02], around: 38, above: 8, width: 1.45, height: 1.35 },
      grip: { target: [0.2, 1.08, 0.08], around: 16, above: 8, width: 1.0, height: 0.9 },
      load: LOAD_AT_RIGHT,
      muscles: { target: [0, 1.12, 0], around: 32, above: 14, width: 1.35, height: 1.3 },
    },
  };
}

export function dumbbellShoulderPress(t: Translate): Exercise {
  const verdicts: Record<number, Verdict> = {
    90: { tone: "plain", title: t("Straight up", "Tout droit"), text: t("Possible, but the lower back arches more easily. One notch back is more comfortable.", "Possible, mais le bas du dos se creuse plus facilement. Un cran en arrière est plus confortable.") },
    80: { tone: "good", title: t("Good setting", "Bon réglage"), text: t("Almost upright: the shoulders push and the back stays supported.", "Presque droit : les épaules poussent et le dos reste soutenu.") },
    70: { tone: "plain", title: t("A bit low", "Un peu couché"), text: t("The upper chest starts to help. Fine if your shoulders are sensitive.", "Le haut des pectoraux commence à aider. Ça va si tes épaules sont sensibles.") },
    60: { tone: "bad", title: t("Too low", "Trop couché"), text: t("This is becoming an incline press: the chest takes work from the shoulders.", "Ça devient un développé incliné : les pectoraux prennent du travail aux épaules.") },
  };
  const effort: Record<number, [1 | 2 | 3, 1 | 2 | 3, 1 | 2 | 3]> = { 90: [3, 2, 1], 80: [3, 2, 1], 70: [3, 2, 2], 60: [3, 1, 2] };
  return {
    id: "shoulder-press-dumbbell",
    path: "handL",
    cues: [{ draw: "line", from: "elL", to: "wrL" }, pointer("elL", t("Forearm vertical", "Avant-bras vertical"), 34, 56)],
    steps: [
      [t("Start", "Départ"), t("Dumbbells at ear height, palms forward, elbows under your wrists and slightly in front.", "Haltères à hauteur des oreilles, paumes vers l'avant, coudes sous les poignets et un peu devant.")],
      [t("Push", "Pousse"), t("Press up, letting the dumbbells come closer. Breathe out, over 1 to 2 seconds.", "Monte en laissant les haltères se rapprocher. Souffle, en 1 à 2 secondes.")],
      [t("Top", "En haut"), t("Arms almost straight above your head. The dumbbells do not touch.", "Bras presque tendus au-dessus de la tête. Les haltères ne se touchent pas.")],
      [t("Return", "Retour"), t("Lower over 3 seconds, breathing in, back to ear height.", "Descends en 3 secondes en inspirant, jusqu'à la hauteur des oreilles.")],
    ],
    avoid: [
      t("Arching the lower back", "Creuser le bas du dos"),
      t("Elbows pulled straight out to the sides", "Les coudes tirés franchement sur les côtés"),
      t("Banging the dumbbells together", "Cogner les haltères l'un contre l'autre"),
    ],
    muscles: [
      { name: t("Front of the shoulders", "Avant des épaules"), level: (angle) => effort[angle]![0] },
      { name: t("Side of the shoulders", "Côté des épaules"), level: (angle) => effort[angle]![1] },
      { name: t("Triceps", "Triceps"), level: plain(2) },
      { name: t("Upper chest", "Haut des pectoraux"), level: (angle) => effort[angle]![2] },
    ],
    muscleNote: (angle) => t(`Backrest at ${angle}°. The further it leans back, the more the chest helps.`, `Dossier à ${angle}°. Plus il est couché, plus les pectoraux aident.`),
    settings: [
      { kind: "angle", name: t("Backrest", "Dossier"), marks: [{ draw: "lean", at: [0.19, 0.5, -0.08] }] },
      {
        kind: "pin",
        name: t("Pin", "Goupille"),
        title: t("Pull, set, release", "Tire, règle, relâche"),
        text: t("Pull the orange knob, move the backrest, then release into a hole. Lean on it before picking up the weights.", "Tire le bouton orange, bouge le dossier, puis relâche dans un trou. Appuie-toi dessus avant de prendre les haltères."),
        marks: [pointer("back pin", t("Pin", "Goupille"), 40, 62)],
      },
      {
        kind: "feet",
        name: t("Feet", "Pieds"),
        title: t("Flat and firmly planted", "À plat, bien ancrés"),
        text: t("Feet slightly wider than your hips. To lift the dumbbells, rest them on your thighs and push with your knees.", "Pieds un peu plus larges que les hanches. Pour monter les haltères, pose-les sur les cuisses et aide-toi des genoux."),
        marks: [pointer({ at: "ankL", by: [0, -0.05, 0.1] }, t("Foot flat", "Pied à plat"), 30, -76)],
      },
    ],
    options: [90, 80, 70, 60].map((angle) => ({ value: angle, label: `${angle}°`, good: angle === 80, at: 90 - angle })),
    optionsLabel: t("Backrest angle", "Angle du dossier"),
    initial: 80,
    verdict: (angle) => verdicts[angle]!,
    otherView: t("Front", "Face"),
    views: {
      move: { target: [0, 0.95, 0.02], around: 38, above: 10, width: 1.6, height: 1.95 },
      side: { target: [0, 0.92, 0], around: 90, above: 5, width: 1.7, height: 1.9 },
      other: { target: [0, 0.98, 0], around: 0, above: 6, width: 1.5, height: 1.95 },
      angle: { target: [0, 0.78, -0.02], around: 84, above: 6, width: 1.55, height: 1.45 },
      pin: { target: [0.05, 0.42, -0.1], around: 72, above: 8, width: 1.05, height: 0.85 },
      feet: { target: [0, 0.4, 0.25], around: 44, above: 16, width: 1.3, height: 1.05 },
      muscles: { target: [0, 1.12, 0], around: 30, above: 14, width: 1.35, height: 1.3 },
    },
  };
}
