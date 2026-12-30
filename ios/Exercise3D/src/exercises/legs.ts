import type { Exercise, Mark, Translate, Verdict } from "../exercises";
import { load, LOAD_AT_RIGHT, notches, plain, pointer } from "./shared";

const kneeMarks = (t: Translate): Mark[] => [
  { draw: "line", from: { at: "kneeL", by: [0.07, 0, 0] }, to: "axle" },
  { draw: "dot", at: { at: "kneeL", by: [0.07, 0, 0] } },
  pointer("axle", t("Axis of the machine", "Axe de la machine"), -36, -78),
  pointer("back knob", t("Backrest knob", "Bouton du dossier"), 40, 58),
];

function backrest(t: Translate): Pick<Exercise, "options" | "optionsLabel" | "initial" | "verdict"> {
  return {
    options: notches(5, -0.06, 0.06, [3]),
    optionsLabel: t("Backrest notch", "Cran du dossier"),
    initial: 3,
    verdict: (notch): Verdict => {
      if (notch < 3) return { tone: "bad", title: t("Too far back", "Trop reculé"), text: t("Your knee is behind the axis: the roller slides and pulls on the joint. Bring the backrest forward.", "Ton genou est derrière l'axe : le boudin glisse et tire sur l'articulation. Avance le dossier.") };
      if (notch > 3) return { tone: "bad", title: t("Too far forward", "Trop avancé"), text: t("Your knee goes past the axis and your thighs lack support. Move the backrest back.", "Ton genou dépasse l'axe et tes cuisses manquent d'appui. Recule le dossier.") };
      return { tone: "good", title: t("Good setting", "Bon réglage"), text: t("The knee faces the axis of the machine: both turn together. The number may differ on yours.", "Le genou est en face de l'axe de la machine : les deux tournent ensemble. Le numéro peut changer sur la tienne.") };
    },
  };
}

export function legCurl(t: Translate): Exercise {
  return {
    id: "leg-curl",
    path: "roller",
    steps: [
      [t("Start", "Départ"), t("Legs almost straight, roller just above the heels, thighs held by the pad.", "Jambes presque tendues, boudin juste au-dessus des talons, cuisses bloquées par l'appui.")],
      [t("Curl", "Plie"), t("Pull your heels under the seat. Breathe out, over 1 to 2 seconds.", "Tire les talons sous le siège. Souffle, en 1 à 2 secondes.")],
      [t("Bottom", "En bas"), t("Knees bent past 90°, hips still on the seat. Squeeze for half a second.", "Genoux pliés au-delà de 90°, fesses toujours sur le siège. Contracte une demi-seconde.")],
      [t("Return", "Retour"), t("Let your legs rise over 3 seconds, breathing in, without locking your knees.", "Laisse remonter les jambes en 3 secondes en inspirant, sans verrouiller les genoux.")],
    ],
    avoid: [
      t("Hips lifting off the seat", "Les fesses qui décollent du siège"),
      t("Letting the weights pull the legs up fast", "Laisser les poids relever les jambes d'un coup"),
      t("Pulling hard on the handles", "Tirer fort sur les poignées"),
    ],
    muscles: [
      { name: t("Hamstrings", "Ischio-jambiers"), level: plain(3) },
      { name: t("Calves", "Mollets"), level: plain(1) },
    ],
    muscleNote: () => t("Seated, the hamstrings are stretched at the hip: they work from a long position.", "Assis, les ischio-jambiers sont étirés à la hanche : ils travaillent en position longue."),
    settings: [
      { kind: "back", name: t("Backrest", "Dossier"), marks: kneeMarks(t) },
      {
        kind: "roller",
        name: t("Rollers", "Boudins"),
        title: t("Above the heels, on the thighs", "Au-dessus des talons, sur les cuisses"),
        text: t("The lower roller sits behind the ankles, not under the calves. The upper one holds the thighs just above the knees.", "Le boudin du bas se place derrière les chevilles, pas sous les mollets. Celui du haut bloque les cuisses au-dessus des genoux."),
        marks: [pointer("roller", t("Behind the ankles", "Derrière les chevilles"), 20, 66)],
      },
      load(t),
    ],
    ...backrest(t),
    otherView: t("Front", "Face"),
    views: {
      move: { target: [0, 0.75, 0.22], around: 62, above: 11, width: 1.75, height: 1.6 },
      side: { target: [0, 0.74, 0.28], around: 90, above: 4, width: 1.85, height: 1.6 },
      other: { target: [-0.1, 0.78, 0.2], around: 22, above: 14, width: 1.55, height: 1.6 },
      back: { target: [0.05, 0.7, 0.2], around: 82, above: 7, width: 1.5, height: 1.2 },
      roller: { target: [0, 0.66, 0.5], around: 74, above: 10, width: 1.35, height: 1.0 },
      load: LOAD_AT_RIGHT,
      muscles: { target: [0, 0.6, 0.3], around: 104, above: -2, width: 1.35, height: 1.05 },
    },
  };
}

