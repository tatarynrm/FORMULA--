-- Прибираємо вкладку «Меню» (редактор пунктів меню) з бокової панелі адмінки: вона не потрібна.
-- Пункт лише вимкнений, а не видалений, тож повернути його можна одним запитом:
--   UPDATE menu_items SET is_active = true WHERE audience = 'admin' AND key = 'menu';
UPDATE menu_items SET is_active = false WHERE audience = 'admin' AND key = 'menu';
