import { ImageOffIcon, PackageIcon, PlusIcon, SearchIcon } from 'lucide-react';
import { useCallback } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/page-header';
import { Pager } from '@/components/pager';
import { SearchBox } from '@/components/search-box';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useListParams } from '@/hooks/use-list-params';
import { useProducts } from '@/hooks/use-products';
import { useSummary } from '@/hooks/use-summary';
import { formatMoney, formatNumber } from '@/lib/format';
import { priceRange, thumbnailUrl, totalStock } from '@/lib/products';
import type { AdminProduct } from '@/lib/schemas';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 25;
const COLUMNS = ['Product', 'Type', 'Price', 'Stock', 'On sale'];

function Thumbnail({ product }: { product: AdminProduct }) {
  const src = thumbnailUrl(product);
  return (
    <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted text-muted-foreground">
      {src ? (
        <img src={src} alt="" loading="lazy" className="size-full object-cover" />
      ) : (
        <ImageOffIcon className="size-4" aria-hidden="true" />
      )}
    </span>
  );
}

function PriceRange({ product, currency }: { product: AdminProduct; currency: string | undefined }) {
  const range = priceRange(product);
  if (!range) return <span className="text-muted-foreground">No variants</span>;
  // Prices are in the site's currency, which the summary names. Until it is known, show no amount.
  if (!currency) return <span className="text-muted-foreground">...</span>;
  return range.min === range.max
    ? formatMoney(range.min, currency)
    : `${formatMoney(range.min, currency)} to ${formatMoney(range.max, currency)}`;
}

function NewButton() {
  return (
    <Button asChild>
      <Link to="/new-product">
        <PlusIcon data-icon="inline-start" />
        New product
      </Link>
    </Button>
  );
}

/** The API searches and pages. The search and the page are in the address bar. */
export function ProductsPage() {
  const list = useListParams();
  const { page, update } = list;
  const q = list.get('q');
  const products = useProducts({ page, pageSize: PAGE_SIZE, q: q || undefined });
  const currency = useSummary().data?.currency;
  const onSearch = useCallback((value: string) => update({ q: value || null }), [update]);

  return (
    <>
      <PageHeader
        title="Products"
        description="The catalogue. Open a product to change its texts, prices and stock."
      >
        <NewButton />
      </PageHeader>
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={q} onSearch={onSearch} label="Search products" placeholder="Search products" />
      </div>

      {products.isPending ? (
        <TableSkeleton columns={COLUMNS} />
      ) : products.isError ? (
        <ErrorState
          title="Could not load the products"
          error={products.error}
          onRetry={() => void products.refetch()}
        />
      ) : products.data.total === 0 && !q ? (
        <EmptyState
          icon={PackageIcon}
          title="No products yet"
          description="The catalogue is empty."
        >
          <NewButton />
        </EmptyState>
      ) : products.data.total === 0 ? (
        <EmptyState icon={SearchIcon} title="No products match" description="Try another search.">
          <Button variant="outline" size="sm" onClick={() => update({ q: null })}>
            Clear search
          </Button>
        </EmptyState>
      ) : (
        <>
          {products.data.items.length === 0 ? (
            <EmptyState
              icon={SearchIcon}
              title="This page is empty"
              description="There are fewer products than this page number needs."
            >
              <Button variant="outline" size="sm" onClick={() => list.setPage(1)}>
                Go to the first page
              </Button>
            </EmptyState>
          ) : (
            <div
              className={cn(
                'rounded-lg border bg-card transition-opacity',
                products.isPlaceholderData && 'opacity-60',
              )}
              aria-busy={products.isPlaceholderData}
            >
              <Table>
                <caption className="sr-only">Products</caption>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead className="text-right">Stock</TableHead>
                    <TableHead>On sale</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {products.data.items.map((product) => (
                    <TableRow key={product.handle}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Thumbnail product={product} />
                          <div className="min-w-0">
                            <Link
                              to={`/products/${encodeURIComponent(product.handle)}`}
                              className="block max-w-64 truncate font-medium underline-offset-4 hover:underline lg:max-w-96"
                            >
                              {product.title}
                            </Link>
                            <div className="max-w-64 truncate text-xs text-muted-foreground lg:max-w-96">
                              {product.handle}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{product.type}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        <PriceRange product={product} currency={currency} />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatNumber(totalStock(product))}
                        <div className="text-xs text-muted-foreground">
                          {product.variants.length} {product.variants.length === 1 ? 'variant' : 'variants'}
                        </div>
                      </TableCell>
                      <TableCell>
                        {product.available ? (
                          <Badge variant="secondary">On sale</Badge>
                        ) : (
                          <Badge variant="outline">Not on sale</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          <Pager
            page={products.data.page}
            pageSize={products.data.pageSize}
            total={products.data.total}
            shown={products.data.items.length}
            noun="products"
            busy={products.isPlaceholderData}
            onPage={list.setPage}
          />
        </>
      )}
    </>
  );
}