export function legExtension(t: Translate): Exercise {
  return {
    id: "leg-extension",
    path: "roller",
    steps: [
      [t("Start", "Départ"), t("Back against the backrest, knees at 90°, roller on the ankles, hands on the handles.", "Dos plaqué au dossier, genoux à 90°, boudin sur les chevilles, mains sur les poignées.")],
      [t("Raise", "Monte"), t("Straighten your legs without swinging. Breathe out, over 1 to 2 seconds.", "Tends les jambes sans élan. Souffle, en 1 à 2 secondes.")],
      [t("Top", "En haut"), t("Legs almost straight, thighs squeezed for half a second. Do not lock hard.", "Jambes presque tendues, cuisses contractées une demi-seconde. Ne verrouille pas sec.")],
      [t("Return", "Retour"), t("Lower over 3 seconds, breathing in. The weights must not slam.", "Descends en 3 secondes en inspirant. Les poids ne doivent pas claquer.")],
    ],
    avoid: [
      t("Throwing the weight with a kick", "Lancer la charge d'un coup de pied"),
      t("Hips lifting off the seat", "Les fesses qui décollent du siège"),
      t("Going on if the front of the knee hurts", "Continuer si l'avant du genou fait mal"),
    ],
    muscles: [{ name: t("Quadriceps", "Quadriceps"), level: plain(3) }],
    muscleNote: () => t("Only the quadriceps work here: neither the glutes nor the hamstrings help.", "Seuls les quadriceps travaillent ici : ni les fessiers ni les ischio-jambiers n'aident."),
    settings: [
      { kind: "back", name: t("Backrest", "Dossier"), marks: kneeMarks(t) },
      {
        kind: "roller",
        name: t("Roller", "Boudin"),
        title: t("On the ankles", "Sur les chevilles"),
        text: t("The roller sits just above the foot. On the toes or halfway up the shin, it slides and presses badly.", "Le boudin se place juste au-dessus du pied. Sur les orteils ou au milieu du tibia, il glisse et appuie mal."),
        marks: [pointer("roller", t("Above the foot", "Au-dessus du pied"), -20, -70)],
      },
      load(t),
    ],
    ...backrest(t),
    otherView: t("Front", "Face"),
    views: {
      move: { target: [0, 0.75, 0.22], around: 60, above: 11, width: 1.75, height: 1.6 },
      side: { target: [0, 0.74, 0.28], around: 90, above: 4, width: 1.85, height: 1.6 },
      other: { target: [-0.1, 0.78, 0.2], around: 22, above: 14, width: 1.55, height: 1.6 },
      back: { target: [0.05, 0.7, 0.2], around: 82, above: 7, width: 1.5, height: 1.2 },
      roller: { target: [0, 0.5, 0.42], around: 64, above: 10, width: 1.25, height: 0.95 },
      load: LOAD_AT_RIGHT,
      muscles: { target: [0, 0.72, 0.3], around: 52, above: 24, width: 1.35, height: 1.15 },
    },
  };
}

