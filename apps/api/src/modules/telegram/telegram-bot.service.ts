import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { Env } from '../../config/env.js';
import type { MessengerPerson } from '../messengers/messenger.types.js';
import { MessengersService } from '../messengers/messengers.service.js';
import { TelegramApi } from './telegram.api.js';
import { SHARE_PHONE_BUTTON, TELEGRAM_TEXTS } from './telegram.texts.js';
import type { TelegramMessage, TelegramReplyMarkup, TelegramUpdate } from './telegram.types.js';

const PROVIDER = 'telegram' as const;

/** Клавіатура "поділитися номером": одна кнопка, і Telegram надсилає власний контакт людини. */
const PHONE_KEYBOARD: TelegramReplyMarkup = {
  keyboard: [[{ text: SHARE_PHONE_BUTTON, request_contact: true }]],
  resize_keyboard: true,
  one_time_keyboard: true,
};
const NO_KEYBOARD: TelegramReplyMarkup = { remove_keyboard: true };

/**
 * Що бот робить із тим, що пишуть люди. Уся розмова:
 *  1. `/start <token>` (посилання з профілю на сайті) зв'язує цей Telegram з акаунтом;
 *  2. далі бот наполягає на номері телефону (кнопка надсилає ВЛАСНИЙ контакт людини, а контакт
 *     когось іншого відхиляється); лише після цього зв'язок завершений і сповіщення починаються;
 *  3. `/stop` і `/start` вимикають і вмикають сповіщення, `/help` пояснює.
 * Тут ніщо не кидає помилку: зламане оновлення логується й відкидається, тож цикл оновлень не зупиняється.
 */
@Injectable()
export class TelegramBotService {
  private readonly logger = new Logger(TelegramBotService.name);
  private readonly profileUrl: string;

  constructor(
    private readonly api: TelegramApi,
    private readonly messengers: MessengersService,
    config: ConfigService<Env, true>,
  ) {
    const webUrl = (
      config.get('WEB_URL', { infer: true }) ??
      config.get('CORS_ORIGINS', { infer: true })[0] ??
      ''
    ).replace(/\/$/, '');
    this.profileUrl = `${webUrl}/cabinet/profile`;
  }

  async handleUpdate(update: TelegramUpdate): Promise<void> {
    try {
      await this.process(update);
    } catch (error) {
      this.logger.warn(`Dropped a Telegram update: ${(error as Error).message}`);
    }
  }

  private async process(update: TelegramUpdate): Promise<void> {
    const message = update.message;
    // Бот спілкується з людьми віч-на-віч; групи й канали ігноруються.
    if (!message?.from || message.from.is_bot || message.chat.type !== 'private') return;

    if (message.contact) return this.onContact(message);

    const command = /^\/(\w+)(?:@\w+)?(?:\s+(\S+))?/.exec(message.text?.trim() ?? '');
    if (command) {
      switch (command[1]?.toLowerCase()) {
        case 'start':
          return this.onStart(message, command[2] ?? '');
        case 'stop':
          return this.onStop(message);
        case 'help':
          return this.reply(message, TELEGRAM_TEXTS.help(this.profileUrl));
        default:
          break;
      }
    }
    return this.onOther(message);
  }

  // ---- Команди ----

  private async onStart(message: TelegramMessage, token: string): Promise<void> {
    const person = this.personOf(message);

    if (token) {
      const result = await this.messengers.acceptLinkToken(PROVIDER, token, person);
      if (!result.ok) {
        return this.reply(
          message,
          result.reason === 'taken' ? TELEGRAM_TEXTS.tokenTaken : TELEGRAM_TEXTS.tokenInvalid,
        );
      }
      return result.alreadyVerified
        ? this.reply(message, TELEGRAM_TEXTS.alreadyLinked, NO_KEYBOARD)
        : this.reply(message, TELEGRAM_TEXTS.askPhone, PHONE_KEYBOARD);
    }

    const account = await this.messengers.findByExternal(PROVIDER, person.externalId);
    if (!account) return this.reply(message, TELEGRAM_TEXTS.notLinked(this.profileUrl));
    await this.messengers.refreshUsername(account, person.username);

    if (!account.phoneVerifiedAt)
      return this.reply(message, TELEGRAM_TEXTS.askPhone, PHONE_KEYBOARD);
    if (!account.notificationsEnabled) {
      await this.messengers.setNotificationsFor(account, true);
      return this.reply(message, TELEGRAM_TEXTS.resumed);
    }
    return this.reply(message, TELEGRAM_TEXTS.alreadyLinked);
  }

  private async onStop(message: TelegramMessage): Promise<void> {
    const account = await this.messengers.findByExternal(
      PROVIDER,
      this.personOf(message).externalId,
    );
    if (!account) return this.reply(message, TELEGRAM_TEXTS.notLinked(this.profileUrl));
    await this.messengers.setNotificationsFor(account, false);
    return this.reply(message, TELEGRAM_TEXTS.stopped);
  }

  /** Будь-який інший текст: поки немає телефону, бот просить його знову, це не опція. */
  private async onOther(message: TelegramMessage): Promise<void> {
    const account = await this.messengers.findByExternal(
      PROVIDER,
      this.personOf(message).externalId,
    );
    if (!account) return this.reply(message, TELEGRAM_TEXTS.notLinked(this.profileUrl));
    if (!account.phoneVerifiedAt)
      return this.reply(message, TELEGRAM_TEXTS.needPhone, PHONE_KEYBOARD);
    return this.reply(message, TELEGRAM_TEXTS.idle);
  }

  // ---- Номер телефону ----

  private async onContact(message: TelegramMessage): Promise<void> {
    const person = this.personOf(message);
    const contact = message.contact;
    if (!contact) return;

    const account = await this.messengers.findByExternal(PROVIDER, person.externalId);
    if (!account) return this.reply(message, TELEGRAM_TEXTS.notLinked(this.profileUrl));

    // Кнопка надсилає власний контакт людини. Пересланий або вибраний вручну контакт має інший
    // (або жодного) `user_id`: він нічого не доводить про цю людину, тому відхиляється.
    if (String(contact.user_id ?? '') !== person.externalId) {
      return this.reply(message, TELEGRAM_TEXTS.notYourNumber, PHONE_KEYBOARD);
    }

    await this.messengers.refreshUsername(account, person.username);
    await this.messengers.confirmPhone(account, contact.phone_number);
    return this.reply(message, TELEGRAM_TEXTS.done, NO_KEYBOARD);
  }

  // ---- допоміжні ----

  private personOf(message: TelegramMessage): MessengerPerson {
    return {
      externalId: String(message.from?.id ?? ''),
      chatId: String(message.chat.id),
      username: message.from?.username ?? null,
    };
  }

  /** Відповідає в тому самому чаті. Невдала відповідь лише логується: саме оновлення вже оброблено. */
  private async reply(
    message: TelegramMessage,
    text: string,
    markup?: TelegramReplyMarkup,
  ): Promise<void> {
    try {
      await this.api.sendMessage(String(message.chat.id), text, markup);
    } catch (error) {
      this.logger.warn(`Could not answer in Telegram: ${(error as Error).message}`);
    }
  }
}
