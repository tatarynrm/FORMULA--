import { createReadStream } from 'node:fs';

import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export interface S3Settings {
  endpoint: string | undefined;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle: boolean;
}

export interface DownloadOptions {
  /** `Content-Type`, яким відповідає сховище. */
  contentType: string;
  /** `Content-Disposition`, яким відповідає сховище (inline або ім'я для завантаження). */
  disposition: string;
  /** Як довго працює посилання. */
  expiresInSeconds: number;
}

/** Файли в S3-сумісному bucket. Bucket лишається приватним: для читання потрібне підписане посилання. */
export class S3ObjectStore {
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor(settings: S3Settings) {
    this.bucket = settings.bucket;
    this.client = new S3Client({
      endpoint: settings.endpoint,
      region: settings.region,
      forcePathStyle: settings.forcePathStyle,
      credentials: {
        accessKeyId: settings.accessKeyId,
        secretAccessKey: settings.secretAccessKey,
      },
      // Новіші контрольні суми AWS SDK за замовчуванням розуміють не всі сумісні провайдери.
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });
  }

  /** Кидає помилку, якщо bucket недосяжний із цими ключами. */
  async check(): Promise<void> {
    await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
  }

  /** Надсилає локальний файл частинами, щоб відео на 1 ГБ ніколи не лежало в пам'яті. */
  async put(path: string, key: string, contentType: string): Promise<void> {
    await new Upload({
      client: this.client,
      params: {
        Bucket: this.bucket,
        Key: key,
        Body: createReadStream(path),
        ContentType: contentType,
      },
      partSize: 16 * 1024 * 1024,
      queueSize: 3,
    }).done();
  }

  async remove(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }

  async size(key: string): Promise<number> {
    const result = await this.client.send(new HeadObjectCommand({ Bucket: this.bucket, Key: key }));
    return result.ContentLength ?? 0;
  }

  /** Тимчасова адреса, з якої браузер читає файл, не заходячи через наш сервер. */
  signedUrl(key: string, options: DownloadOptions): Promise<string> {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ResponseContentType: options.contentType,
        ResponseContentDisposition: options.disposition,
        // Дозволяє браузеру зберегти вже завантажену картинку; ніколи не спільний кеш.
        ResponseCacheControl: 'private, max-age=3600',
      }),
      { expiresIn: options.expiresInSeconds },
    );
  }
}
