-- 0016_testimonials.sql
-- Testimonials ("відгуки") that visitors and students leave for the landing page. Each one waits
-- for an admin: publish (approved), decline (rejected), or fix the wording first.

CREATE TABLE testimonials (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Автор, що увійшов в акаунт. У гостя його немає. Рядок зникає разом з акаунтом.
  user_id        uuid REFERENCES users (id) ON DELETE CASCADE,
  -- Ім'я так, як воно показується на сайті: скопійоване з акаунта на момент написання або введене гостем.
  -- Адмін може його виправити.
  author_name    text NOT NULL,
  author_surname text NOT NULL,
  body           text NOT NULL,
  rating         smallint NOT NULL,
  status         text NOT NULL DEFAULT 'pending',
  -- Хеш адреси гостя із сіллю, лише щоб обмежити, скільки відгуків гість може надіслати за годину.
  ip_hash        text,
  -- Ставиться, коли адмін змінив текст, ім'я чи оцінку.
  edited_at      timestamptz,
  moderated_by   uuid REFERENCES users (id) ON DELETE SET NULL,
  moderated_at   timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT testimonials_status_check CHECK (status IN ('pending', 'approved', 'rejected')),
  CONSTRAINT testimonials_rating_check CHECK (rating BETWEEN 1 AND 5)
);

CREATE TRIGGER testimonials_set_updated_at
  BEFORE UPDATE ON testimonials
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX testimonials_status_created_idx ON testimonials (status, created_at DESC);
CREATE INDEX testimonials_user_idx ON testimonials (user_id) WHERE user_id IS NOT NULL;
CREATE INDEX testimonials_guest_rate_idx ON testimonials (ip_hash, created_at) WHERE ip_hash IS NOT NULL;

-- Нові види сповіщень: "відгук чекає" (адмінам) і "щодо вашого відгуку ухвалено рішення" (автору).
ALTER TABLE notifications DROP CONSTRAINT notifications_type_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_type_check CHECK (
  type IN (
    'review_pending', 'review_done', 'access_granted', 'news', 'chat_message',
    'testimonial_pending', 'testimonial_result', 'system'
  )
);

-- Меню: розділ модерації для адмінів (можна видавати subadmin) і власна сторінка студента.
INSERT INTO menu_items (audience, key, label, href, icon, exact_match, sort_order, is_system, superadmin_only) VALUES
  ('admin',   'testimonials', 'Відгуки',   '/admin/testimonials', 'star', false, 56, true, false),
  ('student', 'feedback',     'Мій відгук', '/cabinet/feedback',   'star', false, 70, true, false);
