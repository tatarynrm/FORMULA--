import { z } from 'zod';

import {
  ACTIVE_OPTIONAL,
  CONSENT_COOKIE,
  CONSENT_MAX_AGE_DAYS,
  CONSENT_VERSION,
  COOKIE_CATALOG,
  type OptionalCategory,
} from './constants';

/**
 * Вибір відвідувача зберігається у first-party cookie (не в localStorage), щоб він жив як будь-яка
 * інша cookie і згодом його можна було читати на сервері. `c` тримає одне так/ні на кожну необов'язкову категорію.
 */
const recordSchema = z.object({
  /** `CONSENT_VERSION` на момент вибору. */
  v: z.number(),
  /** Коли зробили вибір, мс від epoch. */
  t: z.number(),
  c: z.record(z.string(), z.boolean()),
});

export type ConsentRecord = z.infer<typeof recordSchema>;

export interface ConsentSnapshot {
  /** `false` на сервері й під час гідрації: банер не повинен блимати для тих, хто вже обрав. */
  ready: boolean;
  record: ConsentRecord | null;
  /** Вибір існує, не старший за ліміт, має поточну версію і покриває кожну категорію. */
  decided: boolean;
  settingsOpen: boolean;
}

export const SERVER_SNAPSHOT: ConsentSnapshot = {
  ready: false,
  record: null,
  decided: false,
  settingsOpen: false,
};

const DAY_MS = 86_400_000;

let settingsOpen = false;
let current: ConsentSnapshot = SERVER_SNAPSHOT;
let cachedRaw: string | undefined;
let cachedRecord: ConsentRecord | null = null;
const listeners = new Set<() => void>();

function readCookie(name: string): string | undefined {
  const prefix = `${name}=`;
  return document.cookie
    .split('; ')
    .find((part) => part.startsWith(prefix))
    ?.slice(prefix.length);
}

/** Парсить cookie один раз для кожного окремого значення, тож React отримує той самий об'єкт, поки нічого не змінилось. */
function readRecord(): ConsentRecord | null {
  const raw = readCookie(CONSENT_COOKIE);
  if (raw === cachedRaw) return cachedRecord;
  cachedRaw = raw;
  cachedRecord = null;
  if (raw) {
    try {
      const parsed = recordSchema.safeParse(JSON.parse(decodeURIComponent(raw)));
      if (parsed.success) cachedRecord = parsed.data;
    } catch {
      // Зламана cookie це те саме, що її відсутність: відвідувача питаємо знову.
    }
  }
  return cachedRecord;
}

function isUsable(record: ConsentRecord | null): record is ConsentRecord {
  if (!record || record.v !== CONSENT_VERSION) return false;
  if (Date.now() - record.t > CONSENT_MAX_AGE_DAYS * DAY_MS) return false;
  // Про категорію, додану після того, як зробили вибір, треба питати окремо.
  return ACTIVE_OPTIONAL.every((category) => category in record.c);
}

export function getSnapshot(): ConsentSnapshot {
  const record = readRecord();
  const decided = isUsable(record);
  if (
    current.ready &&
    current.record === record &&
    current.decided === decided &&
    current.settingsOpen === settingsOpen
  ) {
    return current;
  }
  current = { ready: true, record, decided, settingsOpen };
  return current;
}

function notify(): void {
  for (const listener of listeners) listener();
}

let watching = false;

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (!watching && typeof window !== 'undefined') {
    watching = true;
    // Вибір, зроблений в іншій вкладці, з'являється тут, коли відвідувач повертається до цієї.
    window.addEventListener('focus', notify);
    document.addEventListener('visibilitychange', notify);
  }
  return () => {
    listeners.delete(listener);
  };
}

function writeRecord(record: ConsentRecord): void {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie =
    `${CONSENT_COOKIE}=${encodeURIComponent(JSON.stringify(record))}` +
    `; Max-Age=${CONSENT_MAX_AGE_DAYS * 86_400}; Path=/; SameSite=Lax${secure}`;
}

/** Видаляє cookie на цьому хості та на кожному батьківському домені, для якого її могли виставити. */
function expireCookie(name: string): void {
  const host = window.location.hostname;
  const labels = host.split('.');
  const domains = new Set<string | undefined>([undefined, host]);
  for (let index = 0; index < labels.length - 1; index += 1) {
    domains.add(`.${labels.slice(index).join('.')}`);
  }
  for (const domain of domains) {
    document.cookie =
      `${name}=; Max-Age=0; Path=/; SameSite=Lax` + (domain ? `; Domain=${domain}` : '');
  }
}

/** Те, від чого відвідувач відмовився, не повинно лишатись у браузері від попереднього "так". */
function purgeRefused(choices: Record<string, boolean>): void {
  for (const item of COOKIE_CATALOG) {
    if (item.category === 'necessary' || choices[item.category]) continue;
    if (item.storage === 'cookie') expireCookie(item.id);
    else window.localStorage.removeItem(item.id);
  }
}

/** Зберігає вибір. Категорії, яких немає у списку, вважаються відхиленими. */
export function saveConsent(choices: Partial<Record<OptionalCategory, boolean>>): void {
  const answers: Record<string, boolean> = {};
  for (const category of ACTIVE_OPTIONAL) answers[category] = choices[category] === true;
  writeRecord({ v: CONSENT_VERSION, t: Date.now(), c: answers });
  purgeRefused(answers);
  settingsOpen = false;
  notify();
}

export function acceptAll(): void {
  saveConsent(Object.fromEntries(ACTIVE_OPTIONAL.map((category) => [category, true])));
}

export function rejectOptional(): void {
  saveConsent({});
}

export function openSettings(): void {
  settingsOpen = true;
  notify();
}

export function closeSettings(): void {
  settingsOpen = false;
  notify();
}
