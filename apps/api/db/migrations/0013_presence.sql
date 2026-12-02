-- 0013_presence.sql
-- Хто онлайн і коли був на сайті.
--
-- Жива частина ("онлайн зараз") лежить у Redis з коротким терміном дії: її оновлює кожен
-- автентифікований запит. Ця таблиця це довготривала частина, її пишемо не частіше разу на хвилину на користувача:
-- один рядок на період активності, щоб адмін бачив, коли студент був на сайті.

ALTER TABLE users ADD COLUMN last_seen_at timestamptz;

CREATE TABLE user_sessions (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  started_at   timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX user_sessions_user_id_idx ON user_sessions (user_id, last_seen_at DESC);
