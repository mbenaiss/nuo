-- Goals and habits (src/goals): what the user wants to keep up (3 workouts a week, 10,000 steps 5 days a week,
-- 7 hours of sleep…), read by the gateway in Health and Muscu. The user edits `objectifs` in the app like any
-- collection; the gateway writes the progress of the current period in `objectifs_suivi` only, so a refresh does
-- not fill the history.

CREATE TABLE objectifs (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  titre TEXT NOT NULL CHECK (length(titre) BETWEEN 1 AND 80),
  mesure TEXT NOT NULL DEFAULT 'Séances',
  cible INTEGER NOT NULL DEFAULT 3 CHECK (cible BETWEEN 1 AND 31),
  periode TEXT NOT NULL DEFAULT 'Semaine',
  seuil REAL,
  types TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(types) AND json_type(types) = 'array'),
  sources TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(sources) AND json_type(sources) = 'array'),
  duree INTEGER CHECK (duree IS NULL OR duree BETWEEN 10 AND 240),
  plages TEXT,
  agenda TEXT,
  bot_id TEXT,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  archived_at TEXT
);

-- The current period of each goal, as the gateway last computed it.
CREATE TABLE objectifs_suivi (
  objectif_id TEXT PRIMARY KEY REFERENCES objectifs(id) ON DELETE CASCADE,
  debut TEXT NOT NULL,
  fin TEXT NOT NULL,
  fait INTEGER NOT NULL DEFAULT 0,
  cible INTEGER NOT NULL,
  statut TEXT NOT NULL,
  jours TEXT NOT NULL DEFAULT '[]',
  erreur TEXT,
  verifie_at TEXT NOT NULL,
  propose_le TEXT,
  atteint_notifie TEXT
);

-- Days a habit with no data behind it was ticked by the user (through a bot).
CREATE TABLE objectifs_coches (
  objectif_id TEXT NOT NULL REFERENCES objectifs(id) ON DELETE CASCADE,
  jour TEXT NOT NULL CHECK (date(jour) IS jour),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (objectif_id, jour)
);

-- Slots blocked in the calendar for a goal: not proposed again, and not counted as missing.
CREATE TABLE objectifs_creneaux (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  objectif_id TEXT NOT NULL REFERENCES objectifs(id) ON DELETE CASCADE,
  debut TEXT NOT NULL,
  fin TEXT NOT NULL,
  event_id TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX objectifs_creneaux_objectif ON objectifs_creneaux(objectif_id, debut);

CREATE VIEW v_objectifs AS
SELECT o.*,
  s.fait AS fait,
  CASE WHEN s.objectif_id IS NULL THEN NULL ELSE s.fait || ' / ' || s.cible END AS progression,
  s.statut AS statut,
  s.debut AS debut_periode,
  s.fin AS fin_periode,
  s.verifie_at AS verifie_at,
  s.erreur AS erreur
FROM objectifs o
LEFT JOIN objectifs_suivi s ON s.objectif_id = o.id;

INSERT INTO _collections (id, label, emoji, table_name, view_name, title_column, default_sort, position) VALUES
  ('objectifs', 'Objectifs', '🎯', 'objectifs', 'v_objectifs', 'titre', 'created_at:asc', 61);

INSERT INTO _columns (collection_id, name, label, type, options, ref_collection, computed, hidden, position) VALUES
  ('objectifs', 'titre', 'Objectif', 'text', NULL, NULL, 0, 0, 1),
  ('objectifs', 'progression', 'Progression', 'text', NULL, NULL, 1, 0, 2),
  ('objectifs', 'statut', 'Statut', 'select', '[{"name":"Atteint","color":"green"},{"name":"En bonne voie","color":"blue"},{"name":"En retard","color":"orange"},{"name":"Manqué","color":"red"},{"name":"À vérifier","color":"gray"}]', NULL, 1, 0, 3),
  ('objectifs', 'mesure', 'Mesure', 'select', '[{"name":"Séances","color":"purple"},{"name":"Pas","color":"green"},{"name":"Exercice","color":"orange"},{"name":"Sommeil","color":"blue"},{"name":"À cocher","color":"gray"}]', NULL, 0, 0, 4),
  ('objectifs', 'cible', 'Fois par période', 'number', NULL, NULL, 0, 0, 5),
  ('objectifs', 'periode', 'Période', 'select', '[{"name":"Semaine","color":"blue"},{"name":"Mois","color":"purple"}]', NULL, 0, 0, 6),
  ('objectifs', 'seuil', 'Seuil (min, pas ou h)', 'number', NULL, NULL, 0, 0, 7),
  ('objectifs', 'types', 'Types de séance', 'multiselect', '[{"name":"running"},{"name":"cycling"},{"name":"walking"},{"name":"swimming"},{"name":"hiking"},{"name":"strength"},{"name":"hiit"},{"name":"yoga"},{"name":"rowing"},{"name":"elliptical"},{"name":"pilates"},{"name":"climbing"},{"name":"boxing"},{"name":"dance"}]', NULL, 0, 0, 8),
  ('objectifs', 'sources', 'Sources', 'multiselect', '[{"name":"Santé","color":"red"},{"name":"Muscu","color":"purple"}]', NULL, 0, 0, 9),
  ('objectifs', 'duree', 'Durée d''un créneau (min)', 'number', NULL, NULL, 0, 0, 10),
  ('objectifs', 'plages', 'Plages pour les créneaux', 'text', NULL, NULL, 0, 0, 11),
  ('objectifs', 'agenda', 'Agenda des créneaux', 'text', NULL, NULL, 0, 0, 12),
  ('objectifs', 'note', 'Note', 'longtext', NULL, NULL, 0, 0, 13),
  ('objectifs', 'debut_periode', 'Période du', 'date', NULL, NULL, 1, 1, 14),
  ('objectifs', 'fin_periode', 'au', 'date', NULL, NULL, 1, 1, 15),
  ('objectifs', 'fait', 'Fait', 'number', NULL, NULL, 1, 1, 16),
  ('objectifs', 'verifie_at', 'Vérifié le', 'datetime', NULL, NULL, 1, 1, 17),
  ('objectifs', 'erreur', 'Erreur', 'text', NULL, NULL, 1, 1, 18),
  ('objectifs', 'bot_id', 'Bot qui suit', 'text', NULL, NULL, 0, 1, 19);
