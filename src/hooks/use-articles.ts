import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type PageQuery } from '@/lib/api';
import type { ArticleChanges, NewArticleBody } from '@/lib/articles';
import { queryKeys } from '@/lib/query-client';

/** `GET /admin/articles`: one page, newest first. The page before stays on screen while the next loads. */
export function useArticles(query: PageQuery & { q?: string }) {
  return useQuery({
    queryKey: queryKeys.articleList(query),
    queryFn: ({ signal }) => api.admin.articles(query, signal),
    placeholderData: keepPreviousData,
  });
}

/** `GET /admin/articles/:handle`. Read once per visit, like a page: the editor is never refreshed under the admin. */
export function useArticle(handle: string) {
  return useQuery({
    queryKey: queryKeys.article(handle),
    queryFn: ({ signal }) => api.admin.article(handle, signal),
    enabled: handle !== '',
    staleTime: Infinity,
    gcTime: 0,
  });
}

function useRefresh() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: [...queryKeys.articles, 'list'] });
    void queryClient.invalidateQueries({ queryKey: queryKeys.audit });
  };
}

/** `POST /admin/articles` */
export function useCreateArticle() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: NewArticleBody) => api.admin.createArticle(body),
    onSuccess: refresh,
  });
}

/** `PATCH /admin/articles/:handle`: answers the article as it is stored now */
export function useUpdateArticle(handle: string) {
  const queryClient = useQueryClient();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (changes: ArticleChanges) => api.admin.updateArticle(handle, changes),
    onSuccess: (article) => {
      queryClient.setQueryData(queryKeys.article(handle), article);
      refresh();
    },
  });
}

/** `DELETE /admin/articles/:handle`. The cached row is dropped, not read again: it is gone. */
export function useDeleteArticle(handle: string) {
  const queryClient = useQueryClient();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: () => api.admin.deleteArticle(handle),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: queryKeys.article(handle) });
      refresh();
    },
  });
}
