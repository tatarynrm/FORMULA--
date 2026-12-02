'use client';

import { useCallback, useSyncExternalStore } from 'react';

/** Компоненти цієї вкладки: подія `storage` браузера доходить лише до інших вкладок. */
const listeners = new Set<() => void>();
/** Вибір, який браузер відмовився зберегти (сховище заблоковане або повне): діє до перезавантаження. */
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
 * Перемикач увімк/вимк, який запам'ятовується в цьому браузері (`localStorage`), тож переживає
 * перезавантаження. На сервері й під час гідратації він `false`. Кожен ключ має бути в `COOKIE_CATALOG`.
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
