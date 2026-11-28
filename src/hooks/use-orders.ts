import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-client';

/** `GET /admin/orders`. Mutations for this resource belong in this file when the API has them. */
export function useOrders() {
  return useQuery({ queryKey: queryKeys.orders, queryFn: ({ signal }) => api.admin.orders(signal) });
}
