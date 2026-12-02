'use server';

import { revalidatePath, updateTag } from 'next/cache';
import { headers } from 'next/headers';

import { SITE_CONTENT_TAG, serverApiUrl } from './server';

/**
 * Показує збережену зміну на публічних сторінках одразу. Server action може викликати будь-хто,
 * тому спершу питаємо api з cookie викликача, чи це адмін цього розділу.
 * Повертає `false`, коли сторінки натомість оновляться самі трохи згодом.
 */
export async function refreshPublicSite(): Promise<boolean> {
  try {
    const cookie = (await headers()).get('cookie') ?? '';
    const response = await fetch(`${serverApiUrl()}/admin/site-content`, {
      headers: { cookie },
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return false;
  } catch {
    return false;
  }

  updateTag(SITE_CONTENT_TAG);
  revalidatePath('/');
  revalidatePath('/privacy');
  return true;
}
