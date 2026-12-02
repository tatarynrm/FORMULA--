'use client';

import type { AdminSiteContent, SiteSectionKey } from '@formula/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { refreshPublicSite } from '../actions';
import { siteContentApi } from '../api/site-content-api';

const KEY = ['admin', 'site-content'] as const;

export function useAdminSiteContent() {
  return useQuery({
    queryKey: KEY,
    queryFn: siteContentApi.list,
    // Редактор тримає власну чернетку, тож фонове перезавантаження лише заважало б.
    refetchOnWindowFocus: false,
  });
}

/**
 * Збереження і скидання розділу. Обидва повертають `true`, коли публічні сторінки вже показують
 * зміну, і `false`, коли підхоплять її трохи пізніше.
 */
export function useSiteContentMutations() {
  const queryClient = useQueryClient();

  const apply = async (content: AdminSiteContent) => {
    queryClient.setQueryData(KEY, content);
    // Зміну вже збережено: невдале оновлення сторінок не означає невдале збереження.
    return refreshPublicSite().catch(() => false);
  };

  return {
    save: useMutation({
      mutationFn: async ({ section, data }: { section: SiteSectionKey; data: unknown }) =>
        apply(await siteContentApi.save(section, data)),
    }),
    reset: useMutation({
      mutationFn: async (section: SiteSectionKey) => apply(await siteContentApi.reset(section)),
    }),
  };
}
