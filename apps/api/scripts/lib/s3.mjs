// S3 bucket для скриптів обслуговування, налаштовується тими самими змінними S3_*, що й api.
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rename } from 'node:fs/promises';
import { dirname } from 'node:path';
import { pipeline } from 'node:stream/promises';

import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  S3Client,
} from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';

export function openBucket() {
  const missing = ['S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'].filter(
    (name) => !process.env[name],
  );
  if (missing.length > 0) {
    console.error(`Set ${missing.join(', ')} first (see .env.production.example)`);
    process.exit(1);
  }

  const name = process.env.S3_BUCKET;
  const client = new S3Client({
    endpoint: process.env.S3_ENDPOINT || undefined,
    region: process.env.S3_REGION || 'auto',
    forcePathStyle: ['true', '1'].includes(process.env.S3_FORCE_PATH_STYLE ?? ''),
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
    },
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  });

  return {
    name,

    /** Усі об'єкти: ключ -> { size, modifiedAt }. */
    async list() {
      const objects = new Map();
      let token;
      do {
        const page = await client.send(
          new ListObjectsV2Command({ Bucket: name, ContinuationToken: token }),
        );
        for (const item of page.Contents ?? []) {
          objects.set(item.Key, { size: item.Size, modifiedAt: item.LastModified });
        }
        token = page.IsTruncated ? page.NextContinuationToken : undefined;
      } while (token);
      return objects;
    },

    async upload(path, key, contentType) {
      await new Upload({
        client,
        params: { Bucket: name, Key: key, Body: createReadStream(path), ContentType: contentType },
        partSize: 16 * 1024 * 1024,
        queueSize: 3,
      }).done();
    },

    /** Спершу пише у тимчасове ім'я, щоб обірване завантаження ніколи не виглядало як готовий файл. */
    async download(key, path) {
      const object = await client.send(new GetObjectCommand({ Bucket: name, Key: key }));
      await mkdir(dirname(path), { recursive: true });
      await pipeline(object.Body, createWriteStream(`${path}.part`));
      await rename(`${path}.part`, path);
    },

    async remove(key) {
      await client.send(new DeleteObjectCommand({ Bucket: name, Key: key }));
    },
  };
}
