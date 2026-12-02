-- 0017_testimonial_contacts.sql
-- Відгук містить спосіб зв'язатися з автором: email (обов'язково) і телефон (за бажанням).
-- Бачать їх лише адміни; публічний список їх ніколи не містить.

ALTER TABLE testimonials
  ADD COLUMN author_email text,
  ADD COLUMN author_phone text;

-- Відгуки авторів, що були в акаунті, написані до цієї міграції, отримують email акаунта.
UPDATE testimonials t
SET author_email = u.email
FROM users u
WHERE u.id = t.user_id;

UPDATE testimonials SET author_email = '' WHERE author_email IS NULL;

ALTER TABLE testimonials ALTER COLUMN author_email SET NOT NULL;

-- Записується лише в один спосіб: +380 98 938 55 85 (код оператора ніколи не починається з 0).
ALTER TABLE testimonials ADD CONSTRAINT testimonials_phone_check
  CHECK (author_phone IS NULL OR author_phone ~ '^\+380 [1-9][0-9] [0-9]{3} [0-9]{2} [0-9]{2}$');
