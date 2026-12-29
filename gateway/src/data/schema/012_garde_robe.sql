-- The user's clothes (src/wardrobe): one row per piece, photographed by the user and filed by a bot, and the outfits
-- made of them. An outfit that was worn is what says how often, and when last, a piece was.

CREATE TABLE garde_robe (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  nom TEXT NOT NULL CHECK (length(trim(nom)) > 0),
  photos TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(photos) AND json_type(photos) = 'array'),
  categorie TEXT,
  couleurs TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(couleurs) AND json_type(couleurs) = 'array'),
  motif TEXT,
  matiere TEXT,
  coupe TEXT,
  marque TEXT,
  taille TEXT,
  saisons TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(saisons) AND json_type(saisons) = 'array'),
  styles TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(styles) AND json_type(styles) = 'array'),
  etat TEXT,
  avis TEXT,
  avis_raison TEXT,
  achete_le TEXT CHECK (achete_le IS NULL OR date(achete_le) IS achete_le),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  archived_at TEXT
);
CREATE INDEX garde_robe_categorie ON garde_robe(archived_at, categorie);

CREATE TABLE tenues (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  titre TEXT NOT NULL CHECK (length(trim(titre)) > 0),
  jour TEXT NOT NULL DEFAULT (date('now')) CHECK (date(jour) IS jour),
  statut TEXT NOT NULL DEFAULT 'Proposée',
  occasion TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  archived_at TEXT
);
CREATE INDEX tenues_jour ON tenues(archived_at, jour);

CREATE TABLE tenues_pieces (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  tenue_id TEXT NOT NULL REFERENCES tenues(id),
  piece_id TEXT NOT NULL REFERENCES garde_robe(id),
  UNIQUE (tenue_id, piece_id)
);
CREATE INDEX tenues_pieces_piece ON tenues_pieces(piece_id);

CREATE VIEW v_garde_robe AS
SELECT g.*,
  (SELECT count(DISTINCT t.jour) FROM tenues_pieces l JOIN tenues t ON t.id = l.tenue_id WHERE l.piece_id = g.id AND t.statut = 'Portée' AND t.archived_at IS NULL) AS portee_fois,
  (SELECT max(t.jour) FROM tenues_pieces l JOIN tenues t ON t.id = l.tenue_id WHERE l.piece_id = g.id AND t.statut = 'Portée' AND t.archived_at IS NULL) AS portee_le
FROM garde_robe g;

CREATE VIEW v_tenues AS
SELECT t.*, (SELECT json_group_array(l.piece_id) FROM tenues_pieces l WHERE l.tenue_id = t.id) AS pieces
FROM tenues t;

INSERT INTO _collections (id, label, emoji, table_name, view_name, title_column, default_sort, position) VALUES
  ('garde_robe', 'Garde-robe', '👕', 'garde_robe', 'v_garde_robe', 'nom', 'categorie:asc', 63),
  ('tenues', 'Tenues', '👔', 'tenues', 'v_tenues', 'titre', 'jour:desc', 64);

