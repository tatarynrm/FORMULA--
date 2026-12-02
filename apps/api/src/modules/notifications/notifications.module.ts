import { Global, Module } from '@nestjs/common';

import { AccessModule } from '../access/access.module.js';
import { MessengerChannel } from '../messengers/messenger.channel.js';
import { MessengersModule } from '../messengers/messengers.module.js';
import { InAppChannel, NOTIFICATION_CHANNELS } from './notification-channels.js';
import { NewsAdminController, NotificationsController } from './notifications.controller.js';
import { NotificationsRepository } from './notifications.repository.js';
import { NotificationsService } from './notifications.service.js';

/**
 * Глобальний: attempts, catalog і chat сповіщають без імпорту модуля. Новий канал (Telegram,
 * email) це ще один provider у списку `NOTIFICATION_CHANNELS`.
 */
@Global()
@Module({
  imports: [AccessModule, MessengersModule],
  controllers: [NotificationsController, NewsAdminController],
  providers: [
    NotificationsRepository,
    InAppChannel,
    {
      provide: NOTIFICATION_CHANNELS,
      useFactory: (inApp: InAppChannel, messengers: MessengerChannel) => [inApp, messengers],
      inject: [InAppChannel, MessengerChannel],
    },
    NotificationsService,
  ],
  exports: [NotificationsService],
})
export class NotificationsModule {}
