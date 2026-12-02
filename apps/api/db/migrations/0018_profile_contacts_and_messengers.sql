-- 0018_profile_contacts_and_messengers.sql
-- Контакти в профілі (телефон і месенджери, якими користується людина) та підключення
-- месенджер-ботів (спершу Telegram), що доставляють сповіщення.

-- Український телефон, записується як +380 98 938 55 85. Необов'язково.
ALTER TABLE user_profiles ADD COLUMN phone text;
ALTER TABLE user_profiles ADD CONSTRAINT user_profiles_phone_check
  CHECK (phone IS NULL OR phone ~ '^\+380 [1-9][0-9] [0-9]{3} [0-9]{2} [0-9]{2}$');

-- Якими месенджерами, за її словами, користується людина ("як зі мною зв'язатися"). Новий месенджер це новий `kind` у
-- MESSENGERS (@formula/shared); нікнейм має сенс лише для Telegram.
CREATE TABLE user_messengers (
  user_id  uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  kind     text NOT NULL,
  username text,
  PRIMARY KEY (user_id, kind)
);

-- Людина, підключена через месенджер-бота. Одна таблиця для всіх провайдерів, тож новий бот
-- (Viber, ...) не потребує нових таблиць: `provider` + id людини в тому месенджері.
CREATE TABLE messenger_accounts (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  provider              text NOT NULL,
  -- Людина в месенджері (id користувача Telegram) і чат, куди пише бот.
  external_id           text NOT NULL,
  chat_id               text NOT NULL,
  username              text,
  -- Номер, яким людина поділилася в боті. Доки його немає, зв'язок неповний і
  -- нічого не надсилається.
  phone                 text,
  phone_verified_at     timestamptz,
  notifications_enabled boolean NOT NULL DEFAULT true,
  linked_at             timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),

  -- Одна людина в месенджері належить одному акаунту, а в акаунта одна людина на месенджер.
  CONSTRAINT messenger_accounts_external_key UNIQUE (provider, external_id),
  CONSTRAINT messenger_accounts_user_provider_key UNIQUE (user_id, provider)
);

CREATE TRIGGER messenger_accounts_set_updated_at
  BEFORE UPDATE ON messenger_accounts
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Одноразові посилання ("t.me/Formula_bot?start=<token>"). Зберігається лише хеш.
CREATE TABLE messenger_link_tokens (
  token_hash text PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  provider   text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX messenger_link_tokens_user_idx ON messenger_link_tokens (user_id, provider);
