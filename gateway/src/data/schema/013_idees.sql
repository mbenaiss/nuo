-- The Reels and posts the user sends to Nuo (src/ideas): one row each, read by the gateway and sorted by subject.
-- Nuo adds a subject when none fits; `genre` says which sheet the apps draw for it.

CREATE TABLE idees_sujets (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(8)))),
  nom TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK (length(trim(nom)) BETWEEN 1 AND 40),
  emoji TEXT NOT NULL,
  genre TEXT NOT NULL CHECK (genre IN ('recipe', 'travel', 'workout', 'clothes', 'tech', 'habit', 'other')),
  position INTEGER NOT NULL DEFAULT 100
);

CREATE TABLE idees (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  titre TEXT NOT NULL CHECK (length(trim(titre)) > 0),
  photos TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(photos) AND json_type(photos) = 'array'),
  sujet TEXT,
  resume TEXT,
  statut TEXT NOT NULL DEFAULT 'À lire',
  auteur TEXT,
  mot TEXT,
  lien TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  source TEXT NOT NULL DEFAULT 'Partage',
  enregistre_le TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  fait_le TEXT CHECK (fait_le IS NULL OR date(fait_le) IS fait_le),
  legende TEXT,
  voix TEXT,
  mots_cles TEXT,
  details TEXT CHECK (details IS NULL OR json_valid(details)),
  question TEXT CHECK (question IS NULL OR json_valid(question)),
  essais INTEGER NOT NULL DEFAULT 0,
  erreur TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  archived_at TEXT
);
CREATE INDEX idees_statut ON idees(archived_at, statut, source);
CREATE INDEX idees_sujet ON idees(archived_at, sujet, enregistre_le);

CREATE VIEW v_idees AS SELECT i.* FROM idees i;

INSERT INTO idees_sujets (id, nom, emoji, genre, position) VALUES
  ('recettes', 'Recettes', '🍝', 'recipe', 1),
  ('voyages', 'Voyages', '✈️', 'travel', 2),
  ('sport', 'Sport', '🏋️', 'workout', 3),
  ('vetements', 'Vêtements', '👕', 'clothes', 4),
  ('tech', 'Tech', '💻', 'tech', 5),
  ('habitudes', 'Habitudes', '🌱', 'habit', 6);

INSERT INTO _collections (id, label, emoji, table_name, view_name, title_column, default_sort, position) VALUES
  ('idees', 'Idées', '💡', 'idees', 'v_idees', 'titre', 'enregistre_le:desc', 65);

-- The options of `sujet` follow idees_sujets (src/ideas/store.ts).
INSERT INTO _columns (collection_id, name, label, type, options, ref_collection, computed, hidden, position) VALUES
  ('idees', 'titre', 'Idée', 'text', NULL, NULL, 0, 0, 1),
  ('idees', 'photos', 'Photos', 'file', NULL, NULL, 0, 0, 2),
  ('idees', 'sujet', 'Sujet', 'select', '[{"name":"Recettes"},{"name":"Voyages"},{"name":"Sport"},{"name":"Vêtements"},{"name":"Tech"},{"name":"Habitudes"}]', NULL, 0, 0, 3),
  ('idees', 'resume', 'En bref', 'longtext', NULL, NULL, 0, 0, 4),
  ('idees', 'statut', 'Statut', 'select', '[{"name":"À lire","color":"gray"},{"name":"À préciser","color":"orange"},{"name":"Rangée","color":"green"},{"name":"Illisible","color":"red"}]', NULL, 1, 0, 5),
  ('idees', 'mot', 'Mon mot', 'text', NULL, NULL, 0, 0, 6),
  ('idees', 'auteur', 'Compte', 'text', NULL, NULL, 0, 0, 7),
  ('idees', 'lien', 'Lien', 'url', NULL, NULL, 1, 0, 8),
  ('idees', 'enregistre_le', 'Enregistrée le', 'datetime', NULL, NULL, 1, 0, 9),
  ('idees', 'fait_le', 'Faite le', 'date', NULL, NULL, 0, 0, 10),
  ('idees', 'legende', 'Légende', 'longtext', NULL, NULL, 1, 0, 11),
  ('idees', 'voix', 'Ce qui est dit', 'longtext', NULL, NULL, 1, 0, 12),
  ('idees', 'mots_cles', 'Mots-clés', 'text', NULL, NULL, 0, 1, 13),
  ('idees', 'source', 'Source', 'text', NULL, NULL, 1, 1, 14),
  ('idees', 'erreur', 'Erreur', 'text', NULL, NULL, 1, 1, 15);
