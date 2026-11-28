import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-client';

/** `GET /admin/summary`. Mutations for this resource belong in this file when the API has them. */
export function useSummary() {
  return useQuery({ queryKey: queryKeys.summary, queryFn: ({ signal }) => api.admin.summary(signal) });
}
