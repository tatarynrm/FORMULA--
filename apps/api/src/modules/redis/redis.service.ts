import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from 'ioredis';

import type { Env } from '../../config/env.js';

/**
 * Одне з'єднання з Redis на весь api. У розробці Redis необов'язковий: якщо `REDIS_URL` не заданий
 * або сервер не працює, `client` дорівнює `null`, а функції, що на ньому тримаються, переходять на
 * PostgreSQL (повільніше, але коректно). Через відсутність Redis ніщо не має кидати помилку.
 */
@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly connection: Redis | null;
  private ready = false;

  constructor(config: ConfigService<Env, true>) {
    const url = config.get('REDIS_URL', { infer: true });
    if (!url) {
      this.connection = null;
      this.logger.warn('REDIS_URL is not set: online tracking runs on PostgreSQL only');
      return;
    }

    this.connection = new Redis(url, {
      lazyConnect: true,
      // Поки Redis недоступний, команда має падати швидко, а не стояти в черзі вічно.
      enableOfflineQueue: false,
      maxRetriesPerRequest: 1,
      retryStrategy: (attempt: number) => Math.min(attempt * 500, 10_000),
    });
    this.connection.on('ready', () => {
      this.ready = true;
      this.logger.log(`Redis: ${new URL(url).host}`);
    });
    this.connection.on('end', () => {
      this.ready = false;
    });
    this.connection.on('error', (error: Error) => {
      if (this.ready) this.logger.warn(`Redis error: ${error.message}`);
      this.ready = false;
    });
    this.connection.connect().catch((error: Error) => {
      this.logger.warn(`Redis is unavailable (${error.message}); falling back to PostgreSQL`);
    });
  }

  /** З'єднання, коли воно придатне до роботи, інакше `null` (тоді викликачі беруть свій fallback). */
  get client(): Redis | null {
    return this.connection && this.ready ? this.connection : null;
  }

  /**
   * Друге з'єднання для Pub/Sub: підписане з'єднання не може виконувати інші команди. Викликач
   * підписується на кожен `ready` (ioredis перепідключається сам). `null`, якщо Redis не налаштовано.
   */
  createSubscriber(): Redis | null {
    if (!this.connection) return null;
    const subscriber = this.connection.duplicate();
    subscriber.on('error', (error: Error) => {
      this.logger.warn(`Redis subscriber error: ${error.message}`);
    });
    subscriber.connect().catch(() => undefined);
    return subscriber;
  }

  async onModuleDestroy(): Promise<void> {
    await this.connection?.quit().catch(() => undefined);
  }
}
