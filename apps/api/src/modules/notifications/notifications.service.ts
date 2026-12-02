import type {
  NotificationBroadcast,
  NotificationItem,
  NotificationSummary,
  NotificationType,
} from '@formula/shared';
import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';

import { PaginatedResult } from '../../common/paginated-result.js';
import { AccessService } from '../access/access.service.js';
import { MailService } from '../mail/mail.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import type { SendBroadcastDto } from './dto/notifications.dto.js';
import { NOTIFICATION_CHANNELS, type NotificationChannel } from './notification-channels.js';
import { NotificationsRepository } from './notifications.repository.js';

export interface NotifyInput {
  type: NotificationType;
  title: string;
  body?: string;
  /** Шлях усередині сайту. */
  link?: string | null;
  data?: Record<string, unknown>;
  /**
   * Назва поля в `data`: поки є непрочитане сповіщення того ж типу з таким самим значенням,
   * воно оновлюється, а не додається нове (один запис у дзвіночку на чат, а не на повідомлення).
   */
  coalesceBy?: string;
}

/**
 * Пише сповіщення й передає їх кожному каналу (сьогодні це дзвіночок, згодом Telegram і email).
 * Запис ніколи не кидає помилку: невдале сповіщення не повинно ламати дію, яка його спричинила.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly repository: NotificationsRepository,
    private readonly access: AccessService,
    private readonly realtime: RealtimeService,
    @Inject(NOTIFICATION_CHANNELS) private readonly channels: NotificationChannel[],
    private readonly mail: MailService,
  ) {}

  async notify(userId: string, input: NotifyInput): Promise<NotificationItem | null> {
    try {
      const data = input.data ?? {};
      const insert = {
        type: input.type,
        title: input.title,
        body: input.body ?? '',
        link: input.link ?? null,
        data,
      };

      const coalesceValue = input.coalesceBy ? data[input.coalesceBy] : undefined;
      const existing =
        input.coalesceBy && typeof coalesceValue === 'string'
          ? await this.repository.findUnreadByData(
              userId,
              input.type,
              input.coalesceBy,
              coalesceValue,
            )
          : null;
      const notification = existing
        ? await this.repository.bump(existing.id, insert)
        : await this.repository.insert(userId, insert);

      for (const channel of this.channels) {
        await channel.deliver(userId, notification).catch((error: Error) => {
          this.logger.warn(`Channel ${channel.name} failed: ${error.message}`);
        });
      }
      return notification;
    } catch (error) {
      this.logger.warn(`Could not notify ${userId}: ${(error as Error).message}`);
      return null;
    }
  }

  /** Сповіщає кожного адміна, якому доступна секція (команда відгуків, команда підтримки). */
  async notifySection(sectionKey: string, input: NotifyInput): Promise<void> {
    try {
      const userIds = await this.access.listUserIdsWithSection(sectionKey);
      for (const userId of userIds) await this.notify(userId, input);
    } catch (error) {
      this.logger.warn(`Could not notify section ${sectionKey}: ${(error as Error).message}`);
    }
  }

  // ---- Читання ----

  async list(
    userId: string,
    query: { page: number; limit: number; unread?: boolean },
  ): Promise<PaginatedResult<NotificationItem>> {
    const { items, total } = await this.repository.listByUser(userId, {
      page: query.page,
      limit: query.limit,
      unreadOnly: query.unread === true,
    });
    return new PaginatedResult(items, total, query.page, query.limit);
  }

  async summary(userId: string): Promise<NotificationSummary> {
    const context = await this.access.getContext(userId);
    const isSupport = this.access.canUseSection(context, 'support');
    const [unread, pendingReviews, unreadChats, chatUnread, pendingTestimonials] =
      await Promise.all([
        this.repository.countUnread(userId),
        this.access.canUseSection(context, 'reviews')
          ? this.repository.countPendingReviews()
          : null,
        isSupport ? this.repository.countUnreadChats() : null,
        // Лічильник у меню: команда бачить, що написали студенти, студент бачить, що відповіла команда.
        isSupport
          ? this.repository.countUnreadChatMessages('student')
          : context?.role === 'student'
            ? this.repository.countUnreadChatMessages('support', userId)
            : null,
        this.access.canUseSection(context, 'testimonials')
          ? this.repository.countPendingTestimonials()
          : null,
      ]);
    return { unread, pendingReviews, unreadChats, chatUnread, pendingTestimonials };
  }

  async markRead(userId: string, id: string): Promise<NotificationItem> {
    const notification = await this.repository.markRead(userId, id);
    if (!notification) throw new NotFoundException('Notification not found');
    await this.publishUnread(userId);
    return notification;
  }

  async markAllRead(userId: string): Promise<{ unread: number }> {
    await this.repository.markAllRead(userId);
    this.realtime.publishToUser(userId, { type: 'notifications.read', unread: 0 });
    return { unread: 0 };
  }

  /** Викликається, коли користувач побачив сам об'єкт (відкрив чат): його сповіщення теж стають прочитаними. */
  async markReadByType(
    userId: string,
    type: NotificationType,
    filter?: { key: string; value: string },
  ): Promise<void> {
    try {
      if ((await this.repository.markReadByType(userId, type, filter)) > 0) {
        await this.publishUnread(userId);
      }
    } catch (error) {
      this.logger.warn(`Could not mark ${type} read for ${userId}: ${(error as Error).message}`);
    }
  }

  // ---- Новини (розсилка від адміна) ----

  async broadcast(senderId: string, dto: SendBroadcastDto): Promise<NotificationBroadcast> {
    const insert = {
      type: 'news' as const,
      title: dto.title,
      body: dto.body,
      link: dto.link ?? null,
      data: {},
    };
    const recipients = await this.repository.insertForStudents(insert);
    const broadcast = await this.repository.insertBroadcast({
      title: dto.title,
      body: dto.body,
      link: dto.link ?? null,
      sentBy: senderId,
      recipients,
    });
    // Кожна відкрита вкладка студента перезавантажує свій дзвіночок, а лист іде у фоні.
    this.realtime.publishToChannel('students', { type: 'notifications.refresh' });
    this.mail.sendNews({ title: dto.title, body: dto.body, link: dto.link ?? null });
    return broadcast;
  }

  async listBroadcasts(
    page: number,
    limit: number,
  ): Promise<PaginatedResult<NotificationBroadcast>> {
    const { items, total } = await this.repository.listBroadcasts(page, limit);
    return new PaginatedResult(items, total, page, limit);
  }

  private async publishUnread(userId: string): Promise<void> {
    const unread = await this.repository.countUnread(userId);
    this.realtime.publishToUser(userId, { type: 'notifications.read', unread });
  }
}
