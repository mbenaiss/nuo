import type { Exercise, ExerciseId, Mark, Setting, Translate, Verdict, View, ViewName } from "../exercises";
import { plain, pointer } from "./shared";

const HIGH = [1.35, 1.65, 1.95];
const LOW = [0.16, 0.44, 0.72];

/** The pulley at three heights, named after the part of the body in front of it. */
function pulley(t: Translate, heights: number[], labels: string[], good: number): Pick<Exercise, "options" | "optionsLabel" | "initial"> {
  return {
    options: heights.map((at, i) => ({ value: i + 1, label: labels[i]!, good: i + 1 === good, at })),
    optionsLabel: t("Pulley height", "Hauteur de la poulie"),
    initial: good,
  };
}

const pulleySetting = (t: Translate, dy: number): Setting => ({
  kind: "pulley",
  name: t("Pulley", "Poulie"),
  marks: [{ draw: "line", from: "pulley", to: "ring" }, pointer("pin", t("Pulley pin", "Goupille de la poulie"), 0, dy)],
});

const load = (t: Translate, z: number): Setting => ({
  kind: "load",
  name: t("Load", "Charge"),
  title: t("The orange pin", "La goupille orange"),
  text: t("Push it all the way in under the plate you want. Start light: the elbows must not move.", "Enfonce-la à fond sous la plaque voulue. Commence léger : les coudes ne doivent pas bouger."),
  marks: [pointer([-0.25, 0.407, z + 0.26], t("Pin", "Goupille"), 0, -58)],
});

const fixedElbow = (t: Translate): Mark[] => [pointer("elL", t("Elbow fixed", "Coude fixe"), 62, 30)];

/** Someone standing in front of a column, seen from their left. */
function views(z: number, high: boolean): Partial<Record<ViewName, View>> {
  return {
    move: { target: [0, 0.98, 0.2], around: 68, above: 8, width: 1.6, height: 2.05 },
    side: { target: [0, 0.98, 0.28], around: 90, above: 4, width: 1.75, height: 2.05 },
    other: { target: [0, 1.02, 0.1], around: 128, above: 12, width: 1.45, height: 2.0 },
    pulley: high ? { target: [0, 1.4, 0.28], around: 74, above: 6, width: 1.3, height: 1.25 } : { target: [0, 0.62, 0.32], around: 72, above: 10, width: 1.4, height: 1.35 },
    grip: high ? { target: [0, 1.3, 0.22], around: 60, above: 12, width: 1.0, height: 0.9 } : { target: [0, 0.98, 0.15], around: 58, above: 12, width: 1.0, height: 0.9 },
    feet: { target: [0, 0.45, 0.1], around: 60, above: 14, width: 1.3, height: 1.1 },
    load: { target: [-0.05, 0.6, z + 0.2], around: -58, above: 10, width: 1.15, height: 1.2 },
    muscles: high ? { target: [0, 1.2, 0.08], around: 104, above: 8, width: 1.15, height: 1.15 } : { target: [0, 1.2, 0.1], around: 60, above: 8, width: 1.15, height: 1.15 },
  };
}

function pushdown(t: Translate, id: ExerciseId, own: Pick<Exercise, "steps" | "avoid" | "muscleNote"> & { grip: Setting }): Exercise {
  return {
    id,
    path: "handL",
    cues: fixedElbow(t),
    steps: own.steps,
    avoid: own.avoid,
    muscles: [
      { name: t("Triceps", "Triceps"), level: plain(3) },
      { name: t("Forearms", "Avant-bras"), level: plain(1) },
    ],
    muscleNote: own.muscleNote,
    settings: [pulleySetting(t, 66), own.grip, load(t, 0.62)],
    ...pulley(t, HIGH, [t("Chest", "Poitrine"), t("Chin", "Menton"), t("Above head", "Au-dessus")], 3),
    verdict: (option): Verdict =>
      option === 3
        ? { tone: "good", title: t("Good setting", "Bon réglage"), text: t("Pulley above your head: the cable pulls upwards and the triceps push all the way down.", "Poulie au-dessus de la tête : le câble tire vers le haut et les triceps poussent jusqu'en bas.") }
        : { tone: "bad", title: t("Pulley too low", "Poulie trop basse"), text: t("The cable pulls forward, not up: the start of the movement weighs almost nothing. Raise it.", "Le câble tire vers l'avant, pas vers le haut : le début du geste ne pèse presque rien. Monte la poulie.") },
    otherView: t("Behind", "Derrière"),
    views: views(0.62, true),
  };
}

