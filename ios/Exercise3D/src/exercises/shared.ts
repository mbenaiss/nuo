import type { Exercise, Mark, Setting, Spot, Translate, View } from "../exercises";

/** Notches numbered from 1, spread over the computed settings. */
export function notches(count: number, first: number, last: number, good: number[]): Exercise["options"] {
  return Array.from({ length: count }, (_, i) => ({ value: i + 1, label: String(i + 1), good: good.includes(i + 1), at: first + ((last - first) * i) / (count - 1) }));
}

/** The height of the handles, drawn across the body from one hand to the other. */
export const handleLine: Mark[] = [{ draw: "line", from: "handL", to: "-handL" }, { draw: "dot", at: "handL" }];

export const pointer = (at: Spot, text: string, dx: number, dy: number): Mark => ({ draw: "pointer", at, text, dx, dy });

export function load(t: Translate, at: Spot = "pin"): Setting {
  return {
    kind: "load",
    name: t("Load", "Charge"),
    title: t("The orange pin", "La goupille orange"),
    text: t("Push it all the way in under the plate you want. Turn it a little to check that it holds.", "Enfonce-la à fond sous la plaque voulue. Tourne-la un peu pour vérifier qu'elle est bien prise."),
    marks: [pointer(at, t("Pin", "Goupille"), 0, -58)],
  };
}

/** The weights stand at the person's right, their pin in front. */
export const LOAD_AT_RIGHT: View = { target: [-0.78, 0.55, 0.1], around: 24, above: 10, width: 1.15, height: 1.2 };


export const plain = (level: 1 | 2 | 3) => () => level;
