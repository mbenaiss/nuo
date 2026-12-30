-- What the user keeps from the cards of their bots (src/favorites): one row per card, with the line that draws it again.
-- `cle` is what makes two cards the same thing (the shop's page of an article, the name of a recipe).

CREATE TABLE favoris (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  titre TEXT NOT NULL CHECK (length(trim(titre)) > 0),
  genre TEXT NOT NULL DEFAULT 'Autre',
  precision TEXT,
  lien TEXT,
  photo TEXT,
  cle TEXT NOT NULL UNIQUE DEFAULT (lower(hex(randomblob(16)))),
  carte TEXT,
  conversation TEXT,
  ajoute_le TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  archived_at TEXT
);
CREATE INDEX favoris_ajoute ON favoris(archived_at, ajoute_le);

CREATE VIEW v_favoris AS SELECT f.* FROM favoris f;

INSERT INTO _collections (id, label, emoji, table_name, view_name, title_column, default_sort, position) VALUES
  ('favoris', 'Favoris', '❤️', 'favoris', 'v_favoris', 'titre', 'ajoute_le:desc', 66);

INSERT INTO _columns (collection_id, name, label, type, options, ref_collection, computed, hidden, position) VALUES
  ('favoris', 'titre', 'Favori', 'text', NULL, NULL, 0, 0, 1),
  ('favoris', 'genre', 'Genre', 'select', '[{"name":"Article","color":"blue"},{"name":"Tenue","color":"blue"},{"name":"Recette","color":"orange"},{"name":"Repas","color":"orange"},{"name":"Voyage","color":"green"},{"name":"Lieu","color":"green"},{"name":"Idée","color":"yellow"},{"name":"Séance","color":"red"},{"name":"Produit","color":"purple"},{"name":"Photo","color":"pink"},{"name":"Musique","color":"pink"},{"name":"Événement","color":"brown"},{"name":"Contact","color":"brown"},{"name":"Lien","color":"gray"},{"name":"Fichier","color":"gray"},{"name":"Autre","color":"gray"}]', NULL, 0, 0, 2),
  ('favoris', 'precision', 'Précision', 'text', NULL, NULL, 0, 0, 3),
  ('favoris', 'lien', 'Lien', 'url', NULL, NULL, 0, 0, 4),
  ('favoris', 'ajoute_le', 'Ajouté le', 'datetime', NULL, NULL, 1, 0, 5),
  ('favoris', 'photo', 'Photo', 'text', NULL, NULL, 1, 1, 6),
  ('favoris', 'cle', 'Clé', 'text', NULL, NULL, 1, 1, 7),
  ('favoris', 'carte', 'Carte', 'longtext', NULL, NULL, 1, 1, 8),
  ('favoris', 'conversation', 'Conversation', 'text', NULL, NULL, 1, 1, 9);
