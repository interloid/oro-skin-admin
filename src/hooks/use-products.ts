import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type PageQuery, type ProductChanges, type VariantChanges } from '@/lib/api';
import type { NewProductBody, NewVariantBody } from '@/lib/product-create';
import { queryKeys } from '@/lib/query-client';
import type { AdminProduct } from '@/lib/schemas';

/** `GET /admin/products`: one page. The page before stays on screen while the next loads. */
export function useProducts(query: PageQuery & { q?: string }, enabled = true) {
  return useQuery({
    queryKey: queryKeys.productList(query),
    queryFn: ({ signal }) => api.admin.products(query, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/** `GET /admin/products/:handle` */
export function useProduct(handle: string) {
  return useQuery({
    queryKey: queryKeys.product(handle),
    queryFn: ({ signal }) => api.admin.product(handle, signal),
    enabled: handle !== '',
  });
}

/** The product writes answer the whole product: it replaces the cached one, and the lists are read again. */
function useProductAnswer(handle: string) {
  const queryClient = useQueryClient();
  return (product: AdminProduct) => {
    queryClient.setQueryData(queryKeys.product(handle), product);
    void queryClient.invalidateQueries({ queryKey: [...queryKeys.products, 'list'] });
    void queryClient.invalidateQueries({ queryKey: queryKeys.audit });
  };
}

/** `PATCH /admin/products/:handle` */
export function useUpdateProduct(handle: string) {
  const onSuccess = useProductAnswer(handle);
  return useMutation({
    mutationFn: (changes: ProductChanges) => api.admin.updateProduct(handle, changes),
    onSuccess,
  });
}

/** `PATCH /admin/products/:handle/variants/:variantId` */
export function useUpdateVariant(handle: string, variantId: number) {
  const onSuccess = useProductAnswer(handle);
  return useMutation({
    mutationFn: (changes: VariantChanges) => api.admin.updateVariant(handle, variantId, changes),
    onSuccess,
  });
}

/** `POST /admin/products/:handle/variants` */
export function useCreateVariant(handle: string) {
  const onSuccess = useProductAnswer(handle);
  return useMutation({
    mutationFn: (body: NewVariantBody) => api.admin.createVariant(handle, body),
    onSuccess,
  });
}

/** `DELETE /admin/products/:handle/variants/:variantId`: answers the product without the variant */
export function useDeleteVariant(handle: string) {
  const onSuccess = useProductAnswer(handle);
  return useMutation({
    mutationFn: (variantId: number) => api.admin.deleteVariant(handle, variantId),
    onSuccess,
  });
}

/** The catalogue changed by one product: the lists, the dashboard's count, the collections and the log. */
function useCatalogueRefresh() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: [...queryKeys.products, 'list'] });
    void queryClient.invalidateQueries({ queryKey: queryKeys.collectionList });
    void queryClient.invalidateQueries({ queryKey: queryKeys.summary });
    void queryClient.invalidateQueries({ queryKey: queryKeys.audit });
  };
}

/** `POST /admin/products`: answers the new product, which is put into the cache for its screen */
export function useCreateProduct() {
  const queryClient = useQueryClient();
  const refresh = useCatalogueRefresh();
  return useMutation({
    mutationFn: (body: NewProductBody) => api.admin.createProduct(body),
    onSuccess: (product) => {
      queryClient.setQueryData(queryKeys.product(product.handle), product);
      refresh();
    },
  });
}

/** `DELETE /admin/products/:handle`. The cached row is dropped, not read again: it is gone. */
export function useDeleteProduct(handle: string) {
  const queryClient = useQueryClient();
  const refresh = useCatalogueRefresh();
  return useMutation({
    mutationFn: () => api.admin.deleteProduct(handle),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: queryKeys.product(handle) });
      refresh();
    },
  });
}
