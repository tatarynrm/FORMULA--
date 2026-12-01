// Server side only: the published testimonials for the server rendered landing page.
import type { PublicTestimonial } from '@formula/shared';

import { serverApiUrl } from '@/features/site-content/server';

/** `undefined` when the api cannot be asked: the browser then loads them itself. */
export async function getPublicTestimonials(): Promise<PublicTestimonial[] | undefined> {
  if (process.env.NEXT_PHASE === 'phase-production-build') return undefined;
  try {
    const response = await fetch(`${serverApiUrl()}/testimonials`, {
      next: { revalidate: 30 },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return undefined;
    return ((await response.json()) as { data: PublicTestimonial[] }).data;
  } catch {
    return undefined;
  }
}