export function tricepsRope(t: Translate): Exercise {
  return pushdown(t, "triceps-rope", {
    steps: [
      [t("Start", "Départ"), t("Elbows close to your ribs, forearms up, body leaning slightly. The elbows will not move.", "Coudes près des côtes, avant-bras relevés, buste à peine penché. Les coudes ne bougeront plus.")],
      [t("Push", "Pousse"), t("Straighten your arms downwards. Breathe out, over 1 to 2 seconds.", "Tends les bras vers le bas. Souffle, en 1 à 2 secondes.")],
      [t("Bottom", "En bas"), t("Spread the ends of the rope past your thighs and squeeze for half a second.", "Écarte les bouts de la corde de chaque côté des cuisses et contracte une demi-seconde.")],
      [t("Return", "Retour"), t("Let the rope rise over 3 seconds, breathing in, without lifting your elbows.", "Laisse remonter la corde en 3 secondes en inspirant, sans lever les coudes.")],
    ],
    avoid: [
      t("Elbows moving forward and back", "Les coudes qui avancent et reculent"),
      t("Leaning on the rope with the whole body", "S'appuyer sur la corde avec tout le corps"),
      t("Stopping before the arms are straight", "S'arrêter avant d'avoir les bras tendus"),
    ],
    muscleNote: () => t("The three heads of the triceps straighten the elbow. The body only holds still.", "Les trois faisceaux du triceps tendent le coude. Le reste du corps ne fait que tenir."),
    grip: {
      kind: "grip",
      name: t("Hands", "Mains"),
      title: t("Palms facing each other", "Paumes face à face"),
      text: t("Hold the rope just above the ends, thumbs up. The ends stop your hands from sliding.", "Tiens la corde juste au-dessus des embouts, pouces vers le haut. Les embouts empêchent les mains de glisser."),
      marks: [pointer("handL", t("Above the end", "Au-dessus de l'embout"), 40, 56)],
    },
  });
}

export function tricepsBar(t: Translate): Exercise {
  return pushdown(t, "triceps-bar", {
    steps: [
      [t("Start", "Départ"), t("Hands shoulder-width on the bar, elbows close to your ribs, forearms up.", "Mains à la largeur des épaules sur la barre, coudes près des côtes, avant-bras relevés.")],
      [t("Push", "Pousse"), t("Bring the bar down to your thighs. Breathe out, over 1 to 2 seconds.", "Descends la barre jusqu'aux cuisses. Souffle, en 1 à 2 secondes.")],
      [t("Bottom", "En bas"), t("Arms straight, wrists straight, triceps squeezed for half a second.", "Bras tendus, poignets droits, triceps contractés une demi-seconde.")],
      [t("Return", "Retour"), t("Let the bar rise over 3 seconds, breathing in, until your forearms point up again.", "Laisse remonter la barre en 3 secondes en inspirant, jusqu'à ce que les avant-bras se relèvent.")],
    ],
    avoid: [
      t("Elbows moving away from the body", "Les coudes qui s'écartent du corps"),
      t("Wrists breaking under the load", "Les poignets qui cassent sous la charge"),
      t("Pushing with the shoulders", "Pousser avec les épaules"),
    ],
    muscleNote: () => t("With a bar, you can usually push a little heavier than with the rope.", "À la barre, on pousse en général un peu plus lourd qu'à la corde."),
    grip: {
      kind: "grip",
      name: t("Hands", "Mains"),
      title: t("Palms down, wrists straight", "Paumes vers le bas, poignets droits"),
      text: t("Both hands at the same distance from the middle. The wrist stays in line with the forearm all along.", "Les deux mains à la même distance du milieu. Le poignet reste dans l'axe de l'avant-bras tout du long."),
      marks: [pointer("wrL", t("Wrist straight", "Poignet droit"), 40, 56)],
    },
  });
}

function curl(t: Translate, id: ExerciseId, own: Pick<Exercise, "steps" | "avoid" | "muscles" | "muscleNote"> & { grip: Setting }): Exercise {
  return {
    id,
    path: "handL",
    cues: fixedElbow(t),
    steps: own.steps,
    avoid: own.avoid,
    muscles: own.muscles,
    muscleNote: own.muscleNote,
    settings: [pulleySetting(t, -66), own.grip, load(t, 0.74)],
    ...pulley(t, LOW, [t("Floor", "Au sol"), t("Knees", "Genoux"), t("Thighs", "Cuisses")], 1),
    verdict: (option): Verdict =>
      option === 1
        ? { tone: "good", title: t("Good setting", "Bon réglage"), text: t("Pulley at the bottom: the cable pulls down and the arms work from start to finish.", "Poulie tout en bas : le câble tire vers le bas et les bras travaillent du début à la fin.") }
        : { tone: "bad", title: t("Pulley too high", "Poulie trop haute"), text: t("The cable pulls you forward and the load drops at the top. Lower the pulley.", "Le câble te tire vers l'avant et la charge s'allège en haut. Descends la poulie.") },
    otherView: t("Behind", "Derrière"),
    views: views(0.74, false),
  };
}

