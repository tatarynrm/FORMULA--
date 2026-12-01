'use server';

import { revalidatePath, updateTag } from 'next/cache';
import { headers } from 'next/headers';

import { SITE_CONTENT_TAG, serverApiUrl } from './server';

/**
 * Shows a saved change on the public pages at once. A server action can be called by anyone, so
 * it first asks the api, with the caller's cookies, whether this is an admin of the section.
 * Returns `false` when the pages will refresh by themselves a little later instead.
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
