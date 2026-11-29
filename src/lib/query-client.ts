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

/**
 * Lists are `[..., 'list', query]` and single rows `[..., 'one', id]`, so `['admin', 'orders']`
 * names every order answer at once when a write must refresh them.
 */
export const queryKeys = {
  me: ['auth', 'me'] as const,
  summary: ['admin', 'summary'] as const,
  users: ['admin', 'users'] as const,
  customers: ['admin', 'customers'] as const,
  customerList: ['admin', 'customers', 'list'] as const,
  customer: (id: number) => ['admin', 'customers', 'one', id] as const,
  customerOrders: (id: number) => ['admin', 'customers', 'one', id, 'orders'] as const,
  customerAddresses: (id: number) => ['admin', 'customers', 'one', id, 'addresses'] as const,
  orders: ['admin', 'orders'] as const,
  orderList: (query: object) => ['admin', 'orders', 'list', query] as const,
  order: (id: string) => ['admin', 'orders', 'one', id] as const,
  products: ['admin', 'products'] as const,
  productList: (query: object) => ['admin', 'products', 'list', query] as const,
  product: (handle: string) => ['admin', 'products', 'one', handle] as const,
  collections: ['admin', 'collections'] as const,
  collectionList: ['admin', 'collections', 'list'] as const,
  collection: (handle: string) => ['admin', 'collections', 'one', handle] as const,
  articles: ['admin', 'articles'] as const,
  articleList: (query: object) => ['admin', 'articles', 'list', query] as const,
  article: (handle: string) => ['admin', 'articles', 'one', handle] as const,
  pages: ['admin', 'pages'] as const,
  pageList: ['admin', 'pages', 'list'] as const,
  page: (slug: string) => ['admin', 'pages', 'one', slug] as const,
  /** Every page with its sections, read only to offer the section types in use */
  sectionTypes: ['admin', 'section-types'] as const,
  site: ['admin', 'site'] as const,
  audit: ['admin', 'audit'] as const,
  auditList: (query: object) => ['admin', 'audit', 'list', query] as const,
};
