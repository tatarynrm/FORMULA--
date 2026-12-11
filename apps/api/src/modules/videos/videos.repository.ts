import type { MaterialVideo, StreamMaterial, VideoStatus } from '@formula/shared';
import { Injectable } from '@nestjs/common';

import { DatabaseService, type Queryable } from '../database/database.service.js';

export interface VideoRow {
  id: string;
  bunny_video_id: string;
  status: VideoStatus;
  progress: number | null;
  duration_seconds: number | null;
  size_bytes: string | null;
  synced_at: Date | null;
}

export interface VideoRecord {
  id: string;
  bunnyVideoId: string;
  status: VideoStatus;
  progress: number | null;
  durationSeconds: number | null;
  sizeBytes: number | null;
  syncedAt: Date | null;
}

/** Де відео може лежати в каталозі: при видаленні розділу воно йде разом із ним. */
export type VideoScope = 'subject' | 'topic' | 'subtopic';

const SCOPE_SQL: Record<VideoScope, string> = {
  subject: `
    SELECT v.id, v.bunny_video_id
    FROM videos v
    JOIN materials m ON m.video_id = v.id
    JOIN subtopics s ON s.id = m.subtopic_id
    JOIN topics t ON t.id = s.topic_id
    WHERE t.subject_id = $1`,
  topic: `
    SELECT v.id, v.bunny_video_id
    FROM videos v
    JOIN materials m ON m.video_id = v.id
    JOIN subtopics s ON s.id = m.subtopic_id
    WHERE s.topic_id = $1`,
  subtopic: `
    SELECT v.id, v.bunny_video_id
    FROM videos v
    JOIN materials m ON m.video_id = v.id
    WHERE m.subtopic_id = $1`,
};

const toRecord = (row: VideoRow): VideoRecord => ({
  id: row.id,
  bunnyVideoId: row.bunny_video_id,
  status: row.status,
  progress: row.progress,
  durationSeconds: row.duration_seconds,
  sizeBytes: row.size_bytes === null ? null : Number(row.size_bytes),
  syncedAt: row.synced_at,
});

const SELECT = `SELECT id, bunny_video_id, status, progress, duration_seconds, size_bytes, synced_at
                FROM videos`;

@Injectable()
export class VideosRepository {
  constructor(private readonly database: DatabaseService) {}

  /**
   * Запам'ятовує нове відео з Bunny і додає його в підтему останнім матеріалом.
   * Якщо підтеми нема, повертає null і нічого не зберігає.
   */
  async createStreamMaterial(input: {
    subtopicId: string;
    title: string;
    bunnyVideoId: string;
    createdBy: string;
  }): Promise<StreamMaterial | null> {
    return this.database.transaction(async (tx) => {
      const subtopic = await tx.queryOne('SELECT 1 FROM subtopics WHERE id = $1 FOR SHARE', [
        input.subtopicId,
      ]);
      if (!subtopic) return null;

      const video = await tx.queryOne<{ id: string }>(
        `INSERT INTO videos (bunny_video_id, created_by) VALUES ($1, $2) RETURNING id`,
        [input.bunnyVideoId, input.createdBy],
      );
      const material = await tx.queryOne<{ id: string; sort_order: number; is_free: boolean }>(
        `INSERT INTO materials (subtopic_id, kind, title, video_id, sort_order, is_free)
         VALUES ($1, 'video', $2, $3,
                 COALESCE((SELECT max(sort_order) FROM materials WHERE subtopic_id = $1), 0) + 10, false)
         RETURNING id, sort_order, is_free`,
        [input.subtopicId, input.title, video?.id],
      );
      if (!video || !material) throw new Error('The video material was not stored');

      return {
        id: material.id,
        source: 'stream',
        kind: 'video',
        title: input.title,
        sortOrder: material.sort_order,
        isFree: material.is_free,
        video: {
          id: video.id,
          status: 'uploading',
          progress: null,
          durationSeconds: null,
          sizeBytes: null,
        },
      };
    });
  }

  async findById(id: string): Promise<VideoRecord | null> {
    const row = await this.database.queryOne<VideoRow>(`${SELECT} WHERE id = $1`, [id]);
    return row ? toRecord(row) : null;
  }

  /** Відео матеріалу. Для документа чи старого відеофайлу буде null. */
  async findByMaterial(materialId: string): Promise<VideoRecord | null> {
    const row = await this.database.queryOne<VideoRow>(
      `${SELECT} WHERE id = (SELECT video_id FROM materials WHERE id = $1)`,
      [materialId],
    );
    return row ? toRecord(row) : null;
  }

  async saveState(
    id: string,
    state: Pick<MaterialVideo, 'status' | 'progress' | 'durationSeconds' | 'sizeBytes'>,
  ): Promise<void> {
    await this.database.query(
      `UPDATE videos
       SET status = $2, progress = $3, duration_seconds = $4, size_bytes = $5, synced_at = now()
       WHERE id = $1`,
      [id, state.status, state.progress, state.durationSeconds, state.sizeBytes],
    );
  }

