import type { Material, StreamMaterial } from '@formula/shared';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import type { AccessService } from '../access/access.service.js';
import type { BunnyStreamClient } from './bunny-stream.client.js';
import { VideosService } from './videos.service.js';
import type { VideoRecord, VideosRepository } from './videos.repository.js';

const USER = 'user-1';
const MATERIAL = 'material-1';

function record(overrides: Partial<VideoRecord> = {}): VideoRecord {
  return {
    id: 'video-1',
    bunnyVideoId: 'bunny-1',
    status: 'processing',
    progress: 10,
    durationSeconds: null,
    sizeBytes: null,
    syncedAt: null,
    ...overrides,
  };
}

function stream(video: VideoRecord): StreamMaterial {
  return {
    id: MATERIAL,
    source: 'stream',
    kind: 'video',
    title: 'Lecture',
    sortOrder: 10,
    isFree: false,
    video: {
      id: video.id,
      status: video.status,
      progress: video.progress,
      durationSeconds: video.durationSeconds,
      sizeBytes: video.sizeBytes,
    },
  };
}

function setup(options: { enabled?: boolean; admin?: boolean; canWatch?: boolean } = {}) {
  const { enabled = true, admin = false, canWatch = true } = options;

  const repository = {
    createStreamMaterial: vi.fn(),
    findById: vi.fn(),
    findByMaterial: vi.fn(),
    saveState: vi.fn().mockResolvedValue(undefined),
    studentCanWatch: vi.fn().mockResolvedValue(canWatch),
    listUnder: vi.fn(),
    deleteUnused: vi.fn().mockResolvedValue(undefined),
    enqueueDeletion: vi.fn().mockResolvedValue(undefined),
  };
  const bunny = {
    enabled,
    createVideo: vi.fn().mockResolvedValue({ guid: 'bunny-1' }),
    getVideo: vi.fn(),
    deleteVideo: vi.fn().mockResolvedValue(undefined),
    uploadTicket: vi.fn().mockReturnValue({ endpoint: 'tus', signature: 'sig' }),
    playerUrl: vi.fn().mockReturnValue({ url: 'https://player/x', expiresAt: new Date(1000) }),
  };
  const access = {
    getContext: vi.fn().mockResolvedValue({ role: admin ? 'admin' : 'student' }),
  };

  const service = new VideosService(
    repository as unknown as VideosRepository,
    bunny as unknown as BunnyStreamClient,
    access as unknown as AccessService,
  );
  return { service, repository, bunny, access };
}

describe('starting an upload', () => {
  const dto = { title: 'Lecture', sizeBytes: 1000, mimeType: 'video/mp4' };

  it('creates the video and its material and hands out a ticket', async () => {
    const { service, repository, bunny } = setup();
    repository.createStreamMaterial.mockResolvedValue(stream(record({ status: 'uploading' })));

    const session = await service.startUpload(USER, 'subtopic-1', dto);

    expect(bunny.createVideo).toHaveBeenCalledWith('Lecture');
    expect(repository.createStreamMaterial).toHaveBeenCalledWith({
      subtopicId: 'subtopic-1',
      title: 'Lecture',
      bunnyVideoId: 'bunny-1',
      createdBy: USER,
    });
    expect(session.upload).toMatchObject({ signature: 'sig' });
    expect(bunny.deleteVideo).not.toHaveBeenCalled();
  });

  it('queues cleanup if the subtopic does not exist', async () => {
    const { service, repository, bunny } = setup();
    repository.createStreamMaterial.mockResolvedValue(null);

    await expect(service.startUpload(USER, 'missing', dto)).rejects.toThrow(NotFoundException);
    expect(repository.enqueueDeletion).toHaveBeenCalledWith(['bunny-1']);
    expect(bunny.deleteVideo).not.toHaveBeenCalled();
  });

  it('queues cleanup if the database fails', async () => {
    const { service, repository, bunny } = setup();
    repository.createStreamMaterial.mockRejectedValue(new Error('db down'));

    await expect(service.startUpload(USER, 'subtopic-1', dto)).rejects.toThrow('db down');
    expect(repository.enqueueDeletion).toHaveBeenCalledWith(['bunny-1']);
    expect(bunny.deleteVideo).not.toHaveBeenCalled();
  });

  it('refuses without the Bunny keys', async () => {
    const { service, bunny } = setup({ enabled: false });
    await expect(service.startUpload(USER, 'subtopic-1', dto)).rejects.toThrow(/not set up/);
    expect(bunny.createVideo).not.toHaveBeenCalled();
  });
});

