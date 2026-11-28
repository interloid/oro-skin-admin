import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-client';

/** `GET /admin/users`. Mutations for this resource belong in this file when the API has them. */
export function useUsers() {
  return useQuery({ queryKey: queryKeys.users, queryFn: ({ signal }) => api.admin.users(signal) });
}
