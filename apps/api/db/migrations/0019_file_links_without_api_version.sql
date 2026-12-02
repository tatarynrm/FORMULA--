-- 0019_file_links_without_api_version.sql
-- У URL api більше немає версії: файли відкриваються за /api/files/:id замість
-- /api/v1/files/:id. Картинки у форматованому тексті (описи підтем і текстові сторінки меню)
-- зберігають повне посилання, тож збережений html переписується, інакше ці картинки зламалися б.
-- Покрито і відносні (/api/v1/files/..), і абсолютні (https://domain/api/v1/files/..) посилання.

UPDATE subtopics
SET description_html = replace(description_html, '/api/v1/files/', '/api/files/')
WHERE description_html LIKE '%/api/v1/files/%';

UPDATE menu_pages
SET body_html = replace(body_html, '/api/v1/files/', '/api/files/')
WHERE body_html LIKE '%/api/v1/files/%';
