-- 0014_google_sign_in.sql
-- Вхід через Google. Акаунт, створений через Google, не має пароля, доки користувач його не задасть,
-- тому хеш стає необов'язковим; id акаунта Google зв'язує обидві сторони.

ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;

ALTER TABLE users ADD COLUMN google_id text;
CREATE UNIQUE INDEX users_google_id_key ON users (google_id) WHERE google_id IS NOT NULL;
