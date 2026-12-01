-- 0022_exam_flags_dictionaries_folders.sql
-- 1) Lists the team manages itself: categories (КРОК-1...), years, specialties and base subjects.
-- 2) A topic for base tests and an exam day for booklets and AMPS.
-- 3) The exam mode of an attempt and flags on questions.
-- 4) Saving single questions and base topics, and folders for everything saved.

-- ---- Lists used by the test forms and filters ----

CREATE TABLE test_dictionary (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind       text NOT NULL,
  value      text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT test_dictionary_kind_check
    CHECK (kind IN ('category', 'year', 'specialty', 'base_subject')),
  CONSTRAINT test_dictionary_value_key UNIQUE (kind, value)
);

INSERT INTO test_dictionary (kind, value, sort_order) VALUES
  ('category', 'КРОК-1', 1),
  ('category', 'КРОК-2', 2),
  ('category', 'КРОК-3', 3),
  ('specialty', 'Медицина', 1),
  ('specialty', 'Фармація', 2),
  ('specialty', 'Стоматологія', 3);

-- Years from 2001; the team adds the new one every year.
INSERT INTO test_dictionary (kind, value)
SELECT 'year', y::text FROM generate_series(2001, 2026) AS y;

-- Values that existing tests already use stay selectable.
INSERT INTO test_dictionary (kind, value)
SELECT DISTINCT 'category', category FROM tests
WHERE collection IN ('booklet', 'amps') AND category IS NOT NULL
ON CONFLICT DO NOTHING;
INSERT INTO test_dictionary (kind, value)
SELECT DISTINCT 'specialty', specialty FROM tests WHERE specialty IS NOT NULL
ON CONFLICT DO NOTHING;
INSERT INTO test_dictionary (kind, value)
SELECT DISTINCT 'year', year::text FROM tests WHERE year IS NOT NULL
ON CONFLICT DO NOTHING;
INSERT INTO test_dictionary (kind, value)
SELECT DISTINCT 'base_subject', category FROM tests
WHERE collection = 'base' AND category IS NOT NULL
ON CONFLICT DO NOTHING;

-- ---- Tests ----

-- Bases: subject (the `category` column) -> topic. Booklets and AMPS: ... -> day.
ALTER TABLE tests ADD COLUMN topic text;
ALTER TABLE tests ADD COLUMN exam_day smallint;
ALTER TABLE tests ADD CONSTRAINT tests_exam_day_check
  CHECK (exam_day IS NULL OR exam_day BETWEEN 1 AND 10);

-- ---- Attempts ----

ALTER TABLE attempts ADD COLUMN mode text NOT NULL DEFAULT 'practice';
ALTER TABLE attempts ADD CONSTRAINT attempts_mode_check CHECK (mode IN ('practice', 'exam'));

-- Questions the student marked to come back to during an attempt.
CREATE TABLE attempt_flags (
  attempt_id  uuid NOT NULL REFERENCES attempts (id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES questions (id) ON DELETE CASCADE,

  PRIMARY KEY (attempt_id, question_id)
);

-- ---- Saved items and folders ----

-- Folder names the team offers when a student saves something.
CREATE TABLE folder_presets (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_key  text NOT NULL,
  name       text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,

  CONSTRAINT folder_presets_group_check CHECK (group_key IN ('krok1', 'krok2', 'other')),
  CONSTRAINT folder_presets_name_key UNIQUE (group_key, name)
);

INSERT INTO folder_presets (group_key, name, sort_order) VALUES
  ('krok1', 'Біологія', 1),
  ('krok1', 'Нормальна анатомія', 2),
  ('krok1', 'Гістологія', 3),
  ('krok1', 'Нормальна фізіологія', 4),
  ('krok1', 'Біохімія', 5),
  ('krok1', 'Патфізіологія', 6),
  ('krok1', 'Патанатомія', 7),
  ('krok1', 'Мікробіологія', 8),
  ('krok1', 'Фармакологія', 9);

-- A student's own folders (picked from the offered names or typed by the student).
CREATE TABLE user_folders (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  group_key  text NOT NULL,
  name       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT user_folders_group_check CHECK (group_key IN ('krok1', 'krok2', 'other')),
  CONSTRAINT user_folders_name_key UNIQUE (user_id, group_key, name)
);

-- Whole tests were saved already; now they may sit in a folder. Deleting a folder keeps the items.
ALTER TABLE favorites ADD COLUMN folder_id uuid REFERENCES user_folders (id) ON DELETE SET NULL;

CREATE TABLE saved_questions (
  user_id     uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES questions (id) ON DELETE CASCADE,
  folder_id   uuid REFERENCES user_folders (id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),

  PRIMARY KEY (user_id, question_id)
);

-- A topic of the bases: all published base tests of this subject and topic.
CREATE TABLE saved_topics (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  subject    text NOT NULL,
  topic      text NOT NULL,
  folder_id  uuid REFERENCES user_folders (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT saved_topics_key UNIQUE (user_id, subject, topic)
);

-- The admin section for the lists above; a superadmin may grant it to a subadmin.
INSERT INTO menu_items (audience, key, label, href, icon, exact_match, sort_order, is_system, superadmin_only)
VALUES ('admin', 'catalogs', 'Довідники', '/admin/catalogs', 'menu', false, 47, true, false);