export function hackSquat(t: Translate): Exercise {
  const verdicts: Record<number, Verdict> = {
    1: { tone: "bad", title: t("Feet too low", "Pieds trop bas"), text: t("The knees go far forward and the heels want to lift. Move your feet up.", "Les genoux partent loin devant et les talons veulent se lever. Monte les pieds.") },
    2: { tone: "good", title: t("Good setting", "Bon réglage"), text: t("Feet in the middle of the plate, hip-width apart: heels stay down all the way.", "Pieds au milieu du plateau, à la largeur des hanches : les talons restent collés jusqu'en bas.") },
    3: { tone: "plain", title: t("Feet high", "Pieds hauts"), text: t("The glutes and hamstrings take more. Easier on the knees, but the quadriceps work less.", "Les fessiers et les ischio-jambiers prennent plus. Plus doux pour les genoux, moins pour les quadriceps.") },
  };
  const effort: Record<number, [1 | 2 | 3, 1 | 2 | 3]> = { 1: [3, 1], 2: [3, 2], 3: [2, 3] };
  return {
    id: "hack-squat",
    downFirst: true,
    path: "hips",
    steps: [
      [t("Start", "Départ"), t("Back and shoulders against the pads, legs almost straight, safety stops released.", "Dos et épaules plaqués aux appuis, jambes presque tendues, sécurités ouvertes.")],
      [t("Lower", "Descends"), t("Bend your knees over 3 seconds, breathing in. They follow the direction of your toes.", "Plie les genoux en 3 secondes en inspirant. Ils suivent la direction des pointes de pied.")],
      [t("Bottom", "En bas"), t("Thighs level with the plate or a little lower, lower back still flat on the pad.", "Cuisses parallèles au plateau ou un peu plus bas, bas du dos toujours collé au dossier.")],
      [t("Push", "Pousse"), t("Push the plate with your whole foot, breathing out. Stop before your knees lock.", "Pousse le plateau avec tout le pied en soufflant. Arrête-toi avant de verrouiller les genoux.")],
    ],
    avoid: [
      t("The lower back curling at the bottom", "Le bas du dos qui s'enroule en bas"),
      t("Heels lifting off the plate", "Les talons qui se soulèvent du plateau"),
      t("Knees falling inward", "Les genoux qui rentrent vers l'intérieur"),
    ],
    muscles: [
      { name: t("Quadriceps", "Quadriceps"), level: (feet) => effort[feet]![0] },
      { name: t("Glutes", "Fessiers"), level: (feet) => effort[feet]![1] },
      { name: t("Hamstrings", "Ischio-jambiers"), level: plain(1) },
      { name: t("Calves", "Mollets"), level: plain(1) },
    ],
    muscleNote: () => t("Change the place of your feet in Settings to see the effort move.", "Change la place des pieds dans Réglages pour voir l'effort se déplacer."),
    settings: [
      { kind: "feet", name: t("Feet", "Pieds"), marks: [pointer({ at: "ankL", by: [0, -0.06, 0.08] }, t("Your feet", "Tes pieds"), 30, -80), { draw: "line", from: "hipL", to: "ankL", dashed: true }] },
      {
        kind: "chest",
        name: t("Shoulders", "Épaules"),
        title: t("Under the pads, neck free", "Sous les appuis, cou dégagé"),
        text: t("The pads rest on the shoulders, not on the neck. Hold the handles, elbows down, without pulling.", "Les appuis se posent sur les épaules, pas sur le cou. Tiens les poignées, coudes bas, sans tirer."),
        marks: [pointer({ at: "shL", by: [-0.05, 0.08, 0] }, t("Shoulder pad", "Appui d'épaule"), 60, -56)],
      },
      {
        kind: "load",
        name: t("Load", "Charge"),
        title: t("The same on both sides", "Autant des deux côtés"),
        text: t("Slide the same plates on each side, big ones first. Try the movement empty before you load.", "Enfile les mêmes disques de chaque côté, les gros d'abord. Essaie le geste à vide avant de charger."),
        marks: [pointer([0.5, 1.2, -0.5], t("Plates", "Disques"), 0, -72)],
      },
    ],
    options: [1, 2, 3].map((value) => ({ value, label: [t("Low", "Bas"), t("Middle", "Milieu"), t("High", "Haut")][value - 1]!, good: value === 2, at: [-0.1, 0, 0.1][value - 1]! })),
    optionsLabel: t("Place of the feet", "Place des pieds"),
    initial: 2,
    verdict: (option) => verdicts[option]!,
    otherView: t("Front", "Face"),
    views: {
      move: { target: [0, 0.88, 0], around: 48, above: 11, width: 1.8, height: 1.85 },
      side: { target: [0, 0.86, -0.18], around: 90, above: 4, width: 2.35, height: 1.8 },
      other: { target: [0, 0.9, 0], around: 6, above: 12, width: 1.6, height: 1.85 },
      feet: { target: [0, 0.6, 0.3], around: 62, above: 13, width: 1.5, height: 1.3 },
      chest: { target: [0, 1.35, -0.3], around: 32, above: 14, width: 1.2, height: 0.95 },
      load: { target: [0.15, 1.1, -0.35], around: 64, above: 10, width: 1.35, height: 1.15 },
      muscles: { target: [0, 0.72, 0.1], around: 58, above: 10, width: 1.55, height: 1.4 },
    },
  };
}
