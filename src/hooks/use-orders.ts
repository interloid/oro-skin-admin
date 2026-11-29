import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type OrderChanges, type PageQuery } from '@/lib/api';
import { queryKeys } from '@/lib/query-client';

/** `GET /admin/orders/search`: one page, newest first. The page before stays on screen while the next loads. */
export function useOrderSearch(query: PageQuery & { status?: string; q?: string }) {
  return useQuery({
    queryKey: queryKeys.orderList(query),
    queryFn: ({ signal }) => api.admin.searchOrders(query, signal),
    placeholderData: keepPreviousData,
  });
}

/** `GET /admin/orders/:id` */
export function useOrder(id: string) {
  return useQuery({
    queryKey: queryKeys.order(id),
    queryFn: ({ signal }) => api.admin.order(id, signal),
    enabled: id !== '',
  });
}

/**
 * `PATCH /admin/orders/:id`. The answer is the order after the change: it replaces the cached order, and
 * everything that may show the old one is read again.
 */
export function useUpdateOrder(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes: OrderChanges) => api.admin.updateOrder(id, changes),
    onSuccess: (order, changes) => {
      queryClient.setQueryData(queryKeys.order(id), order);
      void queryClient.invalidateQueries({ queryKey: [...queryKeys.orders, 'list'] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.customers });
      void queryClient.invalidateQueries({ queryKey: queryKeys.audit });
      if (changes.status !== undefined) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.summary });
        // Cancelling puts the stock back
        void queryClient.invalidateQueries({ queryKey: queryKeys.products });
      }
    },
  });
}
