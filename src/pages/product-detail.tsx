import { SearchXIcon } from 'lucide-react';
import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { Link, useParams } from 'react-router';
import { DeleteCard } from '@/components/delete-card';
import { DetailList, None } from '@/components/detail-list';
import { PageHeader } from '@/components/page-header';
import { ProductForm } from '@/components/product-form';
import { EmptyState, ErrorState } from '@/components/states';
import { UnsavedGuard } from '@/components/unsaved-guard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { VariantsTable } from '@/components/variants-table';
import { useLeave } from '@/hooks/use-leave';
import { useDeleteProduct, useProduct } from '@/hooks/use-products';
import { useSummary } from '@/hooks/use-summary';
import { formatDateTime, formatNumber } from '@/lib/format';
import { isApiError } from '@/lib/http';
import { thumbnailUrl, totalStock } from '@/lib/products';
import type { AdminProduct } from '@/lib/schemas';

const BACK = { to: '/products', label: 'Products' };

/** What the API does not let the admin change here: shown so it is not looked for in the form. */
function Facts({ product }: { product: AdminProduct }) {
  const image = thumbnailUrl(product);
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>About this product</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {image && (
          <img
            src={image}
            alt={product.images[0]?.alt || ''}
            className="aspect-square w-full max-w-48 rounded-lg border object-cover"
          />
        )}
        <DetailList
          items={[
            { label: 'Handle', value: <span className="font-mono text-xs">{product.handle}</span> },
            { label: 'Stock', value: `${formatNumber(totalStock(product))} units in all` },
            {
              label: 'Options',
              value:
                product.options.length > 0 ? (
                  product.options.map((option) => `${option.name} (${option.values.length})`).join(', ')
                ) : (
                  <None />
                ),
            },
            {
              label: 'Collections',
              value:
                product.collections.length > 0 ? (
                  <span className="flex flex-wrap gap-x-2">
                    {product.collections.map((collection) => (
                      <Link
                        key={collection}
                        to={`/collections/${encodeURIComponent(collection)}`}
                        className="underline underline-offset-4"
                      >
                        {collection}
                      </Link>
                    ))}
                  </span>
                ) : (
                  <None>None: only its own link, the search and the recommendations lead to it</None>
                ),
            },
            { label: 'Images', value: formatNumber(product.images.length) },
            {
              label: 'Rating',
              value: `${product.rating.value} from ${formatNumber(product.rating.count)} reviews`,
            },
            { label: 'Details saved', value: formatDateTime(product.updatedAt) },
          ]}
        />
        <p className="text-xs text-muted-foreground">
          The handle, the option names, the images and the rating cannot be changed after a product is
          made: the API has no route for them yet. Collections are changed on the collection's own
          screen. "Details saved" does not move when only a variant changes.
        </p>
      </CardContent>
    </Card>
  );
}

export function ProductDetailPage() {
  const { handle = '' } = useParams();
  const query = useProduct(handle);
  const summary = useSummary();
  const [formDirty, setFormDirty] = useState(false);
  const [variantsDirty, setVariantsDirty] = useState(false);
  const onFormDirty = useCallback((dirty: boolean) => setFormDirty(dirty), []);
  const onVariantsDirty = useCallback((dirty: boolean) => setVariantsDirty(dirty), []);
  const remove = useDeleteProduct(handle);
  const { leaving, leave } = useLeave();

  if (query.isError && isApiError(query.error) && query.error.status === 404) {
    return (
      <>
        <PageHeader title="Product not found" back={BACK} />
        <EmptyState
          icon={SearchXIcon}
          title={`No product "${handle}"`}
          description="There is no product with this handle."
        >
          <Button asChild variant="outline" size="sm">
            <Link to="/products">Back to products</Link>
          </Button>
        </EmptyState>
      </>
    );
  }
  if (query.isError) {
    return (
      <>
        <PageHeader title="Product" back={BACK} />
        <ErrorState
          title="Could not load the product"
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      </>
    );
  }
  // Prices are in the site's currency, which the summary names: the variants wait for it.
  if (summary.isError) {
    return (
      <>
        <PageHeader title={query.data?.title ?? 'Product'} back={BACK} />
        <ErrorState
          title="Could not load the shop's currency"
          error={summary.error}
          onRetry={() => void summary.refetch()}
        />
      </>
    );
  }
  if (query.isPending || summary.isPending) {
    return (
      <>
        <PageHeader title="Product" back={BACK} />
        <div className="grid gap-4 lg:grid-cols-3" role="status" aria-label="Loading the product">
          <Skeleton className="h-96 lg:col-span-2" />
          <Skeleton className="h-64" />
          <Skeleton className="h-48 lg:col-span-3" />
        </div>
      </>
    );
  }

  const product = query.data;
  return (
    <>
      <UnsavedGuard when={(formDirty || variantsDirty) && !leaving} />
      <PageHeader title={product.title} description={product.subtitle || undefined} back={BACK}>
        {product.available ? (
          <Badge variant="secondary">On sale</Badge>
        ) : (
          <Badge variant="outline">Not on sale</Badge>
        )}
      </PageHeader>
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ProductForm product={product} onDirtyChange={onFormDirty} />
        </div>
        <Facts product={product} />
      </div>
      <VariantsTable product={product} currency={summary.data.currency} onDirtyChange={onVariantsDirty} />
      <DeleteCard
        what="product"
        name={product.title}
        description={
          <>
            Removes the product with its variants, its places in collections and its entries on wishlists.
            The API refuses while the product is in an order (cancelled ones too), in a cart or in a
            subscription, and says which. To stop selling such a product, turn "On sale" off on its
            variants instead: there is no archive yet.
          </>
        }
        consequence={`The product "${product.handle}" and its ${product.variants.length} ${product.variants.length === 1 ? 'variant are' : 'variants are'} removed from the shop at once. This cannot be undone.`}
        pending={remove.isPending}
        error={remove.error}
        onDelete={() =>
          remove.mutate(undefined, {
            onSuccess: () => {
              toast.success(`Product "${product.title}" deleted.`);
              leave('/products');
            },
          })
        }
        onReset={() => remove.reset()}
      />
    </>
  );
}
