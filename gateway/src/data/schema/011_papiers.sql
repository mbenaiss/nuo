-- Letters, bills and contracts a bot read (src/paperwork/papers.ts): one row per document, a reminder per deadline.

CREATE TABLE papiers (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  titre TEXT NOT NULL CHECK (length(trim(titre)) > 0),
  expediteur TEXT,
  categorie TEXT,
  reference TEXT,
  recu_le TEXT CHECK (recu_le IS NULL OR date(recu_le) IS recu_le),
  montant REAL,
  prochaine_echeance TEXT CHECK (prochaine_echeance IS NULL OR date(prochaine_echeance) IS prochaine_echeance),
  resume TEXT,
  original TEXT,
  echeances TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(echeances) AND json_type(echeances) = 'array'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  archived_at TEXT
);
CREATE INDEX papiers_echeance ON papiers(archived_at, prochaine_echeance);

CREATE VIEW v_papiers AS SELECT p.* FROM papiers p;

INSERT INTO _collections (id, label, emoji, table_name, view_name, title_column, default_sort, position) VALUES
  ('papiers', 'Papiers', '📄', 'papiers', 'v_papiers', 'titre', 'prochaine_echeance:asc', 61);

INSERT INTO _columns (collection_id, name, label, type, options, ref_collection, computed, hidden, position) VALUES
  ('papiers', 'titre', 'Document', 'text', NULL, NULL, 0, 0, 1),
  ('papiers', 'expediteur', 'Expéditeur', 'text', NULL, NULL, 0, 0, 2),
  ('papiers', 'categorie', 'Catégorie', 'select', '[{"name":"Facture","color":"blue"},{"name":"Contrat","color":"purple"},{"name":"Impôts","color":"red"},{"name":"Assurance","color":"green"},{"name":"Banque","color":"brown"},{"name":"Logement","color":"orange"},{"name":"Santé","color":"pink"},{"name":"Administration","color":"gray"},{"name":"Transport","color":"yellow"},{"name":"Autre","color":"gray"}]', NULL, 0, 0, 3),
  ('papiers', 'prochaine_echeance', 'Prochaine échéance', 'date', NULL, NULL, 0, 0, 4),
  ('papiers', 'montant', 'Montant', 'money', NULL, NULL, 0, 0, 5),
  ('papiers', 'reference', 'Référence', 'text', NULL, NULL, 0, 0, 6),
  ('papiers', 'recu_le', 'Reçu le', 'date', NULL, NULL, 0, 0, 7),
  ('papiers', 'resume', 'Résumé', 'longtext', NULL, NULL, 0, 0, 8),
  ('papiers', 'original', 'Original', 'text', NULL, NULL, 0, 0, 9),
  ('papiers', 'echeances', 'Échéances', 'longtext', NULL, NULL, 0, 1, 10);
