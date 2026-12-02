import { createReadStream, type ReadStream } from 'node:fs';
import { mkdir, open, rename, stat, unlink } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';

import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { Env } from '../../config/env.js';
import { AdmToolsObjectStore } from './adm-tools-object-store.js';
import { type DownloadOptions, S3ObjectStore } from './s3-object-store.js';

/**
 * Де файли фізично лежать: тека на цьому сервері (`STORAGE_DRIVER=local`) або S3-сумісний
 * bucket (`s3`). Усе йде через цей клас, тож контролерам і сервісам байдуже, який саме. Завантаження
 * завжди спершу потрапляють у локальну тимчасову теку, де їх перевіряють.
 */
@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private readonly root: string;
  private readonly siteMediaRoot: string;
  private readonly remoteStore: S3ObjectStore | AdmToolsObjectStore | null;

  constructor(config: ConfigService<Env, true>) {
    this.root = resolve(config.get('STORAGE_DIR', { infer: true }));
    this.siteMediaRoot = resolve(config.get('SITE_MEDIA_DIR', { infer: true }));
    const driver = config.get('STORAGE_DRIVER', { infer: true });
    this.remoteStore =
      driver === 's3'
        ? new S3ObjectStore({
            endpoint: config.get('S3_ENDPOINT', { infer: true }),
            region: config.get('S3_REGION', { infer: true }),
            // `validateEnv` не дасть api стартувати без цих трьох.
            bucket: config.get('S3_BUCKET', { infer: true }) as string,
            accessKeyId: config.get('S3_ACCESS_KEY_ID', { infer: true }) as string,
            secretAccessKey: config.get('S3_SECRET_ACCESS_KEY', { infer: true }) as string,
            forcePathStyle: config.get('S3_FORCE_PATH_STYLE', { infer: true }),
          })
        : driver === 'adm'
          ? new AdmToolsObjectStore({
              host: config.get('ADM_STORAGE_HOST', { infer: true }) as string,
              username: config.get('ADM_STORAGE_USER', { infer: true }) as string,
              password: config.get('ADM_STORAGE_PASSWORD', { infer: true }) as string,
            })
          : null;
  }

  /** Під час старту повідомляє, чи відповідає bucket. Api працює в будь-якому разі: від нього залежать лише файли. */
  onModuleInit(): void {
    if (!this.remoteStore) {
      this.logger.log(`File storage: local folder ${this.root}`);
      return;
    }
    this.remoteStore.check().then(
      () => this.logger.log(`File storage: ${driverName(this.remoteStore)} is reachable`),
      (error: Error) =>
        this.logger.error(
          `File storage: the remote store does not answer (${error.name}: ${error.message}). ` +
            'Check the storage environment settings; uploads and downloads will fail.',
        ),
    );
  }

  /** Тека для файлів, які ще завантажуються. */
  get tempDir(): string {
    // Upload bytes only stage briefly in container temp storage; persistent STORAGE_DIR is never used for uploads.
    return resolve(tmpdir(), 'formula-api-uploads');
  }

  async ensureTempDir(): Promise<string> {
    await mkdir(this.tempDir, { recursive: true });
    return this.tempDir;
  }

  /** Переносить завантажений тимчасовий файл на його остаточне місце під `storageKey`. */
  async commit(tempPath: string, storageKey: string, contentType: string): Promise<void> {
    if (this.remoteStore) {
      await this.remoteStore.put(tempPath, storageKey, contentType);
      await this.removeTemp(tempPath);
      return;
    }
    const target = this.resolveKey(storageKey);
    await mkdir(dirname(target), { recursive: true });
    await rename(tempPath, target);
  }

  /**
   * Тимчасове посилання прямо на файл або `null`, коли api має віддавати байти сам
   * (локальне сховище). Викликати лише після перевірки права людини на файл.
   */
  signedUrl(storageKey: string, options: DownloadOptions): Promise<string | null> {
    return this.remoteStore
      ? this.remoteStore.signedUrl(storageKey, options)
      : Promise.resolve(null);
  }

  /** Лише локальне сховище (з S3 браузер читає з bucket, див. `signedUrl`). */
  async size(storageKey: string): Promise<number> {
    if (this.remoteStore) return this.remoteStore.size(storageKey);
    return (await stat(this.resolveKey(storageKey))).size;
  }

  /** Лише локальне сховище. */
  read(storageKey: string, range?: { start: number; end: number }): ReadStream {
    if (this.remoteStore) throw new Error('Remote files must be served with a temporary URL');
    return createReadStream(this.resolveKey(storageKey), range);
  }

  /** Читає перші байти збереженого чи тимчасового файлу (для перевірки magic number). */
  async readHead(path: string, length = 16): Promise<Buffer> {
    const handle = await open(path, 'r');
    try {
      const buffer = Buffer.alloc(length);
      const { bytesRead } = await handle.read(buffer, 0, length, 0);
      return buffer.subarray(0, bytesRead);
    } finally {
      await handle.close();
    }
  }

  async removeTemp(tempPath: string): Promise<void> {
    await unlink(tempPath).catch(() => undefined);
  }

  /** Best effort: залишений файл нешкідливий, а `files:cleanup` знайде його пізніше. */
  async remove(storageKey: string): Promise<void> {
    if (this.remoteStore) {
      await this.remoteStore
        .remove(storageKey)
        .catch((error: Error) =>
          this.logger.warn(`Could not delete ${storageKey} from remote storage: ${error.message}`),
        );
      return;
    }
    await unlink(this.resolveKey(storageKey)).catch(() => undefined);
  }

  /** Ключі приходять із бази, але шлях, що виходить за корінь, усе одно відхиляється. */
  private resolveKey(storageKey: string): string {
    const siteMedia = this.isSiteMediaKey(storageKey);
    const root = siteMedia ? this.siteMediaRoot : this.root;
    const relativeKey = siteMedia ? storageKey.slice('site-media/'.length) : storageKey;
    const target = resolve(root, relativeKey);
    if (target !== root && !target.startsWith(root + sep)) {
      throw new Error('Invalid storage key');
    }
    return target;
  }

  private isSiteMediaKey(storageKey: string): boolean {
    return storageKey.startsWith('site-media/');
  }
}

function driverName(store: S3ObjectStore | AdmToolsObjectStore | null): string {
  return store instanceof AdmToolsObjectStore ? 'ADM.Tools CDN storage' : 'S3 storage';
}
