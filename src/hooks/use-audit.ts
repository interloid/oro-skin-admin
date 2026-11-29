import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api, type PageQuery } from '@/lib/api';
import { queryKeys } from '@/lib/query-client';

/** `GET /admin/audit-log`: one page, newest first. The log is written by the API only. */
export function useAuditLog(query: PageQuery) {
  return useQuery({
    queryKey: queryKeys.auditList(query),
    queryFn: ({ signal }) => api.admin.auditLog(query, signal),
    placeholderData: keepPreviousData,
  });
}
