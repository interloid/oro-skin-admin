import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-client';

/** `GET /admin/customers`. Mutations for this resource belong in this file when the API has them. */
export function useCustomers() {
  return useQuery({ queryKey: queryKeys.customers, queryFn: ({ signal }) => api.admin.customers(signal) });
}
