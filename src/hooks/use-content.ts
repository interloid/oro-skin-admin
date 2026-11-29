import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { JsonObject, PageJson } from '@/lib/content';
import { queryKeys } from '@/lib/query-client';

/** `GET /admin/pages`: slug, title and last save of every page */
export function usePages() {
  return useQuery({ queryKey: queryKeys.pageList, queryFn: ({ signal }) => api.admin.pages(signal) });
}

/**
 * `GET /admin/pages/:slug`. The editor works on a copy of this answer, so it is never refetched behind
 * the admin's back: `staleTime` is endless and the copy is replaced only by a save or a reload.
 */
export function usePage(slug: string) {
  return useQuery({
    queryKey: queryKeys.page(slug),
    queryFn: ({ signal }) => api.admin.page(slug, signal),
    enabled: slug !== '',
    staleTime: Infinity,
    gcTime: 0,
  });
}

/** `PUT /admin/pages/:slug`: replaces the whole page and answers what is stored now */
export function useReplacePage(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (page: PageJson) => api.admin.replacePage(slug, page),
    onSuccess: (page) => {
      queryClient.setQueryData(queryKeys.page(slug), page);
      void queryClient.invalidateQueries({ queryKey: queryKeys.pageList });
      void queryClient.invalidateQueries({ queryKey: queryKeys.audit });
    },
  });
}

/** `GET /admin/site`. Like a page, it is read once and then only changed by a save or a reload. */
export function useSite() {
  return useQuery({
    queryKey: queryKeys.site,
    queryFn: ({ signal }) => api.admin.site(signal),
    staleTime: Infinity,
    gcTime: 0,
  });
}

/** `PUT /admin/site`: replaces the whole site object. The currency may change, so the summary is read again. */
export function useReplaceSite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (site: JsonObject) => api.admin.replaceSite(site),
    onSuccess: (site) => {
      queryClient.setQueryData(queryKeys.site, site);
      void queryClient.invalidateQueries({ queryKey: queryKeys.summary });
      void queryClient.invalidateQueries({ queryKey: queryKeys.audit });
    },
  });
}