describe('following a video', () => {
  it('takes the new state from Bunny and stores it', async () => {
    const { service, repository, bunny } = setup();
    const pending = record();
    repository.findById.mockResolvedValue(pending);
    bunny.getVideo.mockResolvedValue({
      guid: 'bunny-1',
      status: 4,
      length: 90,
      storageSize: 2048,
      encodeProgress: 100,
    });

    const [material] = await service.syncPending([stream(pending)]);

    expect(material).toMatchObject({
      video: { status: 'ready', progress: 100, durationSeconds: 90, sizeBytes: 2048 },
    });
    expect(repository.saveState).toHaveBeenCalledWith(
      'video-1',
      expect.objectContaining({ status: 'ready' }),
    );
  });

  it('does not ask Bunny again within a few seconds, nor about finished videos', async () => {
    const { service, repository, bunny } = setup();
    const justRead = record({ syncedAt: new Date() });
    repository.findById.mockResolvedValue(justRead);

    await service.syncPending([stream(justRead), stream(record({ status: 'ready' }))]);

    expect(bunny.getVideo).not.toHaveBeenCalled();
  });

  it('marks a video that Bunny no longer knows as failed', async () => {
    const { service, repository, bunny } = setup();
    repository.findById.mockResolvedValue(record());
    bunny.getVideo.mockResolvedValue(null);

    const [material] = await service.syncPending([stream(record())]);
    expect((material as StreamMaterial).video.status).toBe('failed');
  });

  it('keeps the old state when Bunny does not answer, and leaves documents alone', async () => {
    const { service, repository, bunny } = setup();
    repository.findById.mockResolvedValue(record());
    bunny.getVideo.mockRejectedValue(new Error('timeout'));
    const document: Material = {
      id: 'doc',
      source: 'file',
      kind: 'document',
      title: 'PDF',
      sortOrder: 20,
      isFree: false,
      fileId: 'f',
      fileName: 'a.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 1,
    };

    const result = await service.syncPending([stream(record()), document]);

    expect((result[0] as StreamMaterial).video.status).toBe('processing');
    expect(result[1]).toBe(document);
  });
});

describe('watching', () => {
  it('gives the player address to a student with access', async () => {
    const { service, repository } = setup();
    repository.findByMaterial.mockResolvedValue(record({ status: 'ready' }));

    await expect(service.playback(USER, MATERIAL)).resolves.toEqual({
      embedUrl: 'https://player/x',
      expiresAt: new Date(1000).toISOString(),
    });
  });

  it('answers 404 (not 403) to a student without access', async () => {
    const { service, repository, bunny } = setup({ canWatch: false });
    repository.findByMaterial.mockResolvedValue(record({ status: 'ready' }));

    await expect(service.playback(USER, MATERIAL)).rejects.toThrow(NotFoundException);
    expect(bunny.playerUrl).not.toHaveBeenCalled();
  });

  it('lets an admin watch without a grant', async () => {
    const { service, repository } = setup({ admin: true, canWatch: false });
    repository.findByMaterial.mockResolvedValue(record({ status: 'ready' }));

    await expect(service.playback(USER, MATERIAL)).resolves.toHaveProperty('embedUrl');
  });

  it('answers 404 for a material that is not a Bunny video', async () => {
    const { service, repository } = setup({ admin: true });
    repository.findByMaterial.mockResolvedValue(null);

    await expect(service.playback(USER, MATERIAL)).rejects.toThrow(NotFoundException);
  });

  it('does not play a video that is still being prepared', async () => {
    const { service, repository, bunny } = setup({ admin: true });
    repository.findByMaterial.mockResolvedValue(record({ syncedAt: new Date() }));

    await expect(service.playback(USER, MATERIAL)).rejects.toThrow(ConflictException);
    expect(bunny.playerUrl).not.toHaveBeenCalled();
  });
});

describe('removing videos', () => {
  it('queues remote deletion and removes only unused database records', async () => {
    const { service, repository } = setup();

    await service.removeMany([
      { id: 'a', bunnyVideoId: 'bunny-a' },
      { id: 'b', bunnyVideoId: 'bunny-b' },
    ]);

    expect(repository.enqueueDeletion).toHaveBeenCalledWith(['bunny-a', 'bunny-b']);
    expect(repository.deleteUnused).toHaveBeenCalledWith(['a', 'b']);
  });

  it('keeps remote cleanup queued until Bunny is configured', async () => {
    const { service, repository } = setup({ enabled: false });

    await service.removeMany([{ id: 'a', bunnyVideoId: 'bunny-a' }]);

    expect(repository.enqueueDeletion).toHaveBeenCalledWith(['bunny-a']);
    expect(repository.deleteUnused).toHaveBeenCalledWith(['a']);
  });
});
