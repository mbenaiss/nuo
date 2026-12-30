import { describe, expect, test } from "bun:test";
import { exercise, type ExerciseId, labels, type SettingKind, type ViewName } from "../src/exercises";

const IDS: ExerciseId[] = ["leg-press", "incline-dumbbell-press"];

/** Every text of a value, with where it is; numbers and booleans too, so both languages can be compared. */
function leaves(value: unknown, path = ""): [string, unknown][] {
  if (typeof value === "function") return [];
  if (value === null || typeof value !== "object") return [[path, value]];
  return Object.entries(value).flatMap(([key, child]) => leaves(child, `${path}/${key}`));
}

for (const id of IDS) {
  describe(id, () => {
    const [en, fr] = [exercise(id, "en"), exercise(id, "fr")];

    test("says the same things in English and in French", () => {
      expect(leaves(fr).map(([path]) => path)).toEqual(leaves(en).map(([path]) => path));
      for (const [path, text] of [...leaves(en), ...leaves(fr)]) if (typeof text === "string") expect(text.trim(), path).not.toBe("");
      expect(fr.steps.map(([title]) => title)).toEqual(["Départ", "Pousse", "En haut", "Retour"]);
      expect(en.steps.map(([title]) => title)).toEqual(["Start", "Push", "Top", "Return"]);
    });

    test("gives a verdict and the muscles for every option, and starts on a good one", () => {
      for (const { value, good } of fr.options) {
        const verdict = fr.verdict(value);
        expect(verdict.text).not.toBe("");
        expect(verdict.tone === "good").toBe(good);
        expect(fr.muscleNote(value)).not.toBe("");
        for (const muscle of fr.muscles) expect([1, 2, 3]).toContain(muscle.level(value));
      }
      expect(fr.verdict(fr.initial).tone).toBe("good");
    });

    test("has a camera for each tab and each setting", () => {
      const names: ViewName[] = ["move", "side", "other", "muscles", ...fr.settings.map((s): SettingKind => s.kind)];
      for (const name of names) expect(fr.views[name], name).toBeDefined();
    });
  });
}

test("the seat's verdict gives the knee angle of the modelled person", () => {
  expect(exercise("leg-press", "fr").verdict(4)).toEqual({
    tone: "good",
    title: "Bon réglage",
    text: "Genou à 89° au départ, dos à plat. Cherche cet angle : le numéro peut changer sur ta machine.",
  });
  expect(exercise("leg-press", "fr").verdict(1).title).toBe("Trop près");
  expect(exercise("leg-press", "fr").verdict(8).title).toBe("Trop loin");
});

test("the screen's own labels exist in both languages", () => {
  expect(Object.keys(labels("fr"))).toEqual(Object.keys(labels("en")));
  expect(labels("fr").settings).toBe("Réglages");
});
