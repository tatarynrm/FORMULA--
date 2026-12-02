import type { MessengerBot } from '../constants/index.js';

/** Як підключено одного бота-месенджера для поточного користувача. */
export interface MessengerBotStatus {
  provider: MessengerBot;
  /** Бота налаштовано на сервері (є token). Без цього підключити поки нічого. */
  configured: boolean;
  /** `Formula_bot` (без `@`) для посилання "відкрити бота", коли вже відомо. */
  botUsername: string | null;
  /** Цей акаунт прив'язано до людини в месенджері. */
  linked: boolean;
  /**
   * Прив'язано, але номер телефону в боті ще не надіслано. Бот вимагає його, і без нього
   * сповіщення не йдуть.
   */
  awaitingPhone: boolean;
  /** Нікнейм людини в месенджері (`@name`, без значка @). */
  username: string | null;
  /** Номер, яким поділилися в боті (`+380 98 938 55 85` для українських). */
  phone: string | null;
  /** Сповіщення йдуть у месенджер (людина може їх вимкнути). */
  notificationsEnabled: boolean;
  linkedAt: string | null;
}

/** Одноразове посилання, що відкриває бота й підключає його до цього акаунта. */
export interface MessengerBotLink {
  url: string;
  expiresAt: string;
}
