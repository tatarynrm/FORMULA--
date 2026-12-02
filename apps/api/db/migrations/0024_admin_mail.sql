INSERT INTO menu_items (audience, key, label, href, icon, exact_match, sort_order, is_system, superadmin_only)
VALUES ('admin', 'mail', 'Пошта підтримки', '/admin/mail', 'chat', false, 59, true, false)
ON CONFLICT (audience, key) DO UPDATE
SET label = EXCLUDED.label, href = EXCLUDED.href, icon = EXCLUDED.icon, is_system = true;
