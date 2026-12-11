import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';

import { BunnyStreamClient } from './bunny-stream.client.js';
import { VideosRepository } from './videos.repository.js';

const POLL_INTERVAL_MS = 10_000;
const BATCH_SIZE = 10;
const LEASE_SECONDS = 5 * 60;
const INITIAL_RETRY_SECONDS = 5;
const MAX_RETRY_SECONDS = 6 * 60 * 60;

/** Delivers durable Bunny deletion jobs after the catalog no longer references a video. */
@Injectable()
export class BunnyVideoDeletionWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BunnyVideoDeletionWorker.name);
  private timer: ReturnType<typeof setInterval> | null = null;
  private currentRun: Promise<void> | null = null;

  constructor(
    private readonly repository: VideosRepository,
    private readonly bunny: BunnyStreamClient,
  ) {}

  onModuleInit(): void {
    this.scheduleRun();
    this.timer = setInterval(() => this.scheduleRun(), POLL_INTERVAL_MS);
    this.timer.unref?.();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    await this.currentRun;
  }

  private scheduleRun(): void {
    if (this.currentRun || !this.bunny.enabled) return;
    this.currentRun = this.processBatch().finally(() => {
      this.currentRun = null;
    });
  }

  private async processBatch(): Promise<void> {
    let jobs;
    try {
      jobs = await this.repository.claimDeletions(BATCH_SIZE, LEASE_SECONDS);
    } catch (error) {
      this.logger.error(`Could not claim Bunny deletion jobs: ${message(error)}`);
      return;
    }

    for (const job of jobs) {
      try {
        if (await this.repository.isReferenced(job.bunnyVideoId)) {
          throw new Error('Video is still referenced by the catalog');
        }
        await this.bunny.deleteVideo(job.bunnyVideoId);
        await this.repository.deleteRecordIfUnused(job.bunnyVideoId);
        await this.repository.completeDeletion(job.id);
      } catch (error) {
        const delaySeconds = Math.min(
          INITIAL_RETRY_SECONDS * 2 ** Math.min(job.attempts - 1, 16),
          MAX_RETRY_SECONDS,
        );
        const detail = message(error);
        try {
          await this.repository.retryDeletion(job.id, detail, delaySeconds);
          this.logger.warn(
            `Bunny deletion will retry in ${delaySeconds}s (attempt ${job.attempts}): ${job.bunnyVideoId}: ${detail}`,
          );
        } catch (queueError) {
          this.logger.error(`Could not reschedule Bunny deletion: ${message(queueError)}`);
        }
      }
    }
  }
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
