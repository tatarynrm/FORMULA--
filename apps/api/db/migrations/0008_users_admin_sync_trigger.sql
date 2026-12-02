-- 0008_users_admin_sync_trigger.sql
-- Дає змогу легко правити `role` і `admin_level` вручну (psql, DBeaver, Adminer...).
--
-- Міграція 0004 додала правило "admin <=> має рівень адміна". Воно захищає дані, але через нього
-- звичайний `UPDATE users SET role = 'admin'` падав, бо рівень ще був порожній.
-- Цей тригер заповнює відсутню половину до перевірки правила:
--
--   * role стає 'admin', рівня немає       -> рівень стає 'superadmin'
--   * role стає 'student'                  -> рівень очищається
--   * лише admin_level змінили на значення -> role стає 'admin'
--   * лише admin_level очистили            -> role стає 'student'

CREATE OR REPLACE FUNCTION users_sync_admin_level() RETURNS trigger AS $$
BEGIN
  -- Хтось змінив admin_level, а role не чіпав: рівень визначає роль.
  IF TG_OP = 'UPDATE'
     AND NEW.admin_level IS DISTINCT FROM OLD.admin_level
     AND NEW.role = OLD.role THEN
    NEW.role := CASE WHEN NEW.admin_level IS NULL THEN 'student' ELSE 'admin' END;
  END IF;

  -- The role decides the level. Admins added by hand get full rights; narrow them in the admin
  -- panel (Команда) or by setting admin_level to 'subadmin'.
  IF NEW.role = 'admin' AND NEW.admin_level IS NULL THEN
    NEW.admin_level := 'superadmin';
  ELSIF NEW.role <> 'admin' THEN
    NEW.admin_level := NULL;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER users_sync_admin_level
  BEFORE INSERT OR UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION users_sync_admin_level();
