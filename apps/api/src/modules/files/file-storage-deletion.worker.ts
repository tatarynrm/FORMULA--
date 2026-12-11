import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';

import { FilesRepository } from './files.repository.js';
import { StorageService } from './storage.service.js';

const POLL_INTERVAL_MS = 10_000;
const BATCH_SIZE = 10;
const LEASE_SECONDS = 5 * 60;
const INITIAL_RETRY_SECONDS = 5;
const MAX_RETRY_SECONDS = 6 * 60 * 60;

/** Delivers durable file deletion jobs from Postgres to the configured object storage. */
@Injectable()
export class FileStorageDeletionWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(FileStorageDeletionWorker.name);
  private timer: ReturnType<typeof setInterval> | null = null;
  private currentRun: Promise<void> | null = null;

  constructor(
    private readonly repository: FilesRepository,
    private readonly storage: StorageService,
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
    if (this.currentRun) return;
    this.currentRun = this.processBatch().finally(() => {
      this.currentRun = null;
    });
  }

  private async processBatch(): Promise<void> {
    let jobs;
    try {
      jobs = await this.repository.claimStorageDeletions(BATCH_SIZE, LEASE_SECONDS);
    } catch (error) {
      this.logger.error(`Could not claim file deletion jobs: ${errorMessage(error)}`);
      return;
    }

    for (const job of jobs) {
      try {
        // A failed upload can have an ambiguous DB result. Keep any object that did get a live row.
        if (!(await this.repository.isStorageKeyReferenced(job.storageKey))) {
          await this.storage.remove(job.storageKey);
        }
        await this.repository.completeStorageDeletion(job.id);
      } catch (error) {
        const delaySeconds = Math.min(
          INITIAL_RETRY_SECONDS * 2 ** Math.min(job.attempts - 1, 16),
          MAX_RETRY_SECONDS,
        );
        const detail = errorMessage(error);
        try {
          await this.repository.retryStorageDeletion(job.id, detail, delaySeconds);
          this.logger.warn(
            `File deletion will retry in ${delaySeconds}s (attempt ${job.attempts}): ${job.storageKey}: ${detail}`,
          );
        } catch (queueError) {
          // The lease expires automatically, so a failed retry update does not lose the job.
          this.logger.error(
            `Could not reschedule file deletion ${job.storageKey}: ${errorMessage(queueError)}`,
          );
        }
      }
    }
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
