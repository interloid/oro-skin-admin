import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { CollectionChanges, NewCollectionBody } from '@/lib/collections';
import { queryKeys } from '@/lib/query-client';

/** `GET /admin/collections`: every collection in the storefront's order */
export function useCollections() {
  return useQuery({
    queryKey: queryKeys.collectionList,
    queryFn: ({ signal }) => api.admin.collections(signal),
  });
}

/**
 * `GET /admin/collections/:handle`. The editor works on a copy of this answer (the product order above
 * all), so it is not read again behind the admin's back: only a save or a reload replaces it.
 */
export function useCollection(handle: string) {
  return useQuery({
    queryKey: queryKeys.collection(handle),
    queryFn: ({ signal }) => api.admin.collection(handle, signal),
    enabled: handle !== '',
    staleTime: Infinity,
    gcTime: 0,
  });
}

/** A change of a collection moves products in and out of it: the products show their collections. */
function useRefresh() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.collectionList });
    void queryClient.invalidateQueries({ queryKey: queryKeys.products });
    void queryClient.invalidateQueries({ queryKey: queryKeys.audit });
  };
}

/** `POST /admin/collections` */
export function useCreateCollection() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: NewCollectionBody) => api.admin.createCollection(body),
    onSuccess: refresh,
  });
}

/** `PATCH /admin/collections/:handle`: answers the collection as it is stored now */
export function useUpdateCollection(handle: string) {
  const queryClient = useQueryClient();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (changes: CollectionChanges) => api.admin.updateCollection(handle, changes),
    onSuccess: (collection) => {
      queryClient.setQueryData(queryKeys.collection(handle), collection);
      refresh();
    },
  });
}

/** `DELETE /admin/collections/:handle`. The cached row is dropped, not read again: it is gone. */
export function useDeleteCollection(handle: string) {
  const queryClient = useQueryClient();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: () => api.admin.deleteCollection(handle),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: queryKeys.collection(handle) });
      refresh();
    },
  });
}
