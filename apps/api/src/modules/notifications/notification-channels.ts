import type { NotificationItem } from '@formula/shared';
import { Injectable } from '@nestjs/common';

import { RealtimeService } from '../realtime/realtime.service.js';
import { NotificationsRepository } from './notifications.repository.js';

/**
 * Спосіб передати збережене сповіщення користувачу. Дзвіночок на сайті перший; Telegram
 * і email будуть класами на кшталт цього (з власними налаштуваннями користувача), зареєстрованими під
 * `NOTIFICATION_CHANNELS`. Канал ніколи не має кидати помилку: сповіщення вже збережене.
 */
export interface NotificationChannel {
  readonly name: string;
  deliver(userId: string, notification: NotificationItem): Promise<void>;
}

export const NOTIFICATION_CHANNELS = Symbol('NOTIFICATION_CHANNELS');

/** Дзвіночок: надсилає сповіщення (з новою кількістю непрочитаних) у відкриті вкладки користувача. */
@Injectable()
export class InAppChannel implements NotificationChannel {
  readonly name = 'in_app';

  constructor(
    private readonly realtime: RealtimeService,
    private readonly repository: NotificationsRepository,
  ) {}

  async deliver(userId: string, notification: NotificationItem): Promise<void> {
    const unread = await this.repository.countUnread(userId);
    this.realtime.publishToUser(userId, { type: 'notification', notification, unread });
  }
}