INSERT INTO _columns (collection_id, name, label, type, options, ref_collection, computed, hidden, position) VALUES
  ('garde_robe', 'nom', 'Vêtement', 'text', NULL, NULL, 0, 0, 1),
  ('garde_robe', 'photos', 'Photos', 'file', NULL, NULL, 0, 0, 2),
  ('garde_robe', 'categorie', 'Catégorie', 'select', '[{"name":"Hauts","color":"blue"},{"name":"Chemises","color":"blue"},{"name":"Pulls","color":"purple"},{"name":"Vestes","color":"orange"},{"name":"Manteaux","color":"orange"},{"name":"Costumes","color":"gray"},{"name":"Pantalons","color":"green"},{"name":"Shorts","color":"green"},{"name":"Jupes","color":"pink"},{"name":"Robes","color":"pink"},{"name":"Chaussures","color":"brown"},{"name":"Sacs","color":"yellow"},{"name":"Accessoires","color":"yellow"},{"name":"Sport","color":"red"}]', NULL, 0, 0, 3),
  ('garde_robe', 'couleurs', 'Couleurs', 'multiselect', '[{"name":"Noir","color":"gray"},{"name":"Blanc","color":"gray"},{"name":"Écru","color":"yellow"},{"name":"Gris","color":"gray"},{"name":"Beige","color":"brown"},{"name":"Marron","color":"brown"},{"name":"Marine","color":"blue"},{"name":"Bleu","color":"blue"},{"name":"Vert","color":"green"},{"name":"Kaki","color":"green"},{"name":"Rouge","color":"red"},{"name":"Bordeaux","color":"red"},{"name":"Rose","color":"pink"},{"name":"Orange","color":"orange"},{"name":"Jaune","color":"yellow"},{"name":"Violet","color":"purple"},{"name":"Doré","color":"yellow"},{"name":"Argenté","color":"gray"}]', NULL, 0, 0, 4),
  ('garde_robe', 'marque', 'Marque', 'text', NULL, NULL, 0, 0, 5),
  ('garde_robe', 'taille', 'Taille', 'text', NULL, NULL, 0, 0, 6),
  ('garde_robe', 'matiere', 'Matière', 'text', NULL, NULL, 0, 0, 7),
  ('garde_robe', 'motif', 'Motif', 'text', NULL, NULL, 0, 0, 8),
  ('garde_robe', 'coupe', 'Coupe', 'text', NULL, NULL, 0, 0, 9),
  ('garde_robe', 'saisons', 'Saisons', 'multiselect', '[{"name":"Printemps","color":"green"},{"name":"Été","color":"yellow"},{"name":"Automne","color":"orange"},{"name":"Hiver","color":"blue"}]', NULL, 0, 0, 10),
  ('garde_robe', 'styles', 'Styles', 'multiselect', '[{"name":"Décontracté","color":"green"},{"name":"Bureau","color":"blue"},{"name":"Habillé","color":"purple"},{"name":"Sport","color":"red"},{"name":"Maison","color":"gray"}]', NULL, 0, 0, 11),
  ('garde_robe', 'etat', 'État', 'select', '[{"name":"Neuf","color":"green"},{"name":"Bon","color":"blue"},{"name":"Usé","color":"orange"},{"name":"Abîmé","color":"red"}]', NULL, 0, 0, 12),
  ('garde_robe', 'avis', 'Avis du styliste', 'select', '[{"name":"À garder","color":"green"},{"name":"À porter plus","color":"blue"},{"name":"À retoucher","color":"yellow"},{"name":"À réparer","color":"orange"},{"name":"À remplacer","color":"red"},{"name":"À donner","color":"purple"}]', NULL, 0, 0, 13),
  ('garde_robe', 'avis_raison', 'Pourquoi', 'text', NULL, NULL, 0, 0, 14),
  ('garde_robe', 'portee_fois', 'Portée (jours)', 'number', NULL, NULL, 1, 0, 15),
  ('garde_robe', 'portee_le', 'Portée le', 'date', NULL, NULL, 1, 0, 16),
  ('garde_robe', 'achete_le', 'Achetée le', 'date', NULL, NULL, 0, 0, 17),
  ('garde_robe', 'notes', 'Notes', 'longtext', NULL, NULL, 0, 0, 18),
  ('tenues', 'titre', 'Tenue', 'text', NULL, NULL, 0, 0, 1),
  ('tenues', 'jour', 'Jour', 'date', NULL, NULL, 0, 0, 2),
  ('tenues', 'statut', 'Statut', 'select', '[{"name":"Proposée","color":"gray"},{"name":"Portée","color":"green"},{"name":"Refusée","color":"red"}]', NULL, 0, 0, 3),
  ('tenues', 'occasion', 'Occasion', 'text', NULL, NULL, 0, 0, 4),
  ('tenues', 'pieces', 'Pièces', 'refs', NULL, 'garde_robe', 1, 0, 5),
  ('tenues', 'notes', 'Notes', 'longtext', NULL, NULL, 0, 0, 6);

INSERT INTO _links (collection_id, column_name, table_name, from_column, to_column, target_collection) VALUES
  ('tenues', 'pieces', 'tenues_pieces', 'tenue_id', 'piece_id', 'garde_robe');
