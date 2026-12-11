import { createHash } from 'node:crypto';

import type { VideoStatus, VideoUploadTicket } from '@formula/shared';
import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { Env } from '../../config/env.js';

/** Що віддає Bunny про відео (беремо лише потрібні поля). */
export interface BunnyVideo {
  guid: string;
  /** 0 створено, 1 завантажено, 2 обробка, 3 перекодування, 4 готово, 5 помилка, 6 завантаження не вдалось. */
  status: number;
  /** Тривалість, секунди. */
  length: number;
  storageSize: number;
  encodeProgress: number;
}

/** Стан відео в наших термінах. */
export interface VideoState {
  status: VideoStatus;
  progress: number | null;
  durationSeconds: number | null;
  sizeBytes: number | null;
}

const REQUEST_TIMEOUT_MS = 15_000;
/** Довгі лекції на повільному інтернеті можуть вантажитися годинами. */
export const UPLOAD_LINK_SECONDS = 24 * 60 * 60;
/** Скільки діє підписане посилання на плеєр (довга лекція плюс перерва). */
export const PLAYER_LINK_SECONDS = 4 * 60 * 60;

export const sha256Hex = (text: string): string => createHash('sha256').update(text).digest('hex');

/** Підпис прямого (TUS) завантаження: SHA256(id бібліотеки + ключ api + час дії + id відео). */
export function uploadSignature(
  libraryId: string,
  apiKey: string,
  expiresAt: number,
  videoId: string,
): string {
  return sha256Hex(`${libraryId}${apiKey}${expiresAt}${videoId}`);
}

/** Токен для посилання на плеєр: SHA256(ключ токенів + id відео + час дії). */
export function playerToken(tokenKey: string, videoId: string, expiresAt: number): string {
  return sha256Hex(`${tokenKey}${videoId}${expiresAt}`);
}

/** Числовий статус Bunny перетворюємо на стани для адмінки. */
export function toVideoState(video: BunnyVideo): VideoState {
  const status: VideoStatus =
    video.status === 0
      ? 'uploading'
      : video.status === 4 || video.status === 8
        ? 'ready'
        : video.status === 5 || video.status === 6
          ? 'failed'
          : 'processing';

  return {
    status,
    progress:
      status === 'ready'
        ? 100
        : status === 'processing'
          ? Math.min(100, Math.max(0, Math.round(video.encodeProgress)))
          : null,
    durationSeconds: video.length > 0 ? Math.round(video.length) : null,
    sizeBytes: video.storageSize > 0 ? video.storageSize : null,
  };
}

/**
 * Клієнт api Bunny Stream (https://docs.bunny.net/reference/video_getvideo). Поки не задані
 * три ключі BUNNY_STREAM_*, усе вимкнено. Ключ api з сервера нікуди не йде: браузер
 * отримує тільки підпис на одне відео й на кілька годин.
 */
@Injectable()
export class BunnyStreamClient {
  private readonly logger = new Logger(BunnyStreamClient.name);
  private readonly libraryId: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly tokenKey: string | undefined;
  private readonly apiUrl: string;
  private readonly embedUrl: string;

  constructor(config: ConfigService<Env, true>) {
    this.libraryId = config.get('BUNNY_STREAM_LIBRARY_ID', { infer: true });
    this.apiKey = config.get('BUNNY_STREAM_API_KEY', { infer: true });
    this.tokenKey = config.get('BUNNY_STREAM_TOKEN_KEY', { infer: true });
    this.apiUrl = config.get('BUNNY_STREAM_API_URL', { infer: true });
    this.embedUrl = config.get('BUNNY_STREAM_EMBED_URL', { infer: true });
  }

  /** Три ключі перевіряє validateEnv, тому вони або всі є, або жодного. */
  get enabled(): boolean {
    return Boolean(this.libraryId && this.apiKey && this.tokenKey);
  }

  /** Створює порожнє відео, сам файл браузер надішле потім (див. uploadTicket). */
  async createVideo(title: string): Promise<{ guid: string }> {
    const response = await this.call('POST', '/videos', { title });
    const body = (await response.json()) as { guid?: string };
    if (!body.guid) throw new BadGatewayException('Bunny Stream did not return a video id');
    return { guid: body.guid };
  }

  /** Відео, яким його бачить Bunny, або null, якщо там його вже нема. */
  async getVideo(guid: string): Promise<BunnyVideo | null> {
    const response = await this.call(
      'GET',
      `/videos/${encodeURIComponent(guid)}`,
      undefined,
      [404],
    );
    return response.status === 404 ? null : ((await response.json()) as BunnyVideo);
  }

  /** Якщо відео вже видалене, це теж нормально. */
  async deleteVideo(guid: string): Promise<void> {
    await this.call('DELETE', `/videos/${encodeURIComponent(guid)}`, undefined, [404]);
  }

  /** Дозволяє браузеру на обмежений час надіслати файл саме цього відео в Bunny. */
  uploadTicket(guid: string, now = Date.now()): VideoUploadTicket {
    const { libraryId, apiKey } = this.requireKeys();
    const expiresAt = Math.floor(now / 1000) + UPLOAD_LINK_SECONDS;
    return {
      endpoint: `${this.apiUrl}/tusupload`,
      libraryId,
      videoId: guid,
      signature: uploadSignature(libraryId, apiKey, expiresAt, guid),
      expiresAt,
    };
  }

  /** Підписане посилання на плеєр. Викликати тільки після перевірки, що людина має право на відео. */
  playerUrl(guid: string, now = Date.now()): { url: string; expiresAt: Date } {
    const { libraryId, tokenKey } = this.requireKeys();
    const expires = Math.floor(now / 1000) + PLAYER_LINK_SECONDS;
    const query = new URLSearchParams({
      token: playerToken(tokenKey, guid, expires),
      expires: String(expires),
      autoplay: 'false',
      preload: 'false',
      lang: 'uk',
      showSpeed: 'true',
      rememberPosition: 'true',
    });
    return {
      url: `${this.embedUrl}/embed/${libraryId}/${guid}?${query}`,
      expiresAt: new Date(expires * 1000),
    };
  }

  private requireKeys(): { libraryId: string; apiKey: string; tokenKey: string } {
    if (!this.libraryId || !this.apiKey || !this.tokenKey) {
      throw new ServiceUnavailableException('Video streaming is not set up (BUNNY_STREAM_*)');
    }
    return { libraryId: this.libraryId, apiKey: this.apiKey, tokenKey: this.tokenKey };
  }

  /** Один виклик api Bunny. Статуси з accepted повертаємо, а не кидаємо помилку. */
  private async call(
    method: 'GET' | 'POST' | 'DELETE',
    path: string,
    body?: unknown,
    accepted: number[] = [],
  ): Promise<Response> {
    const { libraryId, apiKey } = this.requireKeys();

    let response: Response;
    try {
      response = await fetch(`${this.apiUrl}/library/${libraryId}${path}`, {
        method,
        headers: {
          AccessKey: apiKey,
          Accept: 'application/json',
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      this.logger.warn(`Bunny Stream did not answer (${method} ${path}): ${(error as Error).name}`);
      throw new BadGatewayException('Bunny Stream does not answer, try again in a minute');
    }

    if (response.ok || accepted.includes(response.status)) return response;

    this.logger.error(
      `Bunny Stream refused ${method} ${path}: HTTP ${response.status}` +
        (response.status === 401 ? ' (check BUNNY_STREAM_API_KEY and the library id)' : ''),
    );
    throw new BadGatewayException(`Bunny Stream refused the request (HTTP ${response.status})`);
  }
}
