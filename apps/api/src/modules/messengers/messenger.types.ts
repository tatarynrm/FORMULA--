import type { MessengerBot } from '@formula/shared';

/** Людина, підключена через бота месенджера (рядок `messenger_accounts`). */
export interface MessengerAccount {
  id: string;
  userId: string;
  provider: MessengerBot;
  /** Людина в месенджері (Telegram user id). */
  externalId: string;
  /** Чат, у який пише бот. */
  chatId: string;
  username: string | null;
  /** Номер, яким поділились у боті; `null`, поки цього не сталось. */
  phone: string | null;
  phoneVerifiedAt: Date | null;
  notificationsEnabled: boolean;
  linkedAt: Date;
}

/** Хто розмовляє з ботом, як про це повідомляє месенджер. */
export interface MessengerPerson {
  externalId: string;
  chatId: string;
  username: string | null;
}

/** Як сповіщення виглядає в месенджері: простий текст із посиланням наприкінці. */
export interface OutgoingNotification {
  title: string;
  body: string;
  /** Повна адреса всередині сайту або `null`. */
  url: string | null;
}

/**
 * `sent`: доставлено. `blocked`: людина зупинила бота або видалила чат, тож писати знову немає
 * сенсу. `failed`: збій, сповіщення просто лишається на сайті.
 */
export type SendOutcome = 'sent' | 'blocked' | 'failed';

/**
 * Один месенджер, з яким може працювати платформа. Telegram перший; новий (Viber, ...) це клас
 * на кшталт `TelegramProvider`, що реєструється в `MessengerRegistry`. Більше нічого не змінюється.
 */
export interface MessengerProvider {
  readonly name: MessengerBot;
  /** Бот може працювати: має token і йому дозволено звертатися до месенджера. */
  readonly configured: boolean;
  /** Ім'я бота для посилання "відкрити бота" (Telegram: `Formula_bot`), коли воно відоме. */
  botUsername(): string | null;
  /** Адреса, яка відкриває бота й передає йому одноразовий token. */
  linkUrl(token: string): string | null;
  send(account: MessengerAccount, message: OutgoingNotification): Promise<SendOutcome>;
  /** Останнє повідомлення після того, як людину відключили на сайті. Best effort, ніколи не кидає помилку. */
  farewell(account: MessengerAccount): Promise<void>;
}

/** Що `acceptLinkToken` відповідає боту, який отримав посилання для підключення. */
export type AcceptLinkResult =
  | { ok: true; account: MessengerAccount; alreadyVerified: boolean }
  /** Token невідомий, уже використаний або прострочений. */
  | { ok: false; reason: 'invalid' }
  /** Ця людина в месенджері вже підключена до іншого акаунта. */
  | { ok: false; reason: 'taken' };
