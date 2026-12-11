import { readFileSync } from "node:fs";
import { join } from "node:path";

/** The chrono's exercise catalog (`webapp/chrono/exercises.js` of the fitness repo): one source for both screens. */
export interface ExerciseCatalog {
  /** Picture of a free-text exercise name, relative to the chrono's `img/` folder (`mx/leg-press.jpg`), or null. */
  photo(name: string): string | null;
  /** Catalog entries whose name contains the query (accents and case ignored) or whose pattern matches it. */
  search(q: string, limit?: number): { name: string; photo: string | null }[];
  /** What the exercise is done with, when the name or its catalog entry says it. */
  equipment(name: string): Equipment | null;
}

export type Equipment = "machine" | "dumbbells" | "barbell" | "kettlebell" | "cable" | "bodyweight";

type Entry = { k: string; n: string; re: RegExp; mx?: number };

/** Words of a name that settle the equipment, before what its catalog entry is: « Tirage vertical poulie haute » is the
 * lat pulldown machine's entry, done on the cable. */
const EQUIPMENT_CUES: [RegExp, Equipment][] = [
  [/halt[eè]res?|dumbbells?/i, "dumbbells"],
  [/kettlebell/i, "kettlebell"],
  [/\bbarre\b|barbell/i, "barbell"],
  [/poulie|c[aâ]ble|\bcable\b/i, "cable"],
  [/poids du corps|bodyweight/i, "bodyweight"],
];

/** The catalog marks only the Matrix machines (`mx`): its other machine and its moves done with the body alone. */
const MACHINES = new Set(["hack-squat"]);
const BODYWEIGHT = new Set([
  "pushup", "plank", "chin-up", "pullup", "hollow-rock", "burpee", "air-squat", "mountain-climber", "bicycle-crunch",
  "crunch", "situp", "lunge", "dip", "russian-twist", "superman", "jumping-jack", "glute-bridge", "leg-raise", "wall-sit",
  "high-knees",
]);

export const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** exercises.js is a classic browser script (globals, no DOM, no exports): evaluated as is, like its own tests do. */
export function loadCatalog(chronoDir: string): ExerciseCatalog {
  const src = readFileSync(join(chronoDir, "exercises.js"), "utf8");
  const { findEx, exThumb, EXDB } = new Function(`${src}\nreturn { findEx, exThumb, EXDB: typeof EXDB !== "undefined" ? EXDB : [] };`)() as {
    findEx: (name: string) => Entry | null;
    exThumb: (e: Entry | null) => string;
    EXDB: Entry[];
  };
  const rel = (thumb: string) => (thumb.startsWith("img/") ? thumb.slice(4) : null);
  const matches = (re: RegExp, s: string) => {
    re.lastIndex = 0;
    return re.test(s);
  };
  return {
    photo: (name) => rel(exThumb(findEx(name))),
    search: (q, limit = 20) => {
      const raw = q.trim();
      const needle = fold(raw);
      if (!needle) return [];
      return EXDB.filter((e) => fold(e.n).includes(needle) || (e.re instanceof RegExp && (matches(e.re, raw) || matches(e.re, needle))))
        .slice(0, limit)
        .map((e) => ({ name: e.n, photo: rel(exThumb(e)) }));
    },
    equipment: (name) => {
      const entry = findEx(name);
      for (const text of [name, entry?.n ?? ""]) {
        const cue = EQUIPMENT_CUES.find(([re]) => re.test(text));
        if (cue) return cue[1];
      }
      if (!entry) return null;
      if (entry.mx || MACHINES.has(entry.k)) return "machine";
      return BODYWEIGHT.has(entry.k) ? "bodyweight" : null;
    },
  };
}
