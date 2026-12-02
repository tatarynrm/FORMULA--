import { timingSafeEqual } from 'node:crypto';

import { Body, Controller, Headers, HttpCode, NotFoundException, Post } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';

import { TelegramBotService } from './telegram-bot.service.js';
import { TelegramUpdatesService } from './telegram-updates.service.js';
import type { TelegramUpdate } from './telegram.types.js';

function sameSecret(received: string | undefined, expected: string): boolean {
  const a = Buffer.from(received ?? '');
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Куди Telegram доставляє оновлення в режимі webhook. Закритий (404), якщо бот не в режимі
 * webhook, і кожен виклик має містити secret, який передали Telegram під час встановлення webhook.
 * Відповідає одразу, а оновлення обробляє у фоні, як цього чекає Telegram.
 */
@ApiExcludeController()
@SkipThrottle()
@Controller('messengers/telegram/webhook')
export class TelegramWebhookController {
  constructor(
    private readonly updates: TelegramUpdatesService,
    private readonly bot: TelegramBotService,
  ) {}

  @Post()
  @HttpCode(200)
  receive(
    @Headers('x-telegram-bot-api-secret-token') secret: string | undefined,
    @Body() update: TelegramUpdate,
  ): null {
    const expected = this.updates.webhookSecret;
    if (expected === null || !sameSecret(secret, expected)) throw new NotFoundException();
    void this.bot.handleUpdate(update);
    return null;
  }
}
