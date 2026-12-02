-- 0020_email_news_preference.sql
-- Чи хоче людина отримувати новини адміна поштою. За замовчуванням увімкнено; кожен лист з новиною містить
-- посилання для відписки, яке це вимикає. Службові листи (вітальний, пароль) цього не враховують.

ALTER TABLE users
  ADD COLUMN email_news_enabled boolean NOT NULL DEFAULT true;
