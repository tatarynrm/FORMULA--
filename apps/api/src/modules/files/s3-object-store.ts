import { createReadStream } from 'node:fs';

import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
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
  /** `Content-Type` the storage answers with. */
  contentType: string;
  /** `Content-Disposition` the storage answers with (inline or the download name). */
  disposition: string;
  /** How long the link works. */
  expiresInSeconds: number;
}

/** The files in an S3 compatible bucket. The bucket stays private: reading needs a signed link. */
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
      // The newer default checksums of the AWS SDK are not understood by every compatible provider.
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });
  }

  /** Throws when the bucket cannot be reached with these keys. */
  async check(): Promise<void> {
    await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
  }

  /** Sends a local file in parts, so a 1 GB video is never held in memory. */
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

  /** A temporary address the browser reads the file from, without going through our server. */
  signedUrl(key: string, options: DownloadOptions): Promise<string> {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ResponseContentType: options.contentType,
        ResponseContentDisposition: options.disposition,
        // Lets the browser keep a picture it has already loaded; never a shared cache.
        ResponseCacheControl: 'private, max-age=3600',
      }),
      { expiresIn: options.expiresInSeconds },
    );
  }
}
