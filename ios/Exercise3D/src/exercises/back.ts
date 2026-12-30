import type { Exercise, Mark, Translate, Verdict } from "../exercises";
import { handleLine, load, LOAD_AT_RIGHT, notches, plain, pointer } from "./shared";

const pullMuscles = (t: Translate): Exercise["muscles"] => [
  { name: t("Lats", "Grand dorsal"), level: plain(3) },
  { name: t("Middle of the back", "Milieu du dos"), level: plain(2) },
  { name: t("Biceps", "Biceps"), level: plain(2) },
  { name: t("Back of the shoulders", "Arrière des épaules"), level: plain(1) },
];

function rollers(t: Translate): Pick<Exercise, "options" | "optionsLabel" | "initial" | "verdict"> {
  return {
    options: notches(4, 0, 0.14, [1]),
    optionsLabel: t("Notches above the thighs", "Crans au-dessus des cuisses"),
    initial: 1,
    verdict: (notch): Verdict =>
      notch === 1
        ? { tone: "good", title: t("Good setting", "Bon réglage"), text: t("The rollers touch your thighs without crushing them: you stay seated on the last reps.", "Les boudins touchent les cuisses sans les écraser : tu restes assis sur les dernières répétitions.") }
        : { tone: "bad", title: t("Rollers too high", "Boudins trop hauts"), text: t("Your hips will lift off the seat as soon as the weight gets heavy. Bring the rollers down.", "Tes fesses vont décoller dès que la charge monte. Descends les boudins jusqu'aux cuisses.") },
  };
}

const rollerMarks = (t: Translate): Mark[] => [{ draw: "line", from: "roller", to: [0.18, 0.655, 0.3] }, { draw: "dot", at: "roller" }, pointer("roller pin", t("Roller pin", "Goupille des boudins"), 20, 62)];

export function latPulldown(t: Translate): Exercise {
  return {
    id: "lat-pulldown",
    path: "handL",
    steps: [
      [t("Start", "Départ"), t("Arms almost straight overhead, thighs held by the rollers, chest up.", "Bras presque tendus au-dessus de la tête, cuisses calées sous les boudins, poitrine sortie.")],
      [t("Pull", "Tire"), t("Lower your shoulders, then bring your elbows down to your ribs. Breathe out, 1 to 2 seconds.", "Baisse les épaules, puis descends les coudes vers les côtes. Souffle, en 1 à 2 secondes.")],
      [t("Bottom", "En bas"), t("Handles at shoulder height, shoulder blades squeezed. Hold for half a second.", "Poignées à hauteur des épaules, omoplates serrées. Tiens une demi-seconde.")],
      [t("Return", "Retour"), t("Go back up over 3 seconds, breathing in, until you feel your back stretch.", "Remonte en 3 secondes en inspirant, jusqu'à sentir le dos s'étirer.")],
    ],
    avoid: [
      t("Swinging backward to pull", "Se balancer en arrière pour tirer"),
      t("Pulling with the arms before the shoulders", "Tirer avec les bras avant de baisser les épaules"),
      t("Letting the weights slam at the top", "Laisser claquer les poids en haut"),
    ],
    muscles: pullMuscles(t),
    muscleNote: () => t("The handles spread apart as they come down: the lats work over a longer path.", "Les poignées s'écartent en descendant : le grand dorsal travaille sur un trajet plus long."),
    settings: [
      { kind: "roller", name: t("Rollers", "Boudins"), marks: rollerMarks(t) },
      {
        kind: "grip",
        name: t("Hands", "Mains"),
        title: t("Hook, do not crush", "Accroche, n'écrase pas"),
        text: t("Hold the handle like a hook and think of pulling with your elbow. Your forearms will tire later.", "Tiens la poignée comme un crochet et pense à tirer avec le coude. Tes avant-bras fatigueront moins vite."),
        marks: [pointer("elL", t("The elbow pulls", "Le coude tire"), 40, 40)],
      },
      load(t),
    ],
    ...rollers(t),
    otherView: t("Behind", "Derrière"),
    views: {
      move: { target: [0, 0.98, 0.15], around: 58, above: 10, width: 1.8, height: 2.0 },
      side: { target: [0, 0.95, 0.25], around: 90, above: 5, width: 1.95, height: 1.95 },
      other: { target: [0, 1.0, 0.1], around: 152, above: 12, width: 1.6, height: 1.95 },
      roller: { target: [0.05, 0.68, 0.25], around: 60, above: 12, width: 1.15, height: 1.0 },
      grip: { target: [0.15, 1.45, 0.15], around: 48, above: 6, width: 1.2, height: 1.05 },
      load: { target: [-0.78, 0.55, 0.42], around: 24, above: 10, width: 1.15, height: 1.2 },
      muscles: { target: [0, 1.0, 0.05], around: 150, above: 14, width: 1.4, height: 1.45 },
    },
  };
}

