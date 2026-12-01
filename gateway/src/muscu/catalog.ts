import { readFileSync } from "node:fs";
import { join } from "node:path";

/** The chrono's exercise catalog (`webapp/chrono/exercises.js` of the fitness repo): one source for both screens. */
export interface ExerciseCatalog {
  /** Picture of a free-text exercise name, relative to the chrono's `img/` folder (`mx/leg-press.jpg`), or null. */
  photo(name: string): string | null;
  /** Catalog entries whose name contains the query (accents and case ignored) or whose pattern matches it. */
  search(q: string, limit?: number): { name: string; photo: string | null }[];
}

type Entry = { k: string; n: string; re: RegExp };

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
  };
}
