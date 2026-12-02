'use client';

import { useSyncExternalStore } from 'react';

import {
  acceptAll,
  closeSettings,
  getSnapshot,
  openSettings,
  rejectOptional,
  saveConsent,
  SERVER_SNAPSHOT,
  subscribe,
} from '../consent-store';
import { CONSENT_MODE, type ConsentCategory } from '../constants';

const getServerSnapshot = () => SERVER_SNAPSHOT;

/**
 * Вибір cookie відвідувача. `hasConsent('analytics')` це єдине питання, яке мусить поставити
 * скрипт, піксель чи embed перед стартом; строго необхідні cookie дозволені завжди.
 * Поки браузер не спитали (або на сервері), кожна необов'язкова категорія вважається відхиленою.
 */
export function useConsent() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const hasConsent = (category: ConsentCategory): boolean =>
    category === 'necessary' || (snapshot.decided && snapshot.record?.c[category] === true);

  return {
    ready: snapshot.ready,
    decided: snapshot.decided,
    record: snapshot.record,
    settingsOpen: snapshot.settingsOpen,
    mode: CONSENT_MODE,
    hasConsent,
    acceptAll,
    rejectOptional,
    save: saveConsent,
    openSettings,
    closeSettings,
  };
}