export function cablePulldown(t: Translate): Exercise {
  return {
    id: "cable-pulldown",
    path: "handL",
    steps: [
      [t("Start", "Départ"), t("Hands a little wider than your shoulders, arms almost straight, thighs held.", "Mains un peu plus larges que les épaules, bras presque tendus, cuisses calées.")],
      [t("Pull", "Tire"), t("Lower your shoulders, then bring the bar to your upper chest. Breathe out, 1 to 2 seconds.", "Baisse les épaules, puis amène la barre au haut de la poitrine. Souffle, en 1 à 2 secondes.")],
      [t("Bottom", "En bas"), t("Bar under your chin, elbows close to your ribs, body barely leaning back.", "Barre sous le menton, coudes près des côtes, buste à peine incliné vers l'arrière.")],
      [t("Return", "Retour"), t("Let the bar go up over 3 seconds, breathing in, without letting your shoulders jump.", "Laisse remonter la barre en 3 secondes en inspirant, sans relâcher les épaules d'un coup.")],
    ],
    avoid: [
      t("Pulling the bar behind the neck", "Tirer la barre derrière la nuque"),
      t("Swinging backward to pull", "Se balancer en arrière pour tirer"),
      t("A grip so wide that the movement gets short", "Une prise si large que le geste devient court"),
    ],
    muscles: pullMuscles(t),
    muscleNote: () => t("The lats bring the arms down, the biceps help bend the elbows.", "Le grand dorsal descend les bras, les biceps aident à plier les coudes."),
    settings: [
      { kind: "roller", name: t("Rollers", "Boudins"), marks: rollerMarks(t) },
      {
        kind: "grip",
        name: t("Hands", "Mains"),
        title: t("A hand's width past the shoulders", "Une main de plus que les épaules"),
        text: t("Palms forward, both hands at the same distance from the middle. At the bottom, the forearms are nearly vertical.", "Paumes vers l'avant, les deux mains à la même distance du milieu. En bas, les avant-bras sont presque verticaux."),
        marks: [{ draw: "line", from: "handL", to: "-handL", dashed: true }, { draw: "dot", at: "handL" }, { draw: "dot", at: "-handL" }],
      },
      load(t),
    ],
    ...rollers(t),
    otherView: t("Behind", "Derrière"),
    views: {
      move: { target: [0, 1.0, 0.15], around: 58, above: 9, width: 1.75, height: 2.1 },
      side: { target: [0, 1.0, 0.25], around: 90, above: 5, width: 1.9, height: 2.1 },
      other: { target: [0, 1.05, 0.1], around: 152, above: 11, width: 1.6, height: 2.05 },
      roller: { target: [0.05, 0.68, 0.25], around: 60, above: 12, width: 1.15, height: 1.0 },
      grip: { target: [0, 1.45, 0.15], around: 152, above: 6, width: 1.35, height: 1.05 },
      load: { target: [0.1, 0.55, 0.85], around: 62, above: 10, width: 1.15, height: 1.2 },
      muscles: { target: [0, 1.0, 0.05], around: 150, above: 14, width: 1.4, height: 1.45 },
    },
  };
}

const rowMuscles = (t: Translate): Exercise["muscles"] => [
  { name: t("Lats", "Grand dorsal"), level: plain(3) },
  { name: t("Middle of the back", "Milieu du dos"), level: plain(3) },
  { name: t("Back of the shoulders", "Arrière des épaules"), level: plain(2) },
  { name: t("Biceps", "Biceps"), level: plain(2) },
];

