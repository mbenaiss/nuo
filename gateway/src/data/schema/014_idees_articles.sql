-- What the shops have for the clothes of a post (src/ideas/finder.ts): one row per idea, `pieces` in the order of the
-- garments in idees.details, `[{searched, failed?, articles}]`. Kept apart from the idea: written again after each outfit, it would fill its history.

CREATE TABLE idees_articles (
  idee TEXT PRIMARY KEY REFERENCES idees(id) ON DELETE CASCADE,
  etat TEXT NOT NULL DEFAULT 'cherche' CHECK (etat IN ('cherche', 'fini')),
  pieces TEXT NOT NULL CHECK (json_valid(pieces)),
  essais INTEGER NOT NULL DEFAULT 0,
  demande_le TEXT NOT NULL
);
