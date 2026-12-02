import { PRESENCE, type StudentPresenceHistory, type UserPresence } from '@formula/shared';
import { Injectable, Logger } from '@nestjs/common';

import { RedisService } from '../redis/redis.service.js';
import { PresenceRepository } from './presence.repository.js';

/** Ключ Redis із часом останнього запиту; спливає, коли користувач перестає бути "онлайн". */
const seenKey = (userId: string) => `presence:seen:${userId}`;
/** Sorted set користувачів, яких нещодавно бачили (score = час), щоб можна було перелічити тих, хто онлайн. */
const ONLINE_SET = 'presence:online';
/** Ключ Redis, який існує, поки останній запис у базу достатньо свіжий. */
const writtenKey = (userId: string) => `presence:written:${userId}`;

/** Запис у PostgreSQL на одного користувача не частіше за цей інтервал; усе між ними приймає Redis. */
const DB_WRITE_INTERVAL_SECONDS = 60;
const HISTORY_LIMIT = 60;

/**
 * Хто онлайн. Кожен автентифікований запит викликає `touch`: жива позначка йде в Redis з коротким
 * терміном дії (дешево, без диска), а раз на хвилину активність ще й пишеться в PostgreSQL,
 * звідки береться історія для адміна. Без Redis працює так само, лише на PostgreSQL,
 * з throttle в пам'яті для записів.
 */
@Injectable()
export class PresenceService {
  private readonly logger = new Logger(PresenceService.name);
  /** Резервний throttle, коли Redis недоступний: id користувача -> час останнього запису в базу. */
  private readonly lastWrite = new Map<string, number>();
  /** Резерв, коли Redis недоступний: користувачі, які вийшли після свого останнього запиту. */
  private readonly signedOut = new Set<string>();

  constructor(
    private readonly redis: RedisService,
    private readonly repository: PresenceRepository,
  ) {}

  /** Позначає користувача активним зараз. Ніколи не кидає помилку: облік не має ламати запит, до якого прив'язаний. */
  async touch(userId: string): Promise<void> {
    try {
      const client = this.redis.client;
      const now = Date.now();

      if (client) {
        const [, , written] = await Promise.all([
          client.set(seenKey(userId), String(now), 'EX', PRESENCE.ONLINE_WINDOW_SECONDS),
          client.zadd(ONLINE_SET, now, userId),
          // `NX` робить це атомарним правилом "перший за хвилину виграє", у тому числі між інстансами api.
          client.set(writtenKey(userId), '1', 'EX', DB_WRITE_INTERVAL_SECONDS, 'NX'),
        ]);
        if (written === 'OK') await this.repository.markSeen(userId);
        return;
      }

      this.signedOut.delete(userId);
      const previous = this.lastWrite.get(userId) ?? 0;
      if (now - previous >= DB_WRITE_INTERVAL_SECONDS * 1000) {
        this.lastWrite.set(userId, now);
        await this.repository.markSeen(userId);
      }
    } catch (error) {
      this.logger.warn(`Could not record presence: ${(error as Error).message}`);
    }
  }

  /** Користувач вийшов: він одразу офлайн, а сесія закривається саме в цей момент. */
  async leave(userId: string): Promise<void> {
    try {
      await this.repository.markSeen(userId);
      const client = this.redis.client;
      if (client) {
        await client.del(seenKey(userId), writtenKey(userId));
        await client.zrem(ONLINE_SET, userId);
      }
      this.lastWrite.delete(userId);
      this.signedOut.add(userId);
    } catch (error) {
      this.logger.warn(`Could not record sign-out: ${(error as Error).message}`);
    }
  }

  /** Прапорець онлайн і останній запит для кількох користувачів разом (один запит до Redis і один до SQL). */
  async getMany(userIds: string[]): Promise<Map<string, UserPresence>> {
    const result = new Map<string, UserPresence>();
    if (userIds.length === 0) return result;

    const stored = await this.repository.findLastSeen(userIds);
    const live = this.redis.client ? await this.readLive(userIds) : null;
    const threshold = Date.now() - PRESENCE.ONLINE_WINDOW_SECONDS * 1000;

    for (const userId of userIds) {
      const liveAt = live?.get(userId) ?? null;
      const storedAt = stored.get(userId)?.getTime() ?? null;
      const lastSeen = Math.max(liveAt ?? 0, storedAt ?? 0) || null;
      // З Redis вирішує жива позначка: вона спливає сама, а вихід її видаляє. Без Redis вирішує
      // збережений час, якщо користувач не вийшов після нього.
      const online = live
        ? liveAt !== null
        : storedAt !== null && storedAt > threshold && !this.signedOut.has(userId);
      result.set(userId, {
        online,
        lastSeenAt: lastSeen === null ? null : new Date(lastSeen).toISOString(),
      });
    }
    return result;
  }

  async getHistory(userId: string): Promise<StudentPresenceHistory> {
    const [presence, sessions, activeDaysLast30] = await Promise.all([
      this.getMany([userId]),
      this.repository.findSessions(userId, HISTORY_LIMIT),
      this.repository.countActiveDays(userId, 30),
    ]);
    const current = presence.get(userId) ?? { online: false, lastSeenAt: null };
    return { ...current, sessions, activeDaysLast30 };
  }

  /** Id усіх, хто зараз онлайн, або `null`, коли Redis недоступний (тоді викликач бере збережений час). */
  async listOnlineIds(): Promise<string[] | null> {
    const client = this.redis.client;
    if (!client) return null;
    try {
      const oldest = Date.now() - PRESENCE.ONLINE_WINDOW_SECONDS * 1000;
      await client.zremrangebyscore(ONLINE_SET, '-inf', String(oldest));
      return await client.zrange(ONLINE_SET, '0', '-1');
    } catch (error) {
      this.logger.warn(`Could not list online users: ${(error as Error).message}`);
      return null;
    }
  }

  /** Часи останнього запиту, що лежать у Redis, для користувачів, які там є. */
  private async readLive(userIds: string[]): Promise<Map<string, number>> {
    const client = this.redis.client;
    const result = new Map<string, number>();
    if (!client) return result;

    try {
      const values = await client.mget(userIds.map(seenKey));
      values.forEach((value: string | null, index: number) => {
        const at = Number(value);
        const userId = userIds[index];
        if (value && Number.isFinite(at) && userId) result.set(userId, at);
      });
    } catch (error) {
      this.logger.warn(`Could not read presence: ${(error as Error).message}`);
    }
    return result;
  }
}