export function seatedRow(t: Translate): Exercise {
  return {
    id: "seated-row",
    path: "handL",
    steps: [
      [t("Start", "Départ"), t("Chest against the pad, arms stretched, shoulders let forward without rounding your back.", "Poitrine contre l'appui, bras tendus, épaules vers l'avant sans arrondir le dos.")],
      [t("Pull", "Tire"), t("Bring your elbows behind you, close to the body. Breathe out, over 1 to 2 seconds.", "Amène les coudes derrière toi, près du corps. Souffle, en 1 à 2 secondes.")],
      [t("Back", "Arrière"), t("Shoulder blades squeezed, chest still on the pad. Hold for half a second.", "Omoplates serrées, poitrine toujours sur l'appui. Tiens une demi-seconde.")],
      [t("Return", "Retour"), t("Let your arms go forward over 3 seconds, breathing in, and your shoulder blades open.", "Laisse repartir les bras en 3 secondes en inspirant, et les omoplates s'écarter.")],
    ],
    avoid: [
      t("The chest leaving the pad to pull", "La poitrine qui décolle de l'appui pour tirer"),
      t("Shoulders rising towards the ears", "Les épaules qui montent vers les oreilles"),
      t("Pulling with the wrists bent", "Tirer avec les poignets cassés"),
    ],
    muscles: rowMuscles(t),
    muscleNote: () => t("The pad holds your chest: your lower back rests while the middle of the back works.", "L'appui tient la poitrine : le bas du dos se repose pendant que le milieu du dos travaille."),
    settings: [
      { kind: "seat", name: t("Seat", "Siège"), marks: [...handleLine, pointer("seat lever", t("Seat lever", "Levier du siège"), 40, 56)] },
      {
        kind: "chest",
        name: t("Pad", "Appui"),
        title: t("Arms straight, weights lifted", "Bras tendus, poids décollés"),
        text: t("Set the chest pad so you can just reach the handles. With arms stretched, the weights must already hang.", "Règle l'appui pour atteindre tout juste les poignées. Bras tendus, les poids doivent déjà être décollés."),
        marks: [pointer("chest pin", t("Pad knob", "Bouton de l'appui"), 10, -72)],
      },
      load(t),
    ],
    options: notches(5, -0.07, 0.07, [3]),
    optionsLabel: t("Seat height", "Hauteur du siège"),
    initial: 3,
    verdict: (notch): Verdict => {
      if (notch < 3) return { tone: "bad", title: t("Seat too low", "Siège trop bas"), text: t("The handles come to your chest: the shoulders rise and the lats let go. Raise the seat.", "Les poignées arrivent à la poitrine : les épaules montent et le dos lâche. Monte le siège.") };
      if (notch > 3) return { tone: "bad", title: t("Seat too high", "Siège trop haut"), text: t("You pull towards your hips and the pad presses on your belly. Lower the seat.", "Tu tires vers les hanches et l'appui pousse sur le ventre. Baisse le siège.") };
      return { tone: "good", title: t("Good setting", "Bon réglage"), text: t("Handles at the bottom of the ribs, forearms level. The notch number may differ on your machine.", "Poignées au bas des côtes, avant-bras à l'horizontale. Le numéro du cran peut changer sur ta machine.") };
    },
    otherView: t("Behind", "Derrière"),
    views: {
      move: { target: [0, 0.92, 0.2], around: 66, above: 11, width: 1.7, height: 1.9 },
      side: { target: [0, 0.92, 0.25], around: 90, above: 5, width: 1.75, height: 1.9 },
      other: { target: [0, 0.92, 0.1], around: 148, above: 15, width: 1.5, height: 1.8 },
      seat: { target: [0.05, 0.78, 0.18], around: 64, above: 9, width: 1.35, height: 1.2 },
      chest: { target: [0.05, 0.95, 0.35], around: 78, above: 12, width: 1.1, height: 0.95 },
      load: { target: [-0.78, 0.55, 0.67], around: 24, above: 10, width: 1.15, height: 1.2 },
      muscles: { target: [0, 0.95, 0.05], around: 146, above: 16, width: 1.3, height: 1.3 },
    },
  };
}

