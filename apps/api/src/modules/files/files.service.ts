import { randomUUID } from 'node:crypto';

import { type FilePurpose, UPLOADS, type UploadedFile } from '@formula/shared';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';

import { AccessService } from '../access/access.service.js';
import { type FileRecord, FilesRepository } from './files.repository.js';
import { StorageService } from './storage.service.js';
import { buildStorageKey } from './upload.interceptor.js';

const startsWith = (buffer: Buffer, bytes: number[], offset = 0) =>
  bytes.every((byte, index) => buffer[offset + index] === byte);
const ascii = (text: string) => [...text].map((char) => char.charCodeAt(0));

/** Перші байти файлу мають відповідати заявленому типу, щоб перейменований .exe не пройшов як PDF. */
const SIGNATURES: Record<string, (head: Buffer) => boolean> = {
  'image/png': (head) => startsWith(head, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  'image/jpeg': (head) => startsWith(head, [0xff, 0xd8, 0xff]),
  'image/gif': (head) => startsWith(head, ascii('GIF8')),
  'image/webp': (head) => startsWith(head, ascii('RIFF')) && startsWith(head, ascii('WEBP'), 8),
  'application/pdf': (head) => startsWith(head, ascii('%PDF')),
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': (head) =>
    startsWith(head, [0x50, 0x4b, 0x03, 0x04]),
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': (head) =>
    startsWith(head, [0x50, 0x4b, 0x03, 0x04]),
  'application/msword': (head) =>
    startsWith(head, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]),
  'application/vnd.ms-excel': (head) =>
    startsWith(head, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]),
  'video/mp4': (head) => startsWith(head, ascii('ftyp'), 4),
  'video/quicktime': (head) =>
    startsWith(head, ascii('ftyp'), 4) || startsWith(head, ascii('moov'), 4),
  'video/webm': (head) => startsWith(head, [0x1a, 0x45, 0xdf, 0xa3]),
};

export type { FileRecord };

@Injectable()
export class FilesService {
  private readonly logger = new Logger(FilesService.name);

  constructor(
    private readonly repository: FilesRepository,
    private readonly storage: StorageService,
    private readonly access: AccessService,
  ) {}

  /**
   * Зберігає завантажений тимчасовий файл. Аватари й картинки чату може завантажувати будь-хто,
   * хто увійшов; усе інше (картинки в питаннях, відео, документи) лише адміни.
   */
  async saveUpload(
    userId: string,
    purpose: FilePurpose,
    file: Express.Multer.File | undefined,
  ): Promise<UploadedFile> {
    if (!file) throw new BadRequestException('No file was sent (use the "file" field)');

    try {
      if (purpose !== 'avatar' && purpose !== 'chat') {
        const context = await this.access.getContext(userId);
        if (context?.role !== 'admin') throw new ForbiddenException();
      }

      const verify = SIGNATURES[file.mimetype];
      const head = await this.storage.readHead(file.path);
      if (
        !(UPLOADS[purpose].mimeTypes as readonly string[]).includes(file.mimetype) ||
        !verify?.(head)
      ) {
        throw new BadRequestException('The file content does not match its type');
      }

      const id = randomUUID();
      const baseKey = buildStorageKey(id, file.originalname);
      const storageKey = purpose.startsWith('site-') ? `site-media/${baseKey}` : baseKey;
      await this.storage.commit(file.path, storageKey, file.mimetype);

      // Браузери надсилають назви файлів у multipart як latin1-байти UTF-8; відновлюємо кириличні назви.
      const originalName = Buffer.from(file.originalname, 'latin1').toString('utf8').slice(0, 200);

      const record = await this.repository
        .create({
          id,
          ownerId: userId,
          purpose,
          originalName,
          mimeType: file.mimetype,
          sizeBytes: file.size,
          storageKey,
        })
        .catch(async (error: unknown) => {
          // Persist cleanup even when the DB insert outcome was ambiguous.
          try {
            await this.repository.enqueueStorageDeletion(storageKey);
          } catch (queueError) {
            // Best effort only when Postgres itself cannot accept the outbox row.
            try {
              await this.storage.remove(storageKey);
            } catch (storageError) {
              this.logger.error(
                `Could not clean up unregistered object ${storageKey}; queue error: ${messageOf(queueError)}; storage error: ${messageOf(storageError)}`,
              );
            }
          }
          throw error;
        });

      if (purpose === 'avatar') {
        await this.repository.deleteUnusedAvatars(userId, record.id);
      }

      return {
        id: record.id,
        name: record.originalName,
        mimeType: record.mimeType,
        sizeBytes: record.sizeBytes,
      };
    } catch (error) {
      await this.storage.removeTemp(file.path);
      throw error;
    }
  }

  /** Видаляє запис і атомарно ставить байти в чергу, коли на них більше ніщо не посилається. */
  async deleteIfUnused(fileId: string): Promise<void> {
    await this.repository.deleteIfUnused(fileId);
  }

  async assertSiteMedia(fileId: string, purpose: 'site-image' | 'site-video'): Promise<void> {
    if (!(await this.repository.isSiteMedia(fileId, purpose))) {
      throw new BadRequestException('The selected media file is unavailable');
    }
  }

  async getPublicSiteMedia(fileId: string): Promise<FileRecord> {
    const file = await this.repository.findPublicSiteMedia(fileId);
    if (!file) throw new NotFoundException();
    return file;
  }

  /** Аватар має бути файлом із призначенням avatar, який завантажив саме цей користувач. */
  isOwnAvatar(userId: string, fileId: string): Promise<boolean> {
    return this.repository.isAvatarOwnedBy(fileId, userId);
  }

  /** Видаляє замінений аватар і атомарно ставить його байти в чергу очищення. */
  async deleteOwnAvatar(userId: string, fileId: string): Promise<void> {
    await this.repository.deleteOwnedAvatar(fileId, userId);
  }

  /** Запис файлу аватара (для картинок, що публічно показуються поруч з опублікованим відгуком). */
  async findAvatarRecord(fileId: string): Promise<FileRecord | null> {
    const file = await this.repository.findById(fileId);
    return file?.purpose === 'avatar' ? file : null;
  }

  /** Картинка чату, яку цей користувач завантажив і ще не надіслав (щоб id файлу не можна було використати повторно чи позичити). */
  isUnusedChatImageOf(userId: string, fileId: string): Promise<boolean> {
    return this.repository.isUnusedChatImageOf(fileId, userId);
  }

  /** Знаходить файл, який користувач може відкрити, або кидає 404 (ніколи 403, щоб id не можна було перебирати). */
  async getReadable(userId: string, fileId: string): Promise<FileRecord> {
    const file = await this.repository.findById(fileId);
    if (!file) throw new NotFoundException();

    // Картинки не секрет: картинки питань і аватари показуються кожному користувачу, що увійшов.
    if (file.purpose === 'avatar' || file.purpose === 'image') return file;

    // Картинка чату приватна для двох сторін: того, хто завантажив, команди підтримки і
    // студента, у розмові якого її надіслано.
    if (file.purpose === 'chat') {
      if (file.ownerId === userId) return file;
      const context = await this.access.getContext(userId);
      if (this.access.canUseSection(context, 'support')) return file;
      if (await this.repository.chatImageInConversationOf(fileId, userId)) return file;
      throw new NotFoundException();
    }

    const context = await this.access.getContext(userId);
    if (context?.role === 'admin') return file;
    if (await this.repository.studentCanReadMaterial(fileId, userId)) return file;

    throw new NotFoundException();
  }
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
