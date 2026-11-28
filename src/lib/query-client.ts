import { QueryClient } from '@tanstack/react-query';
import { isApiError } from './http';

/**
 * Only a network failure or a server error is worth one more try. A 4xx will not change by asking again,
 * a 429 must not be hammered, and a 401 has already been through the refresh-and-retry of `http.ts`.
 */
function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= 1) return false;
  if (!isApiError(error)) return false;
  return error.kind === 'network' || error.status >= 500;
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: shouldRetry, staleTime: 30_000, refetchOnWindowFocus: false },
      mutations: { retry: false },
    },
  });
}

export const queryKeys = {
  me: ['auth', 'me'] as const,
  summary: ['admin', 'summary'] as const,
  users: ['admin', 'users'] as const,
  customers: ['admin', 'customers'] as const,
  orders: ['admin', 'orders'] as const,
};