export function hammerCurl(t: Translate): Exercise {
  return curl(t, "hammer-curl", {
    steps: [
      [t("Start", "Départ"), t("One step from the pulley, arms almost straight, palms facing each other.", "À un pas de la poulie, bras presque tendus, paumes face à face.")],
      [t("Curl", "Plie"), t("Raise your hands towards your shoulders, elbows fixed. Breathe out, 1 to 2 seconds.", "Monte les mains vers les épaules, coudes fixes. Souffle, en 1 à 2 secondes.")],
      [t("Top", "En haut"), t("Hands in front of your shoulders, thumbs up. Squeeze for half a second.", "Mains devant les épaules, pouces vers le haut. Contracte une demi-seconde.")],
      [t("Return", "Retour"), t("Lower over 3 seconds, breathing in, until your arms are almost straight.", "Descends en 3 secondes en inspirant, jusqu'à avoir les bras presque tendus.")],
    ],
    avoid: [
      t("Swinging the body to lift", "Se balancer pour monter la charge"),
      t("Elbows moving forward", "Les coudes qui partent vers l'avant"),
      t("Turning the palms up", "Tourner les paumes vers le haut"),
    ],
    muscles: [
      { name: t("Biceps and brachialis", "Biceps et brachial"), level: plain(3) },
      { name: t("Forearms", "Avant-bras"), level: plain(3) },
    ],
    muscleNote: () => t("With thumbs up, the brachialis and the top of the forearm work more than in a palms-up curl.", "Pouces vers le haut, le brachial et le dessus de l'avant-bras travaillent plus que paumes vers le haut."),
    grip: {
      kind: "grip",
      name: t("Hands", "Mains"),
      title: t("Like holding a hammer", "Comme pour tenir un marteau"),
      text: t("Hold the rope against the ends, thumbs towards them. Palms face each other from start to finish.", "Tiens la corde contre les embouts, pouces de leur côté. Les paumes se font face du début à la fin."),
      marks: [pointer("handL", t("Thumb up", "Pouce vers le haut"), 30, -60)],
    },
  });
}

export function curlBar(t: Translate): Exercise {
  return curl(t, "curl-bar", {
    steps: [
      [t("Start", "Départ"), t("One step from the pulley, hands on the slanted parts of the bar, arms almost straight.", "À un pas de la poulie, mains sur les parties inclinées de la barre, bras presque tendus.")],
      [t("Curl", "Plie"), t("Raise the bar towards your shoulders, elbows fixed. Breathe out, 1 to 2 seconds.", "Monte la barre vers les épaules, coudes fixes. Souffle, en 1 à 2 secondes.")],
      [t("Top", "En haut"), t("Forearms up, elbows still by your ribs. Squeeze for half a second.", "Avant-bras relevés, coudes toujours près des côtes. Contracte une demi-seconde.")],
      [t("Return", "Retour"), t("Lower over 3 seconds, breathing in. Do not let the cable pull you.", "Descends en 3 secondes en inspirant. Ne te laisse pas tirer par le câble.")],
    ],
    avoid: [
      t("Leaning back to finish the rep", "Se pencher en arrière pour finir"),
      t("Elbows moving forward", "Les coudes qui partent vers l'avant"),
      t("Bending the wrists towards you", "Casser les poignets vers toi"),
    ],
    muscles: [
      { name: t("Biceps", "Biceps"), level: plain(3) },
      { name: t("Forearms", "Avant-bras"), level: plain(1) },
    ],
    muscleNote: () => t("The bent bar turns the palms slightly inwards: gentler on the wrists than a straight bar.", "La barre coudée tourne un peu les paumes vers l'intérieur : plus doux pour les poignets qu'une barre droite."),
    grip: {
      kind: "grip",
      name: t("Hands", "Mains"),
      title: t("On the slanted parts", "Sur les parties inclinées"),
      text: t("Palms up, thumbs slightly higher than the little fingers. Both hands at the same distance from the middle.", "Paumes vers le haut, pouces un peu plus hauts que les petits doigts. Les deux mains à la même distance du milieu."),
      marks: [pointer("handL", t("Slanted part", "Partie inclinée"), 40, 56)],
    },
  });
}
