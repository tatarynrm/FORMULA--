-- 0021_site_content.sql
-- Texts of the public site that an admin edits in the panel. A row exists only for a section that
-- was changed; every other section shows the default text built into the web app. The shape of
-- `data` is described (and checked) in @formula/shared, see SITE_SECTIONS.

CREATE TABLE site_content (
  section    text PRIMARY KEY,
  data       jsonb NOT NULL,
  updated_by uuid REFERENCES users (id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- The admin menu section; a superadmin may also grant it to a subadmin.
INSERT INTO menu_items (audience, key, label, href, icon, exact_match, sort_order, is_system, superadmin_only) VALUES
  ('admin', 'site', 'Керування сайтом', '/admin/site', 'file', false, 58, true, false);
