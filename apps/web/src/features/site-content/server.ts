// Server side only: used by server components and server actions.
import { type SiteContent, type SiteContentOverrides, mergeSiteContent } from '@formula/shared';
import { cache } from 'react';

import { env } from '@/lib/env';

import { defaultSiteContent } from './defaults';

/** The longest a saved change may take to appear when the instant refresh did not run. */
export const SITE_CONTENT_REVALIDATE_SECONDS = 30;
export const SITE_CONTENT_TAG = 'site-content';

/** In Docker the web container reaches the api directly (`API_INTERNAL_URL`), not through nginx. */
export function serverApiUrl(): string {
  return process.env.API_INTERNAL_URL || env.NEXT_PUBLIC_API_URL;
}

/** The current texts. Throws when the api cannot be asked. */
export const getSiteContentOrThrow = cache(async (): Promise<SiteContent> => {
  // There is no api while the Docker image is being built: the page is built with the default
  // texts and picks up the saved ones on the first revalidation.
  if (process.env.NEXT_PHASE === 'phase-production-build') return defaultSiteContent;

  const response = await fetch(`${serverApiUrl()}/site-content`, {
    next: { revalidate: SITE_CONTENT_REVALIDATE_SECONDS, tags: [SITE_CONTENT_TAG] },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`Site content request failed (${response.status})`);

  const body = (await response.json()) as { data: SiteContentOverrides };
  return mergeSiteContent(defaultSiteContent, body.data);
});

/** For the header and footer, which must render even while the api is down. */
export async function getSiteContent(): Promise<SiteContent> {
  try {
    return await getSiteContentOrThrow();
  } catch {
    return defaultSiteContent;
  }
}

/**
 * For the landing page itself. In production a failure is passed on: Next.js then keeps serving
 * the last good page instead of caching one with the default texts. In development the page
 * opens with the defaults, so the web app works without the api.
 */
export function getLandingContent(): Promise<SiteContent> {
  return process.env.NODE_ENV === 'production' ? getSiteContentOrThrow() : getSiteContent();
}
