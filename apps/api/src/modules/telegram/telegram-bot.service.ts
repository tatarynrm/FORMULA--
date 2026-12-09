import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { Env } from '../../config/env.js';
import type { MessengerPerson } from '../messengers/messenger.types.js';
import { MessengersService } from '../messengers/messengers.service.js';
import { AccessService } from '../access/access.service.js';
import { TelegramApi } from './telegram.api.js';
import { TelegramBusinessService } from './telegram-business.service.js';
import { SHARE_PHONE_BUTTON, TELEGRAM_TEXTS } from './telegram.texts.js';
import type {
  TelegramCallbackQuery,
  TelegramInlineButton,
  TelegramMessage,
  TelegramReplyMarkup,
  TelegramUpdate,
} from './telegram.types.js';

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
  private readonly webUrl: string;
  private readonly profileUrl: string;

  constructor(
    private readonly api: TelegramApi,
    private readonly messengers: MessengersService,
    private readonly business: TelegramBusinessService,
    private readonly access: AccessService,
    config: ConfigService<Env, true>,
  ) {
    this.webUrl = (
      config.get('WEB_URL', { infer: true }) ??
      config.get('CORS_ORIGINS', { infer: true })[0] ??
      ''
    )
      // Environment files occasionally contain an escaped colon (`http\://`),
      // which Telegram rejects in inline-keyboard URLs.
      .replace(/\\:/g, ':')
      .replace(/\/$/, '');
    this.profileUrl = `${this.webUrl}/cabinet/profile`;
  }

  async handleUpdate(update: TelegramUpdate): Promise<void> {
    try {
      await this.process(update);
    } catch (error) {
      this.logger.warn(`Dropped a Telegram update: ${(error as Error).message}`);
    }
  }

  private async process(update: TelegramUpdate): Promise<void> {
    if (update.callback_query) return this.onCallback(update.callback_query);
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
        case 'catalog':
          return this.showCatalog(message);
        case 'about':
          return this.showGuestMenu(
            message,
            'Formula — освітня платформа для студентів-медиків. Складні дисципліни пояснюємо структуровано й доступно.',
          );
        case 'manager':
          return this.beginLead(message, null);
        case 'courses':
        case 'profile':
          return this.showLinkedMenu(message);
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
    if (!account) return this.showGuestMenu(message);
    await this.messengers.refreshUsername(account, person.username);

    if (!account.phoneVerifiedAt)
      return this.reply(message, TELEGRAM_TEXTS.askPhone, PHONE_KEYBOARD);
    if (!account.notificationsEnabled) {
      await this.messengers.setNotificationsFor(account, true);
      return this.reply(message, TELEGRAM_TEXTS.resumed);
    }
    return this.showLinkedMenu(message);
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
    if (!account) {
      const submitted = await this.business.submitDraft(
        String(message.from?.id ?? ''),
        message.text ?? '',
      );
      if (submitted)
        return this.reply(
          message,
          'Дякуємо! Заявку передано менеджеру Formula. Відповідь надійде сюди.',
        );
      return this.showGuestMenu(
        message,
        'Скористайтеся кнопками нижче, щоб переглянути курси або написати менеджеру.',
      );
    }
    if (!account.phoneVerifiedAt)
      return this.reply(message, TELEGRAM_TEXTS.needPhone, PHONE_KEYBOARD);
    return this.showLinkedMenu(message);
  }

  private async onCallback(query: TelegramCallbackQuery): Promise<void> {
    await this.api.answerCallbackQuery(query.id).catch(() => undefined);
    const message = query.message;
    if (!message || message.chat.type !== 'private') return;
    const data = query.data ?? '';
    if (data === 'guest:home') return this.showGuestMenu(message);
    if (data === 'guest:catalog') return this.showCatalog(message);
    if (data === 'guest:about')
      return this.showGuestMenu(
        message,
        'Formula — освітня платформа для студентів-медиків. Складні дисципліни пояснюємо структуровано й доступно.',
      );
    if (data === 'guest:lead') return this.beginLead(message, null);
    if (data.startsWith('guest:course:')) {
      const id = data.slice('guest:course:'.length);
      const course = await this.business.getPublicCourse(id).catch(() => null);
      if (!course)
        return this.showCatalog(message, 'Цей курс уже недоступний. Ось актуальний каталог:');
      const keyboard: TelegramReplyMarkup = {
        inline_keyboard: [
          [{ text: 'Дізнатися умови / залишити заявку', callback_data: `guest:lead:${course.id}` }],
          ...(course.platformUrl ? [[{ text: 'Сторінка навчання', url: course.platformUrl }]] : []),
          ...(course.chatUrl ? [[{ text: 'Навчальний чат', url: course.chatUrl }]] : []),
          [
            { text: '← Каталог', callback_data: 'guest:catalog' },
            { text: 'Головне меню', callback_data: 'guest:home' },
          ],
        ],
      };
      return this.reply(message, TelegramBusinessService.courseDescription(course), keyboard);
    }
    if (data.startsWith('guest:lead:'))
      return this.beginLead(message, data.slice('guest:lead:'.length));
    if (data === 'client:catalog') return this.showCatalog(message);
    if (data === 'client:profile') return this.showLinkedMenu(message);
    return this.showGuestMenu(message, 'Кнопка застаріла. Оберіть дію з меню.');
  }

  private async showCatalog(message: TelegramMessage, intro?: string): Promise<void> {
    const courses = await this.business.listPublicCourses();
    if (!courses.length) {
      return this.showGuestMenu(
        message,
        intro ?? 'Каталог скоро з’явиться. Напишіть менеджеру, і ми підкажемо про навчання.',
      );
    }
    const rows: TelegramInlineButton[][] = courses
      .slice(0, 40)
      .map((course) => [
        { text: course.title.slice(0, 60), callback_data: `guest:course:${course.id}` },
      ]);
    rows.push([{ text: 'Зв’язатися з менеджером', callback_data: 'guest:lead' }]);
    rows.push([{ text: 'Головне меню', callback_data: 'guest:home' }]);
    return this.reply(message, intro ?? 'Оберіть курс. Вартість обговорить менеджер особисто.', {
      inline_keyboard: rows,
    });
  }

  private async showGuestMenu(message: TelegramMessage, intro?: string): Promise<void> {
    return this.reply(
      message,
      intro ??
        'Вітаємо у Formula!\n\nНавчальний простір для студентів-медиків: курси, матеріали й підтримка команди.',
      {
        inline_keyboard: [
          [{ text: 'Каталог курсів', callback_data: 'guest:catalog' }],
          [{ text: 'Про Formula', callback_data: 'guest:about' }],
          [{ text: 'Зв’язатися з менеджером', callback_data: 'guest:lead' }],
          [{ text: 'Вже навчаєтесь? Підключити акаунт', url: this.profileUrl }],
        ],
      },
    );
  }

  private async showLinkedMenu(message: TelegramMessage): Promise<void> {
    const account = await this.messengers.findByExternal(PROVIDER, String(message.from?.id ?? ''));
    if (!account) return this.showGuestMenu(message);
    if (!account.phoneVerifiedAt)
      return this.reply(message, TELEGRAM_TEXTS.askPhone, PHONE_KEYBOARD);
    const admin = await this.access.getContext(account.userId);
    const rows: TelegramInlineButton[][] =
      admin?.role === 'admin'
        ? [
            [
              {
                text: 'Відкрити адмінпанель',
                url: `${this.webUrl}/admin`,
              },
            ],
          ]
        : [
            [{ text: 'Кабінет і навчальні матеріали', url: `${this.webUrl}/cabinet` }],
            [{ text: 'Сповіщення', url: `${this.webUrl}/cabinet/notifications` }],
            [{ text: 'Підтримка', url: `${this.webUrl}/cabinet/support` }],
            [{ text: 'Мій профіль', url: this.profileUrl }],
          ];
    rows.push([{ text: 'Каталог курсів', callback_data: 'client:catalog' }]);
    return this.reply(
      message,
      `Вітаю, ${message.from?.first_name ?? ''}! Telegram підключено до Formula. Оберіть, куди перейти:`,
      { inline_keyboard: rows },
    );
  }

  private async beginLead(message: TelegramMessage, courseId: string | null): Promise<void> {
    const user = message.from;
    if (!user) return;
    await this.business.beginLead({
      telegramUserId: String(user.id),
      chatId: String(message.chat.id),
      telegramName: [user.first_name].filter(Boolean).join(' '),
      telegramUsername: user.username ?? null,
      courseId,
    });
    return this.reply(
      message,
      'Напишіть одним повідомленням, що вас цікавить. Ми передамо його менеджеру й відповімо сюди.',
      {
        inline_keyboard: [[{ text: 'Скасувати', callback_data: 'guest:home' }]],
      },
    );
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
