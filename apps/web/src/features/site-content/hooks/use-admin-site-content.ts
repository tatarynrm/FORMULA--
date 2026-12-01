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
    // The editor keeps its own draft, so refetching in the background would only get in the way.
    refetchOnWindowFocus: false,
  });
}

/**
 * Saving and resetting a section. Both resolve to `true` when the public pages already show the
 * change, `false` when they will pick it up a little later.
 */
export function useSiteContentMutations() {
  const queryClient = useQueryClient();

  const apply = async (content: AdminSiteContent) => {
    queryClient.setQueryData(KEY, content);
    // The change is saved already: a failed refresh of the pages is not a failed save.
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
