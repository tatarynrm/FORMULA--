-- 0003_create_refresh_tokens.sql
-- Один рядок на кожен виданий refresh token (id = JWT "jti"). Token ротується при кожному оновленні;
-- якщо прийшов уже відкликаний token, його вкрали або повторили, тому відкликаємо весь ланцюжок.

CREATE TABLE refresh_tokens (
  id         uuid        PRIMARY KEY,
  user_id    uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  family_id  uuid        NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX refresh_tokens_user_id_idx ON refresh_tokens (user_id);
CREATE INDEX refresh_tokens_family_id_idx ON refresh_tokens (family_id);
CREATE INDEX refresh_tokens_expires_at_idx ON refresh_tokens (expires_at);
