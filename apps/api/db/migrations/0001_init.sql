-- 0001_init.sql
-- Лише основа: розширення та допоміжні функції. Бізнес-таблиці додаються в наступних міграціях.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Універсальна функція-тригер: тримає updated_at актуальним.
-- Використання в наступній міграції:
--   CREATE TRIGGER set_updated_at BEFORE UPDATE ON some_table
--   FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
