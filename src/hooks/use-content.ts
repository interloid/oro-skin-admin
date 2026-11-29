import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { newPage, sectionTypes, type JsonObject, type PageJson } from '@/lib/content';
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

/**
 * `POST /admin/pages`: makes the page and answers what is stored. With `copyFrom`, that page is read
 * first and sent back whole under the new slug and title (one read, then the write).
 */
export function useCreatePage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ slug, title, copyFrom }: { slug: string; title: string; copyFrom?: string }) => {
      const source = copyFrom ? await api.admin.page(copyFrom) : undefined;
      return api.admin.createPage(newPage(slug, title, source));
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.pageList });
      void queryClient.invalidateQueries({ queryKey: queryKeys.sectionTypes });
      void queryClient.invalidateQueries({ queryKey: queryKeys.audit });
    },
  });
}

/** `DELETE /admin/pages/:slug`. The cached page is dropped, not read again: it is gone. */
export function useDeletePage(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.admin.deletePage(slug),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: queryKeys.page(slug) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.pageList });
      void queryClient.invalidateQueries({ queryKey: queryKeys.audit });
    },
  });
}

/**
 * The section types the pages of the shop use, to offer when a section is added. The list of pages
 * carries no sections, so every page is read once (one request each) and the answer is kept for five
 * minutes. It is asked for only when the "add a section" form is opened. It has a key of its own, so it
 * never touches the copy an editor works on.
 */
export function useSectionTypes(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.sectionTypes,
    queryFn: async ({ signal }) => {
      const list = await api.admin.pages(signal);
      const pages = await Promise.all(list.map((page) => api.admin.page(page.slug, signal)));
      return sectionTypes(pages);
    },
    enabled,
    staleTime: 5 * 60_000,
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
