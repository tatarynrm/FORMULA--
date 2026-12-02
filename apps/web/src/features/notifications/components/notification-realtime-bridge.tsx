'use client';

import { useNotificationsRealtime } from '../hooks/use-notifications';

/** Keeps notification cache synchronized once for the whole cabinet. */
export function NotificationRealtimeBridge() {
  useNotificationsRealtime();
  return null;
}
