-- 0007_tests_attempts_favorites.sql
-- Тести (з варіантами відповідей або ситуаційні), їхні питання, спроби та обране.

-- Одна таблиця для всіх видів колекцій тестів: тести підтеми та списки "баз",
-- "буклетів" і "AMPS" мають ті самі питання й спроби.
CREATE TABLE tests (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- 'choice': вибір варіантів відповіді, оцінюється одразу. 'situational': письмова відповідь, оцінює адмін.
  kind               text NOT NULL,
  collection         text NOT NULL,
  subtopic_id        uuid REFERENCES subtopics (id) ON DELETE CASCADE,
  title              text NOT NULL,
  description        text,
  -- Фільтри списків баз / буклетів / AMPS.
  category           text,
  year               integer,
  specialty          text,
  status             text NOT NULL DEFAULT 'draft',
  -- Загальний час на всі питання, його задає адмін. Студент може відмовитися від ліміту.
  time_limit_seconds integer,
  sort_order         integer NOT NULL DEFAULT 0,
  created_by         uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT tests_kind_check CHECK (kind IN ('choice', 'situational')),
  CONSTRAINT tests_collection_check CHECK (collection IN ('subtopic', 'base', 'booklet', 'amps')),
  CONSTRAINT tests_status_check CHECK (status IN ('draft', 'published')),
  CONSTRAINT tests_time_limit_check CHECK (time_limit_seconds IS NULL OR time_limit_seconds > 0),
  -- Тест належить підтемі саме тоді, коли його колекція 'subtopic'.
  CONSTRAINT tests_subtopic_check CHECK ((collection = 'subtopic') = (subtopic_id IS NOT NULL))
);
CREATE INDEX tests_subtopic_id_idx ON tests (subtopic_id, sort_order);
CREATE INDEX tests_collection_idx ON tests (collection, status);

CREATE TABLE questions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id          uuid NOT NULL REFERENCES tests (id) ON DELETE CASCADE,
  position         integer NOT NULL,
  body             text NOT NULL,
  image_file_id    uuid REFERENCES files (id) ON DELETE SET NULL,
  -- Тести choice: показується після відповіді. Ситуаційні: еталонна відповідь показується після перевірки.
  explanation      text,
  -- Ситуаційні питання: бали, які може поставити адмін.
  max_score        integer NOT NULL DEFAULT 1,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT questions_position_key UNIQUE (test_id, position) DEFERRABLE INITIALLY DEFERRED,
  CONSTRAINT questions_max_score_check CHECK (max_score > 0)
);

-- Варіанти відповіді питання choice. Літера (A, B, C...) береться з позиції.
CREATE TABLE question_options (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id   uuid NOT NULL REFERENCES questions (id) ON DELETE CASCADE,
  position      integer NOT NULL,
  body          text NOT NULL,
  image_file_id uuid REFERENCES files (id) ON DELETE SET NULL,
  -- Чому цей варіант правильний чи хибний.
  explanation   text,
  is_correct    boolean NOT NULL DEFAULT false,

  CONSTRAINT question_options_position_key UNIQUE (question_id, position) DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE attempts (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  test_id              uuid NOT NULL REFERENCES tests (id) ON DELETE CASCADE,
  -- in_progress -> completed (тести choice) | pending_review -> reviewed (ситуаційні тести)
  status               text NOT NULL DEFAULT 'in_progress',
  -- Вибір студента на старті.
  timed                boolean NOT NULL DEFAULT false,
  time_limit_seconds   integer,
  explanations_enabled boolean NOT NULL DEFAULT false,
  started_at           timestamptz NOT NULL DEFAULT now(),
  finished_at          timestamptz,
  reviewed_at          timestamptz,
  reviewed_by          uuid REFERENCES users (id) ON DELETE SET NULL,
  -- Заповнюється після оцінювання.
  score                numeric(8, 2),
  max_score            numeric(8, 2),
  correct_count        integer,
  total_count          integer,

  CONSTRAINT attempts_status_check CHECK (status IN ('in_progress', 'completed', 'pending_review', 'reviewed'))
);
CREATE INDEX attempts_user_test_idx ON attempts (user_id, test_id, started_at DESC);
CREATE INDEX attempts_review_idx ON attempts (status) WHERE status = 'pending_review';

CREATE TABLE attempt_answers (
  attempt_id          uuid NOT NULL REFERENCES attempts (id) ON DELETE CASCADE,
  question_id         uuid NOT NULL REFERENCES questions (id) ON DELETE CASCADE,
  -- Питання choice: обрані варіанти. Ситуаційні: порожньо.
  selected_option_ids uuid[] NOT NULL DEFAULT '{}',
  text_answer         text,
  is_correct          boolean,
  score               numeric(8, 2),
  reviewer_comment    text,
  answered_at         timestamptz NOT NULL DEFAULT now(),

  PRIMARY KEY (attempt_id, question_id)
);

-- Вкладка "Збережене" в студента: будь-який тест (тест підтеми, база, буклет, AMPS).
CREATE TABLE favorites (
  user_id    uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  test_id    uuid NOT NULL REFERENCES tests (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),

  PRIMARY KEY (user_id, test_id)
);

CREATE TRIGGER tests_set_updated_at BEFORE UPDATE ON tests FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER questions_set_updated_at BEFORE UPDATE ON questions FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Розділ для оцінювання ситуаційних відповідей, його можна видавати subadmin, як і решту.
INSERT INTO menu_items (audience, key, label, href, icon, exact_match, sort_order, is_system, superadmin_only)
VALUES ('admin', 'reviews', 'Перевірка', '/admin/reviews', 'test', false, 45, true, false);
