-- 0021_site_content.sql
-- Тексти публічного сайту, які адмін редагує в панелі. Рядок є лише для розділу, який
-- змінювали; решта розділів показують текст за замовчуванням, вбудований у веб-застосунок. Форма
-- `data` описана (і перевіряється) у @formula/shared, див. SITE_SECTIONS.

CREATE TABLE site_content (
  section    text PRIMARY KEY,
  data       jsonb NOT NULL,
  updated_by uuid REFERENCES users (id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Розділ адмін-меню; superadmin також може видати його subadmin.
INSERT INTO menu_items (audience, key, label, href, icon, exact_match, sort_order, is_system, superadmin_only) VALUES
  ('admin', 'site', 'Керування сайтом', '/admin/site', 'file', false, 58, true, false);
