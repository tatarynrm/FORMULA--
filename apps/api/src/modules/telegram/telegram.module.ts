import { Module } from '@nestjs/common';

import { AccessModule } from '../access/access.module.js';
import { MessengersModule } from '../messengers/messengers.module.js';
import { TelegramBotService } from './telegram-bot.service.js';
import {
  TelegramCoursesAdminController,
  TelegramLeadsAdminController,
  TelegramPublicController,
} from './telegram-business.controller.js';
import { TelegramBusinessRepository } from './telegram-business.repository.js';
import { TelegramBusinessService } from './telegram-business.service.js';
import { TelegramUpdatesService } from './telegram-updates.service.js';
import { TelegramWebhookController } from './telegram-webhook.controller.js';
import { TelegramApi } from './telegram.api.js';
import { TelegramProvider } from './telegram.provider.js';

/**
 * Telegram-бот "Formula". Реєструється як provider месенджера; без `TELEGRAM_BOT_TOKEN`
 * він неактивний, а профіль показує, що бота ще не налаштовано.
 */
@Module({
  imports: [AccessModule, MessengersModule],
  controllers: [
    TelegramWebhookController,
    TelegramPublicController,
    TelegramCoursesAdminController,
    TelegramLeadsAdminController,
  ],
  providers: [
    TelegramApi,
    TelegramProvider,
    TelegramBotService,
    TelegramUpdatesService,
    TelegramBusinessRepository,
    TelegramBusinessService,
  ],
})
export class TelegramModule {}
