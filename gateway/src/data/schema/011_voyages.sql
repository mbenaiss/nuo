-- Trips (src/travel/trips.ts): flights and trains found in the mails, added by a bot or the app, followed by the gateway.
-- Instants are UTC ISO 8601; `depart_fuseau` is the departure's IANA zone when a source gave it (times are shown in it).

CREATE TABLE voyages (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  type TEXT NOT NULL CHECK (type IN ('Vol', 'Train')),
  numero TEXT NOT NULL CHECK (length(numero) BETWEEN 2 AND 20),
  libelle TEXT,
  compagnie TEXT,
  depart_lieu TEXT,
  depart_code TEXT,
  arrivee_lieu TEXT,
  arrivee_code TEXT,
  depart_prevu TEXT NOT NULL,
  depart_estime TEXT,
  arrivee_prevue TEXT,
  arrivee_estimee TEXT,
  depart_fuseau TEXT,
  terminal TEXT,
  porte TEXT,
  place TEXT,
  reference TEXT,
  statut TEXT NOT NULL DEFAULT 'Prévu',
  retard_min INTEGER,
  dernier_evenement TEXT,
  lien TEXT,
  source TEXT,
  mail_id TEXT,
  erreur TEXT,
  verifie_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  archived_at TEXT
);
-- One active row per train or flight and day of departure.
CREATE UNIQUE INDEX voyages_actif ON voyages(type, numero, substr(depart_prevu, 1, 10)) WHERE archived_at IS NULL;
CREATE INDEX voyages_depart ON voyages(depart_prevu);

CREATE VIEW v_voyages AS SELECT v.* FROM voyages v;

INSERT INTO _collections (id, label, emoji, table_name, view_name, title_column, default_sort, position) VALUES
  ('voyages', 'Voyages', '✈️', 'voyages', 'v_voyages', 'numero', 'depart_prevu:asc', 61);

INSERT INTO _columns (collection_id, name, label, type, options, ref_collection, computed, hidden, position) VALUES
  ('voyages', 'numero', 'N°', 'text', NULL, NULL, 0, 0, 1),
  ('voyages', 'type', 'Type', 'select', '[{"name":"Vol","color":"blue"},{"name":"Train","color":"purple"}]', NULL, 0, 0, 2),
  ('voyages', 'libelle', 'Libellé', 'text', NULL, NULL, 0, 0, 3),
  ('voyages', 'depart_prevu', 'Départ', 'datetime', NULL, NULL, 0, 0, 4),
  ('voyages', 'depart_lieu', 'De', 'text', NULL, NULL, 0, 0, 5),
  ('voyages', 'arrivee_lieu', 'À', 'text', NULL, NULL, 0, 0, 6),
  ('voyages', 'statut', 'Statut', 'select', '[{"name":"Prévu","color":"gray"},{"name":"À l''heure","color":"green"},{"name":"Retardé","color":"orange"},{"name":"Embarquement","color":"blue"},{"name":"Parti","color":"purple"},{"name":"Arrivé","color":"green"},{"name":"Annulé","color":"red"},{"name":"Dérouté","color":"red"},{"name":"Inconnu","color":"gray"}]', NULL, 0, 0, 7),
  ('voyages', 'retard_min', 'Retard (min)', 'number', NULL, NULL, 0, 0, 8),
  ('voyages', 'depart_estime', 'Départ estimé', 'datetime', NULL, NULL, 0, 0, 9),
  ('voyages', 'terminal', 'Terminal', 'text', NULL, NULL, 0, 0, 10),
  ('voyages', 'porte', 'Porte / voie', 'text', NULL, NULL, 0, 0, 11),
  ('voyages', 'place', 'Place', 'text', NULL, NULL, 0, 0, 12),
  ('voyages', 'reference', 'Référence', 'text', NULL, NULL, 0, 0, 13),
  ('voyages', 'compagnie', 'Compagnie', 'text', NULL, NULL, 0, 0, 14),
  ('voyages', 'arrivee_prevue', 'Arrivée', 'datetime', NULL, NULL, 0, 0, 15),
  ('voyages', 'arrivee_estimee', 'Arrivée estimée', 'datetime', NULL, NULL, 0, 0, 16),
  ('voyages', 'dernier_evenement', 'Dernière info', 'text', NULL, NULL, 0, 0, 17),
  ('voyages', 'lien', 'Lien', 'url', NULL, NULL, 0, 0, 18),
  ('voyages', 'depart_code', 'Code départ', 'text', NULL, NULL, 0, 1, 19),
  ('voyages', 'arrivee_code', 'Code arrivée', 'text', NULL, NULL, 0, 1, 20),
  ('voyages', 'depart_fuseau', 'Fuseau du départ', 'text', NULL, NULL, 0, 1, 21),
  ('voyages', 'source', 'Source', 'text', NULL, NULL, 0, 1, 22),
  ('voyages', 'mail_id', 'Mail', 'text', NULL, NULL, 0, 1, 23),
  ('voyages', 'erreur', 'Erreur', 'text', NULL, NULL, 0, 1, 24),
  ('voyages', 'verifie_at', 'Vérifié le', 'datetime', NULL, NULL, 0, 1, 25);
