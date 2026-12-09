-- Public Telegram catalog and inquiries. Telegram guests are not platform users/accounts.

CREATE TABLE telegram_courses (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title          text NOT NULL,
  summary        text NOT NULL DEFAULT '',
  audience       text NOT NULL DEFAULT '',
  program        text NOT NULL DEFAULT '',
  format         text NOT NULL DEFAULT '',
  teacher        text NOT NULL DEFAULT '',
  start_info     text NOT NULL DEFAULT '',
  duration       text NOT NULL DEFAULT '',
  platform_url   text,
  chat_url       text,
  is_published   boolean NOT NULL DEFAULT false,
  sort_order     integer NOT NULL DEFAULT 0,
  created_by     uuid REFERENCES users (id) ON DELETE SET NULL,
  updated_by     uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER telegram_courses_set_updated_at
  BEFORE UPDATE ON telegram_courses
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX telegram_courses_public_idx
  ON telegram_courses (sort_order, created_at) WHERE is_published;

CREATE TABLE telegram_leads (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  telegram_user_id  text NOT NULL,
  chat_id           text NOT NULL,
  telegram_name     text NOT NULL DEFAULT '',
  telegram_username text,
  course_id         uuid REFERENCES telegram_courses (id) ON DELETE SET NULL,
  message           text NOT NULL DEFAULT '',
  status            text NOT NULL DEFAULT 'draft',
  assigned_to       uuid REFERENCES users (id) ON DELETE SET NULL,
  internal_note     text NOT NULL DEFAULT '',
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  answered_at       timestamptz,

  CONSTRAINT telegram_leads_status_check
    CHECK (status IN ('draft', 'new', 'in_progress', 'answered', 'closed'))
);

CREATE TRIGGER telegram_leads_set_updated_at
  BEFORE UPDATE ON telegram_leads
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX telegram_leads_status_activity_idx
  ON telegram_leads (status, updated_at DESC);
CREATE INDEX telegram_leads_telegram_user_idx
  ON telegram_leads (telegram_user_id, created_at DESC);

INSERT INTO menu_items (audience, key, label, href, icon, exact_match, sort_order, is_system, superadmin_only)
VALUES
  ('admin', 'telegram-courses', 'Курси Telegram', '/admin/telegram/courses', 'book-open', false, 62, true, false),
  ('admin', 'telegram-leads', 'Заявки Telegram', '/admin/telegram/leads', 'chat', false, 64, true, false);
