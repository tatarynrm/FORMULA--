import type { MetadataRoute } from 'next';

import { absoluteUrl } from '@/lib/site';

// Лише публічні сторінки, які індексуються. Якорі секцій (/#faq) не є окремими URL, тому їх немає в списку.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: absoluteUrl('/'), changeFrequency: 'weekly', priority: 1 },
    { url: absoluteUrl('/privacy'), changeFrequency: 'yearly', priority: 0.2 },
  ];
}
