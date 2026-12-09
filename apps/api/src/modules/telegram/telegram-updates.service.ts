import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { Env } from '../../config/env.js';
import { TelegramApi, TelegramApiError } from './telegram.api.js';
import { TelegramBotService } from './telegram-bot.service.js';
import { TelegramProvider } from './telegram.provider.js';
import { TELEGRAM_COMMANDS } from './telegram.texts.js';

/** Long polling тримає один запит стільки секунд, якщо нічого не відбувається. */
const POLL_SECONDS = 25;
const RETRY_MS = 3000;
const CONFLICT_RETRY_MS = 10_000;
const WEBHOOK_PATH = '/api/messengers/telegram/webhook';

/**
 * Доставляє оновлення бота в `TelegramBotService` одним із двох способів (`TELEGRAM_MODE`):
 *  - polling (за замовчуванням): цей api сам питає Telegram про нові повідомлення. Не потребує
 *    публічної адреси, тому так працює розробка. Запускати лише на ОДНОМУ інстансі api.
 *  - webhook: Telegram викликає `POST /api/messengers/telegram/webhook` (secret у заголовку).
 *    Так працює production; підходить для будь-якої кількості інстансів.
 * Без `TELEGRAM_BOT_TOKEN` не робить нічого.
 */
@Injectable()
export class TelegramUpdatesService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(TelegramUpdatesService.name);
  private readonly abort = new AbortController();
  private stopped = false;
  private offset = 0;

  constructor(
    private readonly api: TelegramApi,
    private readonly bot: TelegramBotService,
    private readonly provider: TelegramProvider,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** Маршрут webhook відповідає, лише коли бот працює в режимі webhook і secret задано. */
  get webhookSecret(): string | null {
    if (!this.api.configured || this.config.get('TELEGRAM_MODE', { infer: true }) !== 'webhook') {
      return null;
    }
    return this.config.get('TELEGRAM_WEBHOOK_SECRET', { infer: true }) ?? null;
  }

  onApplicationBootstrap(): void {
    if (!this.api.configured) {
      this.logger.log('Telegram bot is off (TELEGRAM_BOT_TOKEN is not set)');
      return;
    }
    // Запуск бота ніколи не має затримувати чи ламати api. Тимчасова
    // недоступність Telegram не повинна вимагати ручного перезапуску API.
    void this.startWithRetry();
  }

  onModuleDestroy(): void {
    this.stopped = true;
    this.abort.abort();
  }

  private async start(): Promise<void> {
    const me = await this.api.getMe();
    if (me.username) this.provider.setBotUsername(me.username);
    this.logger.log(`Telegram bot: @${me.username ?? me.id}`);
    await this.api.setMyCommands(TELEGRAM_COMMANDS);

    if (this.config.get('TELEGRAM_MODE', { infer: true }) === 'webhook') {
      const secret = this.config.get('TELEGRAM_WEBHOOK_SECRET', { infer: true });
      if (!secret) {
        this.logger.error('TELEGRAM_MODE=webhook needs TELEGRAM_WEBHOOK_SECRET: the bot is off');
        return;
      }
      const base = this.config.get('API_PUBLIC_URL', { infer: true }).replace(/\/$/, '');
      await this.api.setWebhook(`${base}${WEBHOOK_PATH}`, secret);
      this.logger.log(`Telegram webhook: ${base}${WEBHOOK_PATH}`);
      return;
    }

    // Polling і webhook виключають один одного: webhook знімаємо до старту циклу.
    await this.api.deleteWebhook();
    this.logger.log('Telegram bot: polling for updates');
    await this.poll();
  }

  private async startWithRetry(): Promise<void> {
    while (!this.stopped) {
      try {
        await this.start();
        return;
      } catch (error) {
        if (this.stopped) return;
        this.logger.error(`Telegram bot did not start: ${(error as Error).message}`);
        await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
      }
    }
  }

  private async poll(): Promise<void> {
    while (!this.stopped) {
      try {
        const updates = await this.api.getUpdates(this.offset, POLL_SECONDS, this.abort.signal);
        for (const update of updates) {
          this.offset = update.update_id + 1;
          // По одному, щоб розмова йшла по порядку.
          await this.bot.handleUpdate(update);
        }
      } catch (error) {
        if (this.stopped) return;
        const conflict = error instanceof TelegramApiError && error.code === 409;
        this.logger.warn(
          conflict
            ? 'Another process is polling this bot (is a second api running?)'
            : `Telegram polling failed: ${(error as Error).message}`,
        );
        await new Promise((resolve) =>
          setTimeout(resolve, conflict ? CONFLICT_RETRY_MS : RETRY_MS),
        );
      }
    }
  }
}
