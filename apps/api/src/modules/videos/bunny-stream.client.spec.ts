import { BadGatewayException, ServiceUnavailableException } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  BunnyStreamClient,
  PLAYER_LINK_SECONDS,
  UPLOAD_LINK_SECONDS,
  playerToken,
  toVideoState,
  uploadSignature,
} from './bunny-stream.client.js';

const GUID = '11111111-2222-3333-4444-555555555555';

function client(overrides: Record<string, string | undefined> = {}): BunnyStreamClient {
  const values: Record<string, string | undefined> = {
    BUNNY_STREAM_LIBRARY_ID: 'lib-1',
    BUNNY_STREAM_API_KEY: 'api-key',
    BUNNY_STREAM_TOKEN_KEY: 'token-key',
    BUNNY_STREAM_API_URL: 'https://video.example.test',
    BUNNY_STREAM_EMBED_URL: 'https://player.example.test',
    ...overrides,
  };
  return new BunnyStreamClient({ get: (key: string) => values[key] } as never);
}

function reply(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

afterEach(() => vi.unstubAllGlobals());

describe('signatures', () => {
  // Хеші "id бібліотеки + ключ api + час + id відео" та "ключ токенів + id відео + час".
  // Формули взяті з документації Bunny Stream, пораховані окремо від коду.
  it('signs an upload the way Bunny checks it', () => {
    expect(uploadSignature('lib-1', 'api-key', 1_700_000_000, GUID)).toBe(
      '3bca926d23406d2ebd4b56b34642e724ba308680d01bd19a8ce5edb68b677698',
    );
  });

  it('signs the player address the way Bunny checks it', () => {
    expect(playerToken('token-key', GUID, 1_700_014_400)).toBe(
      '1a0a42435a22fde5567893746bc210f4a7c08d40e4c3fb64830703e97e5aeb00',
    );
  });

  it('builds the upload ticket from the keys without exposing the api key', () => {
    const now = 1_700_000_000_000;
    const ticket = client().uploadTicket(GUID, now);

    expect(ticket).toEqual({
      endpoint: 'https://video.example.test/tusupload',
      libraryId: 'lib-1',
      videoId: GUID,
      signature: uploadSignature('lib-1', 'api-key', 1_700_000_000 + UPLOAD_LINK_SECONDS, GUID),
      expiresAt: 1_700_000_000 + UPLOAD_LINK_SECONDS,
    });
    expect(JSON.stringify(ticket)).not.toContain('api-key');
  });

  it('builds a signed player address that expires', () => {
    const { url, expiresAt } = client().playerUrl(GUID, 1_700_000_000_000);
    const expires = 1_700_000_000 + PLAYER_LINK_SECONDS;
    const parsed = new URL(url);

    expect(parsed.origin + parsed.pathname).toBe(`https://player.example.test/embed/lib-1/${GUID}`);
    expect(parsed.searchParams.get('expires')).toBe(String(expires));
    expect(parsed.searchParams.get('token')).toBe(playerToken('token-key', GUID, expires));
    expect(expiresAt.getTime()).toBe(expires * 1000);
    expect(url).not.toContain('token-key');
  });
});

describe('toVideoState', () => {
  const base = { guid: GUID, length: 0, storageSize: 0, encodeProgress: 0 };

  it.each([
    [0, 'uploading'],
    [1, 'processing'],
    [2, 'processing'],
    [3, 'processing'],
    [4, 'ready'],
    [5, 'failed'],
    [6, 'failed'],
  ])('maps the Bunny status %i to %s', (status, expected) => {
    expect(toVideoState({ ...base, status }).status).toBe(expected);
  });

  it('carries progress, length and size', () => {
    expect(
      toVideoState({
        guid: GUID,
        status: 3,
        length: 61.4,
        storageSize: 5000,
        encodeProgress: 42.6,
      }),
    ).toEqual({ status: 'processing', progress: 43, durationSeconds: 61, sizeBytes: 5000 });
    expect(toVideoState({ ...base, status: 4, length: 10 }).progress).toBe(100);
    expect(toVideoState({ ...base, status: 0 })).toMatchObject({
      progress: null,
      durationSeconds: null,
    });
  });
});

describe('talking to Bunny', () => {
  it('is off until the keys are set', () => {
    const off = client({ BUNNY_STREAM_API_KEY: undefined });
    expect(off.enabled).toBe(false);
    expect(() => off.uploadTicket(GUID)).toThrow(ServiceUnavailableException);
    expect(client().enabled).toBe(true);
  });

  it('creates a video with the api key in the header', async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply(200, { guid: GUID }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(client().createVideo('Лекція 1')).resolves.toEqual({ guid: GUID });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://video.example.test/library/lib-1/videos');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>).AccessKey).toBe('api-key');
    expect(JSON.parse(init.body as string)).toEqual({ title: 'Лекція 1' });
  });

  it('reads a video, and answers null for one that is gone', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(reply(200, { guid: GUID, status: 4 })));
    await expect(client().getVideo(GUID)).resolves.toMatchObject({ status: 4 });

    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(reply(404)));
    await expect(client().getVideo(GUID)).resolves.toBeNull();
  });

  it('treats deleting a video that is already gone as done', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(reply(404)));
    await expect(client().deleteVideo(GUID)).resolves.toBeUndefined();
  });

  it('reports a refusal or a silent Bunny as a bad gateway, without leaking the key', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(reply(401)));
    await expect(client().createVideo('x')).rejects.toThrow(BadGatewayException);

    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new TypeError('fetch failed')));
    const error = await client()
      .getVideo(GUID)
      .catch((caught: Error) => caught);
    expect(error).toBeInstanceOf(BadGatewayException);
    expect((error as Error).message).not.toContain('api-key');
  });
});
