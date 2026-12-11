import {
  type Material,
  type MaterialVideo,
  VIDEO_UPLOAD,
  type VideoPlayback,
  type VideoSettings,
  type VideoUploadSession,
} from '@formula/shared';
import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { AccessService } from '../access/access.service.js';
import { BunnyStreamClient, type VideoState, toVideoState } from './bunny-stream.client.js';
import type { StartVideoUploadDto } from './dto/videos.dto.js';
import { type VideoRecord, type VideoScope, VideosRepository } from './videos.repository.js';

/** До Bunny про те саме відео не звертаємось частіше (адмінка опитує сторінку). */
const SYNC_INTERVAL_MS = 4_000;

const toMaterialVideo = (record: VideoRecord): MaterialVideo => ({
  id: record.id,
  status: record.status,
  progress: record.progress,
  durationSeconds: record.durationSeconds,
  sizeBytes: record.sizeBytes,
});

const isPending = (status: string): boolean => status === 'uploading' || status === 'processing';

/**
 * Відеолекції в Bunny Stream: початок завантаження, стеження за станом, поки відео не буде
 * готове, і видача підписаного посилання на плеєр тим, кому можна дивитись. Самі файли
 * через наш сервер не йдуть.
 */
@Injectable()
export class VideosService {
  private readonly logger = new Logger(VideosService.name);

  constructor(
    private readonly repository: VideosRepository,
    private readonly bunny: BunnyStreamClient,
    private readonly access: AccessService,
  ) {}

  /** Нові відео потребують налаштованої Bunny бібліотеки; інші файли йдуть у файлове сховище. */
  settings(): VideoSettings {
    return {
      enabled: this.bunny.enabled,
      maxBytes: VIDEO_UPLOAD.maxBytes,
      mimeTypes: [...VIDEO_UPLOAD.mimeTypes],
    };
  }

  /**
   * Створює відео в Bunny і матеріал для нього, віддає браузеру все потрібне, щоб надіслати
   * файл прямо в Bunny. Якщо файл так і не дійде, відео лишиться в адмінці зі статусом
   * "завантажується", і його можна видалити.
   */
  async startUpload(
    userId: string,
    subtopicId: string,
    dto: StartVideoUploadDto,
  ): Promise<VideoUploadSession> {
    if (!this.bunny.enabled) {
      throw new ServiceUnavailableException('Video streaming is not set up (BUNNY_STREAM_*)');
    }

    // Bunny signs an upload for a single video. The browser then sends TUS chunks directly to Bunny.
    const { guid } = await this.bunny.createVideo(dto.title);
    const upload = this.bunny.uploadTicket(guid);

    try {
      const material = await this.repository.createStreamMaterial({
        subtopicId,
        title: dto.title,
        bunnyVideoId: guid,
        createdBy: userId,
      });
      if (!material) throw new NotFoundException('Topic not found');
      return { material, upload };
    } catch (error) {
      // Don't leave an orphan in Bunny when the DB transaction fails or the topic was removed.
      try {
        await this.repository.enqueueDeletion([guid]);
      } catch (cleanupError) {
        try {
          await this.bunny.deleteVideo(guid);
        } catch (deleteError) {
          this.logger.error(
            `Could not enqueue or immediately delete unlinked Bunny video ${guid}: ${String(deleteError)}`,
          );
        }
        this.logger.error(`Could not enqueue Bunny video cleanup: ${String(cleanupError)}`);
      }
      throw error;
    }
  }

  /**
   * Підтягує зі стану Bunny відео, які ще в дорозі. Якщо Bunny не відповів, сторінка підтеми
   * не має ламатись: повертаємо старий стан.
   */
  async syncPending(materials: Material[]): Promise<Material[]> {
    return Promise.all(
      materials.map(async (material) => {
        if (material.source !== 'stream' || !isPending(material.video.status)) return material;
        try {
          const record = await this.repository.findById(material.video.id);
          if (!record) return material;
          return { ...material, video: toMaterialVideo(await this.syncOne(record)) };
        } catch (error) {
          this.logger.warn(`Could not read a video state from Bunny: ${(error as Error).message}`);
          return material;
        }
      }),
    );
  }

  /** Посилання на плеєр для адміна або студента, який має доступ до відео. */
  async playback(userId: string, materialId: string): Promise<VideoPlayback> {
    const record = await this.repository.findByMaterial(materialId);
    if (!record) throw new NotFoundException();

    // 404, а не 403, щоб не можна було перебирати id матеріалів.
    const context = await this.access.getContext(userId);
    const allowed =
      context?.role === 'admin' || (await this.repository.studentCanWatch(materialId, userId));
    if (!allowed) throw new NotFoundException();

    if (!this.bunny.enabled) {
      throw new ServiceUnavailableException('Video streaming is not set up (BUNNY_STREAM_*)');
    }

    const current = await this.syncOne(record);
    if (current.status !== 'ready') {
      throw new ConflictException('The video is not ready yet');
    }

    const { url, expiresAt } = this.bunny.playerUrl(current.bunnyVideoId);
    return { embedUrl: url, expiresAt: expiresAt.toISOString() };
  }

  /** Запис відео за id у вигляді, який приймає removeMany. */
  async findVideo(id: string): Promise<{ id: string; bunnyVideoId: string } | null> {
    const record = await this.repository.findById(id);
    return record ? { id: record.id, bunnyVideoId: record.bunnyVideoId } : null;
  }

  /** Відео під предметом, темою чи підтемою. Збираємо їх до того, як це видалять. */
  listUnder(scope: VideoScope, id: string) {
    return this.repository.listUnder(scope, id);
  }

  /** Queue remote deletion; the worker retries until Bunny confirms removal. */
  async removeMany(videos: { id: string; bunnyVideoId: string }[]): Promise<void> {
    if (videos.length === 0) return;
    await this.repository.enqueueDeletion(videos.map((video) => video.bunnyVideoId));
    await this.repository.deleteUnused(videos.map((video) => video.id));
  }

  /** Читає стан з Bunny, якщо відео ще не фінальне і його не читали щойно. */
  private async syncOne(record: VideoRecord): Promise<VideoRecord> {
    if (!this.bunny.enabled || !isPending(record.status)) return record;
    if (record.syncedAt && Date.now() - record.syncedAt.getTime() < SYNC_INTERVAL_MS) return record;

    const video = await this.bunny.getVideo(record.bunnyVideoId);
    // Bunny його вже не знає, тож нічого не вийде.
    const state: VideoState = video
      ? toVideoState(video)
      : { status: 'failed', progress: null, durationSeconds: null, sizeBytes: null };

    await this.repository.saveState(record.id, state);
    return { ...record, ...state, syncedAt: new Date() };
  }
}
