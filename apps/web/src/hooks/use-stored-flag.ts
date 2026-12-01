'use client';

import { useCallback, useSyncExternalStore } from 'react';

/** Components of this tab: the browser's `storage` event reaches only the other tabs. */
const listeners = new Set<() => void>();
/** Choices the browser refused to store (blocked or full storage): they last until a reload. */
const unsaved = new Map<string, boolean>();

function read(key: string): boolean {
  const kept = unsaved.get(key);
  if (kept !== undefined) return kept;
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function write(key: string, value: boolean): void {
  try {
    if (value) window.localStorage.setItem(key, '1');
    else window.localStorage.removeItem(key);
    unsaved.delete(key);
  } catch {
    unsaved.set(key, value);
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

/**
 * An on/off choice remembered in this browser (`localStorage`), so it survives a reload. It is
 * `false` on the server and during hydration. Every key must be listed in `COOKIE_CATALOG`.
 */
export function useStoredFlag(key: string): [boolean, (value: boolean) => void] {
  const value = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => false,
  );
  const setValue = useCallback((next: boolean) => write(key, next), [key]);
  return [value, setValue];
}