export function cableRow(t: Translate): Exercise {
  const verdicts: Record<number, Verdict> = {
    1: { tone: "plain", title: t("Low pulley", "Poulie basse"), text: t("The cable rises towards you: it works, but it pulls your back forward more. Keep your chest up.", "Le câble monte vers toi : ça marche, mais il tire plus le dos vers l'avant. Garde la poitrine sortie.") },
    2: { tone: "good", title: t("Good setting", "Bon réglage"), text: t("Pulley level with your navel: the cable stays level when the handle touches your belly.", "Poulie à hauteur du nombril : le câble est horizontal quand la poignée touche le ventre.") },
    3: { tone: "bad", title: t("Too high", "Trop haut"), text: t("The cable comes down on you: the elbows rise and the lats work less. Lower the pulley.", "Le câble descend vers toi : les coudes montent et le grand dorsal travaille moins. Baisse la poulie.") },
  };
  return {
    id: "cable-row",
    path: "handL",
    steps: [
      [t("Start", "Départ"), t("Knees slightly bent, back flat, arms stretched. Lean forward a little, no more.", "Genoux un peu fléchis, dos plat, bras tendus. Penche-toi un peu vers l'avant, pas plus.")],
      [t("Pull", "Tire"), t("Sit up straight, then bring the handle to your navel. Breathe out, over 1 to 2 seconds.", "Redresse-toi, puis amène la poignée au nombril. Souffle, en 1 à 2 secondes.")],
      [t("Back", "Arrière"), t("Elbows behind the body, shoulder blades squeezed, chest up. Half a second.", "Coudes derrière le corps, omoplates serrées, poitrine sortie. Une demi-seconde.")],
      [t("Return", "Retour"), t("Let the handle go over 3 seconds, breathing in. The back stays flat.", "Laisse repartir la poignée en 3 secondes en inspirant. Le dos reste plat.")],
    ],
    avoid: [
      t("Rounding the lower back at the front", "Arrondir le bas du dos à l'avant"),
      t("Rocking the body to pull heavier", "Balancer le buste pour tirer plus lourd"),
      t("Locking the knees", "Verrouiller les genoux"),
    ],
    muscles: rowMuscles(t),
    muscleNote: () => t("Without a chest pad, your lower back also works, to hold you upright.", "Sans appui pour la poitrine, le bas du dos travaille aussi, pour te tenir droit."),
    settings: [
      { kind: "pulley", name: t("Pulley", "Poulie"), marks: [{ draw: "line", from: "pulley", to: "ring" }, pointer("pin", t("Pulley pin", "Goupille de la poulie"), 40, -66)] },
      {
        kind: "feet",
        name: t("Feet", "Pieds"),
        title: t("Knees slightly bent", "Genoux un peu fléchis"),
        text: t("Set your feet flat on the plates, then slide back until your arms are stretched and the weights hang.", "Pose les pieds à plat sur les plateaux, puis recule jusqu'à avoir les bras tendus et les poids décollés."),
        marks: [pointer("kneeL", t("Knee bent", "Genou fléchi"), 0, -66)],
      },
    ],
    options: [1, 2, 3].map((value) => ({ value, label: [t("Floor", "Au sol"), t("Navel", "Nombril"), t("Chest", "Poitrine")][value - 1]!, good: value === 2, at: [0.3, 0.72, 1.14][value - 1]! })),
    optionsLabel: t("Pulley height", "Hauteur de la poulie"),
    initial: 2,
    verdict: (option) => verdicts[option]!,
    otherView: t("Behind", "Derrière"),
    views: {
      move: { target: [0, 0.72, 0.42], around: 58, above: 11, width: 1.75, height: 1.6 },
      side: { target: [0, 0.72, 0.5], around: 90, above: 5, width: 1.95, height: 1.55 },
      other: { target: [0, 0.8, 0.2], around: 146, above: 15, width: 1.5, height: 1.55 },
      pulley: { target: [0, 0.86, 0.72], around: 74, above: 8, width: 1.85, height: 1.45 },
      feet: { target: [0, 0.6, 0.55], around: 62, above: 16, width: 1.4, height: 1.05 },
      muscles: { target: [0, 0.9, 0.05], around: 146, above: 16, width: 1.3, height: 1.3 },
    },
  };
}
