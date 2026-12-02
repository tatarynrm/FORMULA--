-- 0009_separate_admins_from_users.sql
-- Користувачі окремо, адміни окремо.
--
-- Досі `users` мала `role` і `admin_level`, тож будь-який код, що чіпає рядок користувача
-- (реєстрація, профіль, списки), був за крок від того, щоб зачепити привілеї. Відтепер:
--   * `users`             лише ідентичність і облікові дані, нічого, що дає владу;
--   * `admins`            один рядок = цей користувач адмін (рівень лежить тут);
--   * `admin_permissions` розділи, якими може користуватися subadmin, прив'язані до `admins`, а не до `users`.
-- Бути адміном означає мати рядок в `admins`. Видалення рядка прибирає адміна разом з усіма
-- дозволами (ON DELETE CASCADE), тому після пониження застарілих прав не лишається.

CREATE TABLE admins (
  user_id    uuid PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  -- Значення за замовчуванням навмисно немає: привілеї завжди видаються явно.
  level      text NOT NULL,
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT admins_level_check CHECK (level IN ('superadmin', 'subadmin'))
);

COMMENT ON TABLE admins IS
  'Admin accounts. A user is an admin exactly when a row exists here. level = superadmin (everything) or subadmin (only the sections in admin_permissions).';

CREATE TRIGGER admins_set_updated_at
  BEFORE UPDATE ON admins
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Переносимо наявних адмінів.
INSERT INTO admins (user_id, level)
SELECT id, admin_level FROM users WHERE role = 'admin';

-- Тепер дозволи належать адміну. Рядки тих, хто не адмін, безглузді.
DELETE FROM admin_permissions WHERE user_id NOT IN (SELECT user_id FROM admins);

ALTER TABLE admin_permissions DROP CONSTRAINT admin_permissions_user_id_fkey;
ALTER TABLE admin_permissions RENAME COLUMN user_id TO admin_id;
ALTER TABLE admin_permissions
  ADD CONSTRAINT admin_permissions_admin_id_fkey
  FOREIGN KEY (admin_id) REFERENCES admins (user_id) ON DELETE CASCADE;

-- Тригер для ручного редагування з 0008 більше не потрібен: синхронізувати нема чого.
DROP TRIGGER users_sync_admin_level ON users;
DROP FUNCTION users_sync_admin_level();

ALTER TABLE users
  DROP CONSTRAINT users_admin_level_role_check,
  DROP CONSTRAINT users_admin_level_check,
  DROP CONSTRAINT users_role_check;
ALTER TABLE users
  DROP COLUMN admin_level,
  DROP COLUMN role;

-- Аватари тепер це завантажені файли (звичайна URL-колонка не дає ні контролю доступу, ні очищення).
ALTER TABLE user_profiles
  ADD COLUMN avatar_file_id uuid REFERENCES files (id) ON DELETE SET NULL;
ALTER TABLE user_profiles
  DROP COLUMN avatar_url;
