import type { AdminSiteContent, SiteSectionKey } from '@formula/shared';

import { apiFetch } from '@/lib/api-client';

/** Редагування текстів публічного сайту (розділ адмінки `site`). */
export const siteContentApi = {
  list: () => apiFetch<AdminSiteContent>('/admin/site-content'),

  save: (section: SiteSectionKey, data: unknown) =>
    apiFetch<AdminSiteContent>(`/admin/site-content/${section}`, { method: 'PUT', body: { data } }),

  reset: (section: SiteSectionKey) =>
    apiFetch<AdminSiteContent>(`/admin/site-content/${section}`, { method: 'DELETE' }),
};
