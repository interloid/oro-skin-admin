import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { api, type OrderChanges, type PageQuery } from '@/lib/api';
import type { NoteBody } from '@/lib/order-events';
import { queryKeys } from '@/lib/query-client';
import type { Order } from '@/lib/schemas';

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
 * Puts the order a write answered into the cache, and reads again what else may show the old one.
 *
 * The API finds an order whatever the letter case of the id, so the screen may hold the same order
 * under the id of its address ("oro-1832") and not under `order.id` ("ORO-1832"). Every cached single
 * order with this id gets the answer, whichever key it sits under.
 */
function cacheOrder(queryClient: QueryClient, order: Order): void {
  queryClient.setQueryData(queryKeys.order(order.id), order);
  queryClient.setQueriesData<Order>(
    {
      queryKey: [...queryKeys.orders, 'one'],
      predicate: (query) => (query.state.data as Order | undefined)?.id === order.id,
    },
    order,
  );
  void queryClient.invalidateQueries({ queryKey: [...queryKeys.orders, 'list'] });
  void queryClient.invalidateQueries({ queryKey: queryKeys.customers });
  void queryClient.invalidateQueries({ queryKey: queryKeys.audit });
}

/**
 * `PATCH /admin/orders/:id`. The answer is the order after the change, with the timeline event a new
 * status or tracking number wrote: it replaces the cached order.
 */
export function useUpdateOrder(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes: OrderChanges) => api.admin.updateOrder(id, changes),
    onSuccess: (order, changes) => {
      cacheOrder(queryClient, order);
      if (changes.status !== undefined) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.summary });
        // Cancelling puts the stock back
        void queryClient.invalidateQueries({ queryKey: queryKeys.products });
      }
    },
  });
}

/** `POST /admin/orders/:id/events`: a note for the timeline. The answer is the whole order. */
export function useAddOrderEvent(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (note: NoteBody) => api.admin.addOrderEvent(id, note),
    onSuccess: (order) => cacheOrder(queryClient, order),
  });
}
