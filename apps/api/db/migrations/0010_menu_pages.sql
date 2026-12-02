-- 0010_menu_pages.sql
-- Superadmin може додати розділ у меню двома способами: просте посилання або сторінка зі своїм вмістом,
-- написаним у редакторі форматованого тексту. Вміст сторінки лежить тут, поруч із її пунктом меню.

ALTER TABLE menu_items
  ADD COLUMN kind text NOT NULL DEFAULT 'link',
  ADD CONSTRAINT menu_items_kind_check CHECK (kind IN ('link', 'page'));

CREATE TABLE menu_pages (
  menu_item_id uuid PRIMARY KEY REFERENCES menu_items (id) ON DELETE CASCADE,
  -- Форматований текст, api очищає його перед збереженням.
  body_html    text NOT NULL DEFAULT '',
  updated_by   uuid REFERENCES users (id) ON DELETE SET NULL,
  updated_at   timestamptz NOT NULL DEFAULT now()
);