  /** Позначає, що стан щойно прочитали з Bunny (без змін), щоб одразу не питати знову. */
  async touchSynced(id: string): Promise<void> {
    await this.database.query('UPDATE videos SET synced_at = now() WHERE id = $1', [id]);
  }

  /**
   * Студент може дивитись відео опублікованої підтеми, до якої має доступ (безкоштовна або
   * видана й не прострочена). Те саме правило, що й для документів та старих відеофайлів.
   */
  async studentCanWatch(materialId: string, userId: string): Promise<boolean> {
    const row = await this.database.queryOne<{ ok: boolean }>(
      `SELECT EXISTS (
         SELECT 1
         FROM materials m
         JOIN subtopics s ON s.id = m.subtopic_id AND s.status = 'published'
         JOIN topics t ON t.id = s.topic_id AND t.status = 'published'
         JOIN subjects sj ON sj.id = t.subject_id AND sj.status = 'published'
         WHERE m.id = $1 AND m.video_id IS NOT NULL
           AND (m.is_free OR s.is_free OR has_subtopic_access($2, s.id))
       ) AS ok`,
      [materialId, userId],
    );
    return row?.ok ?? false;
  }

  /** Відео, які зникнуть разом із предметом, темою чи підтемою. */
  async listUnder(scope: VideoScope, id: string): Promise<{ id: string; bunnyVideoId: string }[]> {
    const rows = await this.database.query<{ id: string; bunny_video_id: string }>(
      SCOPE_SQL[scope],
      [id],
    );
    return rows.map((row) => ({ id: row.id, bunnyVideoId: row.bunny_video_id }));
  }

  /** Прибирає відео, на які вже не посилається жоден матеріал. */
  async deleteUnused(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    await this.database.query(
      `DELETE FROM videos v
       WHERE v.id = ANY($1::uuid[]) AND NOT EXISTS (SELECT 1 FROM materials m WHERE m.video_id = v.id)`,
      [ids],
    );
  }

  /** Enqueue remote cleanup before the catalog row is removed. */
  async enqueueDeletion(bunnyVideoIds: string[]): Promise<void> {
    if (bunnyVideoIds.length === 0) return;
    await this.database.transaction(async (tx) => {
      await this.enqueueDeletions(tx, bunnyVideoIds);
    });
  }

  async claimDeletions(
    limit: number,
    leaseSeconds: number,
  ): Promise<{ id: string; bunnyVideoId: string; attempts: number }[]> {
    const rows = await this.database.query<{
      id: string;
      bunny_video_id: string;
      attempts: number;
    }>(
      `WITH due AS (
         SELECT id FROM bunny_video_deletion_queue
         WHERE available_at <= now() AND (locked_until IS NULL OR locked_until < now())
         ORDER BY available_at, created_at FOR UPDATE SKIP LOCKED LIMIT $1
       )
       UPDATE bunny_video_deletion_queue q
       SET attempts = q.attempts + 1,
           locked_until = now() + ($2::int * interval '1 second')
       FROM due WHERE q.id = due.id
       RETURNING q.id, q.bunny_video_id, q.attempts`,
      [limit, leaseSeconds],
    );
    return rows.map((row) => ({
      id: row.id,
      bunnyVideoId: row.bunny_video_id,
      attempts: row.attempts,
    }));
  }

  async isReferenced(bunnyVideoId: string): Promise<boolean> {
    const row = await this.database.queryOne<{ referenced: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM videos v
         LEFT JOIN materials m ON m.video_id = v.id
         WHERE v.bunny_video_id = $1 AND m.id IS NOT NULL
       ) AS referenced`,
      [bunnyVideoId],
    );
    return row?.referenced ?? false;
  }

  async deleteRecordIfUnused(bunnyVideoId: string): Promise<void> {
    await this.database.query(
      `DELETE FROM videos v WHERE v.bunny_video_id = $1
       AND NOT EXISTS (SELECT 1 FROM materials m WHERE m.video_id = v.id)`,
      [bunnyVideoId],
    );
  }

  async completeDeletion(id: string): Promise<void> {
    await this.database.query('DELETE FROM bunny_video_deletion_queue WHERE id = $1', [id]);
  }

  async retryDeletion(id: string, error: string, delaySeconds: number): Promise<void> {
    await this.database.query(
      `UPDATE bunny_video_deletion_queue
       SET available_at = now() + ($2::int * interval '1 second'),
           locked_until = NULL, last_error = $3 WHERE id = $1`,
      [id, delaySeconds, error.slice(0, 1000)],
    );
  }

  private async enqueueDeletions(tx: Queryable, bunnyVideoIds: string[]): Promise<void> {
    await tx.query(
      `INSERT INTO bunny_video_deletion_queue (bunny_video_id)
       SELECT DISTINCT video_id FROM unnest($1::text[]) AS ids(video_id)
       ON CONFLICT (bunny_video_id) DO NOTHING`,
      [bunnyVideoIds],
    );
  }
}
