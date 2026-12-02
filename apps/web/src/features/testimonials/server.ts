// Лише серверна частина: опубліковані відгуки для лендингу, що рендериться на сервері.
import type { PublicTestimonial } from '@formula/shared';

import { serverApiUrl } from '@/features/site-content/server';

/** `undefined`, коли api не вдалося опитати: тоді браузер вантажить їх сам. */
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
