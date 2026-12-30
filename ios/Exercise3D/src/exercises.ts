import { curlBar, hammerCurl, tricepsBar, tricepsRope } from "./exercises/arms";
import { cablePulldown, cableRow, latPulldown, seatedRow } from "./exercises/back";
import { cableFly, inclineMachinePress, pecFly } from "./exercises/chest";
import { inclineDumbbellPress } from "./exercises/incline-dumbbell-press";
import { legPress } from "./exercises/leg-press";
import { hackSquat, legCurl, legExtension } from "./exercises/legs";
import { dumbbellShoulderPress, shoulderPress } from "./exercises/shoulders";
import type { Vec3 } from "./pack";

export type Language = "en" | "fr";
export const EXERCISE_IDS = [
  "leg-press",
  "incline-dumbbell-press",
  "pec-fly",
  "cable-fly",
  "incline-machine-press",
  "shoulder-press",
  "shoulder-press-dumbbell",
  "lat-pulldown",
  "cable-pulldown",
  "seated-row",
  "cable-row",
  "hack-squat",
  "leg-curl",
  "leg-extension",
  "triceps-rope",
  "triceps-bar",
  "hammer-curl",
  "curl-bar",
] as const;
export type ExerciseId = (typeof EXERCISE_IDS)[number];
export type SettingKind = "seat" | "angle" | "feet" | "load" | "pin" | "back" | "roller" | "pulley" | "grip" | "chest";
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

/** A point of the view: one the model names, moved a little or not, or a place in metres. A leading "-" is its mirror. */
export type Spot = string | { at: string; by: Vec3 } | Vec3;

/** What is drawn over the view, for the exercises that all move the same way (rigs.ts). */
export type Mark =
  | { draw: "pointer"; at: Spot; text: string; dx: number; dy: number }
  /** Takes the colour of the verdict. */
  | { draw: "line"; from: Spot; to: Spot; dashed?: boolean }
  | { draw: "dot"; at: Spot }
  /** The backrest's angle from the floor, seen from the side. */
  | { draw: "lean"; at: Spot };

export interface Setting {
  kind: SettingKind;
  name: string;
  /** A setting without choices is explained: where it is and what to do. */
  title?: string;
  text?: string;
  marks?: Mark[];
}

export interface Exercise {
  id: ExerciseId;
  /** The movement starts by going down, slowly. */
  downFirst?: boolean;
  /** The point whose path is drawn, and what is shown at the start of the movement. */
  path?: string;
  cues?: Mark[];
  /** Start, push, top, return. */
  steps: [title: string, text: string][];
  avoid: string[];
  /** In the order of the masks painted on the body; the level goes from 1 (light) to 3 (strong). */
  muscles: { name: string; level(option: number): 1 | 2 | 3 }[];
  muscleNote(option: number): string;
  settings: Setting[];
  /** Notches of the seat, or angles of the backrest: the first setting chooses among them. */
  options: { value: number; label: string; good: boolean; /** The computed setting it stands for. */ at?: number }[];
  optionsLabel: string;
  /** The recommended one, shown first. */
  initial: number;
  verdict(option: number): Verdict;
  otherView: string;
  views: Partial<Record<ViewName, View>>;
}

export type Translate = (en: string, fr: string) => string;
export type Text = (t: Translate) => Exercise;

const TEXTS: Record<ExerciseId, Text> = {
  "leg-press": legPress,
  "incline-dumbbell-press": inclineDumbbellPress,
  "pec-fly": pecFly,
  "cable-fly": cableFly,
  "incline-machine-press": inclineMachinePress,
  "shoulder-press": shoulderPress,
  "shoulder-press-dumbbell": dumbbellShoulderPress,
  "lat-pulldown": latPulldown,
  "cable-pulldown": cablePulldown,
  "seated-row": seatedRow,
  "cable-row": cableRow,
  "hack-squat": hackSquat,
  "leg-curl": legCurl,
  "leg-extension": legExtension,
  "triceps-rope": tricepsRope,
  "triceps-bar": tricepsBar,
  "hammer-curl": hammerCurl,
  "curl-bar": curlBar,
};

export function exercise(id: ExerciseId, language: Language): Exercise {
  return TEXTS[id]((en, fr) => (language === "fr" ? fr : en));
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
