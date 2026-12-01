import { createReadStream, type ReadStream } from 'node:fs';
import { mkdir, open, rename, stat, unlink } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';

import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { Env } from '../../config/env.js';
import { type DownloadOptions, S3ObjectStore } from './s3-object-store.js';

/**
 * Where files physically live: a folder of this server (`STORAGE_DRIVER=local`) or an S3
 * compatible bucket (`s3`). Everything goes through this class, so controllers and services do not
 * care which. Uploads always arrive in a local temp folder first, where they are checked.
 */
@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private readonly root: string;
  private readonly bucket: S3ObjectStore | null;

  constructor(config: ConfigService<Env, true>) {
    this.root = resolve(config.get('STORAGE_DIR', { infer: true }));
    this.bucket =
      config.get('STORAGE_DRIVER', { infer: true }) === 's3'
        ? new S3ObjectStore({
            endpoint: config.get('S3_ENDPOINT', { infer: true }),
            region: config.get('S3_REGION', { infer: true }),
            // `validateEnv` refuses to start the api without these three.
            bucket: config.get('S3_BUCKET', { infer: true }) as string,
            accessKeyId: config.get('S3_ACCESS_KEY_ID', { infer: true }) as string,
            secretAccessKey: config.get('S3_SECRET_ACCESS_KEY', { infer: true }) as string,
            forcePathStyle: config.get('S3_FORCE_PATH_STYLE', { infer: true }),
          })
        : null;
  }

  /** Says at start-up whether the bucket answers. The api runs either way: only files depend on it. */
  onModuleInit(): void {
    if (!this.bucket) {
      this.logger.log(`File storage: local folder ${this.root}`);
      return;
    }
    this.bucket.check().then(
      () => this.logger.log('File storage: S3 bucket is reachable'),
      (error: Error) =>
        this.logger.error(
          `File storage: the S3 bucket does not answer (${error.name}: ${error.message}). ` +
            'Check the S3_* settings; uploads and downloads will fail.',
        ),
    );
  }

  /** Directory for files that are still being uploaded. */
  get tempDir(): string {
    return resolve(this.root, '.tmp');
  }

  async ensureTempDir(): Promise<string> {
    await mkdir(this.tempDir, { recursive: true });
    return this.tempDir;
  }

  /** Moves an uploaded temp file to its final place under `storageKey`. */
  async commit(tempPath: string, storageKey: string, contentType: string): Promise<void> {
    if (this.bucket) {
      await this.bucket.put(tempPath, storageKey, contentType);
      await this.removeTemp(tempPath);
      return;
    }
    const target = this.resolveKey(storageKey);
    await mkdir(dirname(target), { recursive: true });
    await rename(tempPath, target);
  }

  /**
   * A temporary link straight to the file, or `null` when the api has to send the bytes itself
   * (local storage). Call it only after the person's right to the file was checked.
   */
  signedUrl(storageKey: string, options: DownloadOptions): Promise<string | null> {
    return this.bucket ? this.bucket.signedUrl(storageKey, options) : Promise.resolve(null);
  }

  /** Local storage only (with S3 the browser reads from the bucket, see `signedUrl`). */
  async size(storageKey: string): Promise<number> {
    return (await stat(this.resolveKey(storageKey))).size;
  }

  /** Local storage only. */
  read(storageKey: string, range?: { start: number; end: number }): ReadStream {
    return createReadStream(this.resolveKey(storageKey), range);
  }

  /** Reads the first bytes of a stored or temp file (used for magic-number checks). */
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

  /** Best effort: a leftover file is harmless and `files:cleanup` finds it later. */
  async remove(storageKey: string): Promise<void> {
    if (this.bucket) {
      await this.bucket
        .remove(storageKey)
        .catch((error: Error) =>
          this.logger.warn(`Could not delete ${storageKey} from the bucket: ${error.message}`),
        );
      return;
    }
    await unlink(this.resolveKey(storageKey)).catch(() => undefined);
  }

  /** Keys come from the database, but a path that escapes the root is refused anyway. */
  private resolveKey(storageKey: string): string {
    const target = resolve(this.root, storageKey);
    if (target !== this.root && !target.startsWith(this.root + sep)) {
      throw new Error('Invalid storage key');
    }
    return target;
  }
}
