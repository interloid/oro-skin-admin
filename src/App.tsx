import * as Sentry from '@sentry/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { lazy, Suspense, useState, type ComponentType } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { AuthProvider } from '@/auth/auth-provider';
import { RequireAdmin } from '@/auth/require-admin';
import { AppLayout } from '@/components/app-layout';
import { ScreenError, ScreenLoading } from '@/components/states';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { createQueryClient } from '@/lib/query-client';

/**
 * Every screen is its own chunk, loaded when it is first opened. The frame (sign-in check, sidebar) and
 * the libraries are in the first chunks; `AppLayout` shows a loading line while a screen arrives.
 */
function screen<Module, Name extends keyof Module>(load: () => Promise<Module>, name: Name) {
  return lazy(async () => ({ default: (await load())[name] as ComponentType }));
}

const SignInPage = screen(() => import('@/pages/sign-in'), 'SignInPage');
const DashboardPage = screen(() => import('@/pages/dashboard'), 'DashboardPage');
const OrdersPage = screen(() => import('@/pages/orders'), 'OrdersPage');
const OrderDetailPage = screen(() => import('@/pages/order-detail'), 'OrderDetailPage');
const CustomersPage = screen(() => import('@/pages/customers'), 'CustomersPage');
const CustomerDetailPage = screen(() => import('@/pages/customer-detail'), 'CustomerDetailPage');
const ProductsPage = screen(() => import('@/pages/products'), 'ProductsPage');
const ProductDetailPage = screen(() => import('@/pages/product-detail'), 'ProductDetailPage');
const ProductNewPage = screen(() => import('@/pages/product-new'), 'ProductNewPage');
const CollectionsPage = screen(() => import('@/pages/collections'), 'CollectionsPage');
const CollectionDetailPage = screen(() => import('@/pages/collection-detail'), 'CollectionDetailPage');
const CollectionNewPage = screen(() => import('@/pages/collection-new'), 'CollectionNewPage');
const ArticlesPage = screen(() => import('@/pages/articles'), 'ArticlesPage');
const ArticleDetailPage = screen(() => import('@/pages/article-detail'), 'ArticleDetailPage');
const ArticleNewPage = screen(() => import('@/pages/article-new'), 'ArticleNewPage');
const PageNewPage = screen(() => import('@/pages/page-new'), 'PageNewPage');
const ContentPagesPage = screen(() => import('@/pages/content-pages'), 'ContentPagesPage');
const PageEditorPage = screen(() => import('@/pages/page-editor'), 'PageEditorPage');
const SiteSettingsPage = screen(() => import('@/pages/site-settings'), 'SiteSettingsPage');
const AuditLogPage = screen(() => import('@/pages/audit-log'), 'AuditLogPage');
const UsersPage = screen(() => import('@/pages/users'), 'UsersPage');
const NotFoundPage = screen(() => import('@/pages/not-found'), 'NotFoundPage');

/**
 * A data router (`createBrowserRouter`), because the unsaved-changes guard needs `useBlocker`.
 * The routes use no loaders: data comes from TanStack Query in the screens. Wrapped by Sentry so traces
 * are named by route (a no-op while Sentry is off, see src/instrument.ts).
 */
const router = Sentry.wrapCreateBrowserRouter(createBrowserRouter)([
  {
    path: '/sign-in',
    errorElement: <ScreenError full />,
    element: (
      <Suspense fallback={<ScreenLoading full />}>
        <SignInPage />
      </Suspense>
    ),
  },
  {
    element: <RequireAdmin />,
    errorElement: <ScreenError full />,
    children: [
      {
        element: <AppLayout />,
        children: [
          {
            // A screen that fails is replaced by a message inside the frame: the sidebar stays
            errorElement: <ScreenError />,
            children: [
              { index: true, element: <DashboardPage /> },
              { path: 'orders', element: <OrdersPage /> },
              { path: 'orders/:orderId', element: <OrderDetailPage /> },
              { path: 'customers', element: <CustomersPage /> },
              {
                path: 'customers/:customerId',
                element: <CustomerDetailPage />,
              },
              { path: 'products', element: <ProductsPage /> },
              { path: 'products/:handle', element: <ProductDetailPage /> },
              // The "new" screens are not under their list (`products/new`): `new` is a handle a
              // product, a collection, an article or a page may have.
              { path: 'new-product', element: <ProductNewPage /> },
              { path: 'collections', element: <CollectionsPage /> },
              { path: 'collections/:handle', element: <CollectionDetailPage /> },
              { path: 'new-collection', element: <CollectionNewPage /> },
              { path: 'articles', element: <ArticlesPage /> },
              { path: 'articles/:handle', element: <ArticleDetailPage /> },
              { path: 'new-article', element: <ArticleNewPage /> },
              { path: 'content/new-page', element: <PageNewPage /> },
              { path: 'content/pages', element: <ContentPagesPage /> },
              { path: 'content/pages/:slug', element: <PageEditorPage /> },
              { path: 'content/site', element: <SiteSettingsPage /> },
              { path: 'audit-log', element: <AuditLogPage /> },
              { path: 'users', element: <UsersPage /> },
              { path: '*', element: <NotFoundPage /> },
            ],
          },
        ],
      },
    ],
  },
]);

export function App() {
  const [queryClient] = useState(createQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <RouterProvider router={router} />
          <Toaster position="bottom-right" closeButton />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
