import { Module } from '@nestjs/common';

import { MessengersModule } from '../messengers/messengers.module.js';
import { TelegramBotService } from './telegram-bot.service.js';
import { TelegramUpdatesService } from './telegram-updates.service.js';
import { TelegramWebhookController } from './telegram-webhook.controller.js';
import { TelegramApi } from './telegram.api.js';
import { TelegramProvider } from './telegram.provider.js';

/**
 * Telegram-бот "Formula". Реєструється як provider месенджера; без `TELEGRAM_BOT_TOKEN`
 * він неактивний, а профіль показує, що бота ще не налаштовано.
 */
@Module({
  imports: [MessengersModule],
  controllers: [TelegramWebhookController],
  providers: [TelegramApi, TelegramProvider, TelegramBotService, TelegramUpdatesService],
})
export class TelegramModule {}
