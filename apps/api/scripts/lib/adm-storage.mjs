import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rename } from 'node:fs/promises';
import { dirname } from 'node:path';
import { pipeline } from 'node:stream/promises';

export function openAdmStorage() {
  const host = process.env.ADM_STORAGE_HOST;
  const username = process.env.ADM_STORAGE_USER;
  const password = process.env.ADM_STORAGE_PASSWORD;
  if (!host || !username || !password) {
    throw new Error('Set ADM_STORAGE_HOST, ADM_STORAGE_USER and ADM_STORAGE_PASSWORD first');
  }

  const baseUrl = `https://${host.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
  let token;
  let tokenExpiresAt = 0;

  function storagePath(key) {
    const parts = key.replaceAll('\\', '/').split('/');
    if (parts.some((part) => !part || part === '.' || part === '..')) {
      throw new Error(`Invalid storage key: ${key}`);
    }
    return `/formula/${parts.join('/')}`;
  }

  async function getToken() {
    if (token && Date.now() < tokenExpiresAt) return token;
    const form = new FormData();
    form.set('login', username);
    form.set('password', password);
    form.set('remember', '1');
    const response = await fetch(new URL('/~/api/auth', baseUrl), { method: 'PUT', body: form });
    if (!response.ok)
      throw new Error(`ADM.Tools storage authentication failed (HTTP ${response.status})`);
    const body = await response.json();
    if (!body.data?.token) throw new Error('ADM.Tools storage returned no API token');
    token = body.data.token;
    tokenExpiresAt = body.data.till
      ? body.data.till * 1000 - 60_000
      : Date.now() + 6 * 60 * 60 * 1000;
    return token;
  }

  async function api(path, init = {}, allowNotFound = false) {
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${await getToken()}`);
    let response = await fetch(new URL(path, baseUrl), { ...init, headers });
    if (response.status === 401) {
      token = undefined;
      headers.set('Authorization', `Bearer ${await getToken()}`);
      response = await fetch(new URL(path, baseUrl), { ...init, headers });
    }
    if (!response.ok && !(allowNotFound && response.status === 404)) {
      throw new Error(`ADM.Tools storage request failed (HTTP ${response.status})`);
    }
    return response;
  }

  async function ensureDirectory(path) {
    const parts = path.split('/').filter(Boolean);
    let current = '';
    for (const part of parts) {
      current += `/${part}`;
      const url = new URL('/~/api/file', baseUrl);
      url.searchParams.set('path', current);
      const exists = await api(url.pathname + url.search, { method: 'HEAD' }, true);
      if (exists.status === 404) {
        const form = new FormData();
        form.set('path', current);
        const created = await api('/~/api/directory', { method: 'PUT', body: form }, true);
        if (!created.ok) {
          const verify = await api(url.pathname + url.search, { method: 'HEAD' }, true);
          if (verify.status === 404)
            throw new Error(`Could not create storage directory ${current}`);
        }
      }
    }
  }

  return {
    async size(key) {
      const url = new URL('/~/api/file', baseUrl);
      url.searchParams.set('path', storagePath(key));
      const response = await api(url.pathname + url.search, { method: 'HEAD' }, true);
      if (response.status === 404) return null;
      const size = response.headers.get('x-stat-size');
      return size === null ? null : Number(size);
    },
    async upload(localPath, key) {
      const path = storagePath(key);
      await ensureDirectory(dirname(path));
      const url = new URL('/~/api/file', baseUrl);
      url.searchParams.set('path', path);
      url.searchParams.set('overwrite', '1');
      const response = await fetch(url, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${await getToken()}` },
        body: createReadStream(localPath),
        duplex: 'half',
      });
      if (!response.ok) throw new Error(`Upload failed (HTTP ${response.status})`);
    },
    async download(key, localPath) {
      const url = new URL('/~/api/link', baseUrl);
      url.searchParams.set('path', storagePath(key));
      url.searchParams.set('time', String(Math.floor(Date.now() / 1000) + 3600));
      const response = await api(url.pathname + url.search);
      const body = await response.json();
      if (!body.data?.url || !body.data.url.startsWith(`${baseUrl}/`)) {
        throw new Error('ADM.Tools storage did not return a valid download link');
      }
      const file = await fetch(body.data.url);
      if (!file.ok || !file.body) throw new Error(`Download failed (HTTP ${file.status})`);
      await mkdir(dirname(localPath), { recursive: true });
      await pipeline(file.body, createWriteStream(`${localPath}.part`));
      await rename(`${localPath}.part`, localPath);
    },
    async remove(key) {
      const url = new URL('/~/api/file', baseUrl);
      url.searchParams.set('path', storagePath(key));
      await api(url.pathname + url.search, { method: 'DELETE' });
    },
  };
}
