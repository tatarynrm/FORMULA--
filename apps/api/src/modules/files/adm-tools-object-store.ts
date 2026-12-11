import { createReadStream } from 'node:fs';
import { dirname } from 'node:path';

import { BadGatewayException } from '@nestjs/common';

import type { DownloadOptions } from './s3-object-store.js';

interface AdmToolsSettings {
  host: string;
  username: string;
  password: string;
}

interface AdmApiResponse<T> {
  data?: T;
  message?: string;
}

/** Object storage adapter for the HTTP API exposed by ADM.Tools CDN Storage. */
export class AdmToolsObjectStore {
  private readonly baseUrl: string;
  private token: string | null = null;
  private tokenExpiresAt = 0;

  constructor(private readonly settings: AdmToolsSettings) {
    this.baseUrl = `https://${settings.host.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
  }

  async check(): Promise<void> {
    await this.api('/~/api/directory?path=%2F', { method: 'GET' });
  }

  async put(localPath: string, key: string, _contentType: string): Promise<void> {
    const path = this.storagePath(key);
    await this.ensureDirectory(dirname(path));
    const token = await this.getToken();
    const url = new URL('/~/api/file', this.baseUrl);
    url.searchParams.set('path', path);
    url.searchParams.set('overwrite', '0');

    const response = await fetch(url, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` },
      body: createReadStream(localPath) as never,
      // Node's fetch requires `duplex` for a streaming request body.
      duplex: 'half',
    } as RequestInit);
    if (!response.ok) {
      throw new BadGatewayException(`ADM.Tools storage upload failed (HTTP ${response.status})`);
    }
  }

  async remove(key: string): Promise<void> {
    const url = new URL('/~/api/file', this.baseUrl);
    url.searchParams.set('path', this.storagePath(key));
    // Deletion is idempotent: an object removed before a worker crash counts as completed.
    await this.api(url.pathname + url.search, { method: 'DELETE' }, true);
  }

  async size(key: string): Promise<number> {
    const url = new URL('/~/api/file', this.baseUrl);
    url.searchParams.set('path', this.storagePath(key));
    const response = await this.api(url.pathname + url.search, { method: 'HEAD' });
    const size = Number(response.headers.get('x-stat-size'));
    if (!Number.isSafeInteger(size) || size < 0) {
      throw new BadGatewayException('ADM.Tools storage did not return the file size');
    }
    return size;
  }

  async signedUrl(key: string, options: DownloadOptions): Promise<string> {
    const expiresAt = Math.floor(Date.now() / 1000) + options.expiresInSeconds;
    const url = new URL('/~/api/link', this.baseUrl);
    url.searchParams.set('path', this.storagePath(key));
    url.searchParams.set('time', String(expiresAt));
    const response = await this.api(url.pathname + url.search, { method: 'GET' });
    const body = (await response.json()) as AdmApiResponse<{ url?: string }>;
    const signedUrl = body.data?.url;
    if (!signedUrl || !signedUrl.startsWith(`${this.baseUrl}/`)) {
      throw new BadGatewayException('ADM.Tools storage did not return a valid temporary link');
    }
    return signedUrl;
  }

  private async ensureDirectory(path: string): Promise<void> {
    const parts = path.split('/').filter(Boolean);
    let current = '';
    for (const part of parts) {
      current += `/${part}`;
      const url = new URL('/~/api/file', this.baseUrl);
      url.searchParams.set('path', current);
      const exists = await this.api(url.pathname + url.search, { method: 'HEAD' }, true);
      if (exists.status === 404) {
        const form = new FormData();
        form.set('path', current);
        const created = await this.api('/~/api/directory', { method: 'PUT', body: form }, true);
        if (!created.ok && created.status !== 400) {
          throw new BadGatewayException(
            `ADM.Tools storage could not create a directory (HTTP ${created.status})`,
          );
        }
      }
    }
  }

  private async api(path: string, init: RequestInit, allowNotFound = false): Promise<Response> {
    const token = await this.getToken();
    let response = await fetch(new URL(path, this.baseUrl), {
      ...init,
      headers: {
        ...Object.fromEntries(new Headers(init.headers)),
        Authorization: `Bearer ${token}`,
      },
    });

    if (response.status === 401) {
      this.token = null;
      const refreshedToken = await this.getToken();
      response = await fetch(new URL(path, this.baseUrl), {
        ...init,
        headers: {
          ...Object.fromEntries(new Headers(init.headers)),
          Authorization: `Bearer ${refreshedToken}`,
        },
      });
    }

    if (!response.ok && !(allowNotFound && response.status === 404)) {
      const detail = await response.text().catch(() => '');
      throw new BadGatewayException(
        `ADM.Tools storage request failed (HTTP ${response.status})${detail ? `: ${detail.slice(0, 160)}` : ''}`,
      );
    }
    return response;
  }

  private async getToken(): Promise<string> {
    if (this.token && Date.now() < this.tokenExpiresAt) return this.token;

    const form = new FormData();
    form.set('login', this.settings.username);
    form.set('password', this.settings.password);
    form.set('remember', '1');
    const response = await fetch(new URL('/~/api/auth', this.baseUrl), {
      method: 'PUT',
      body: form,
    });
    if (!response.ok) {
      throw new BadGatewayException(
        `ADM.Tools storage authentication failed (HTTP ${response.status})`,
      );
    }
    const body = (await response.json()) as AdmApiResponse<{ token?: string; till?: number }>;
    if (!body.data?.token) throw new BadGatewayException('ADM.Tools storage returned no API token');

    this.token = body.data.token;
    this.tokenExpiresAt = body.data.till
      ? Math.max(Date.now(), body.data.till * 1000 - 60_000)
      : Date.now() + 6 * 60 * 60 * 1000;
    return this.token;
  }

  private storagePath(key: string): string {
    const parts = key.replaceAll('\\', '/').split('/');
    if (parts.length === 0 || parts.some((part) => !part || part === '.' || part === '..')) {
      throw new Error('Invalid storage key');
    }
    return `/formula/${parts.join('/')}`;
  }
}
