import { SearchIcon, ShoppingBagIcon } from 'lucide-react';
import { useCallback } from 'react';
import { OrdersTable } from '@/components/orders-table';
import { PageHeader } from '@/components/page-header';
import { Pager } from '@/components/pager';
import { SearchBox } from '@/components/search-box';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/states';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useListParams } from '@/hooks/use-list-params';
import { useOrderSearch } from '@/hooks/use-orders';
import { isOrderStatus, ORDER_STATUSES } from '@/lib/order-status';
import { statusLabel } from '@/lib/orders';
import { cn } from '@/lib/utils';

const ALL = 'all';
const PAGE_SIZE = 25;
const COLUMNS = ['Order', 'Date', 'Customer', 'Status', 'Payment', 'Total'];

/** The API searches, filters and pages. The search, the status and the page are in the address bar. */
export function OrdersPage() {
  const list = useListParams();
  const { page, update } = list;
  const q = list.get('q');
  const statusParam = list.get('status');
  const status = isOrderStatus(statusParam) ? statusParam : '';

  const orders = useOrderSearch({
    page,
    pageSize: PAGE_SIZE,
    q: q || undefined,
    status: status || undefined,
  });
  const onSearch = useCallback((value: string) => update({ q: value || null }), [update]);
  const filtered = q !== '' || status !== '';

  return (
    <>
      <PageHeader title="Orders" description="Every order, newest first." />
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox
          value={q}
          onSearch={onSearch}
          label="Search orders"
          placeholder="Order id, name, email or tracking"
        />
        <Select
          value={status || ALL}
          onValueChange={(value) => update({ status: value === ALL ? null : value })}
        >
          <SelectTrigger aria-label="Filter by status" className="w-44 bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value={ALL}>All statuses</SelectItem>
              {ORDER_STATUSES.map((value) => (
                <SelectItem key={value} value={value}>
                  {statusLabel(value)}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      {orders.isPending ? (
        <TableSkeleton columns={COLUMNS} />
      ) : orders.isError ? (
        <ErrorState
          title="Could not load the orders"
          error={orders.error}
          onRetry={() => void orders.refetch()}
        />
      ) : orders.data.total === 0 && !filtered ? (
        <EmptyState
          icon={ShoppingBagIcon}
          title="No orders yet"
          description="Orders show up here as soon as a customer checks out."
        />
      ) : orders.data.total === 0 ? (
        <EmptyState
          icon={SearchIcon}
          title="No orders match"
          description="Try another search, or clear the status filter."
        >
          <Button variant="outline" size="sm" onClick={() => update({ q: null, status: null })}>
            Clear search and filter
          </Button>
        </EmptyState>
      ) : (
        <>
          {orders.data.items.length === 0 ? (
            <EmptyState
              icon={SearchIcon}
              title="This page is empty"
              description="There are fewer orders than this page number needs."
            >
              <Button variant="outline" size="sm" onClick={() => list.setPage(1)}>
                Go to the first page
              </Button>
            </EmptyState>
          ) : (
            <div
              className={cn(
                'rounded-lg border bg-card transition-opacity',
                orders.isPlaceholderData && 'opacity-60',
              )}
              aria-busy={orders.isPlaceholderData}
            >
              <OrdersTable orders={orders.data.items} caption="Orders" />
            </div>
          )}
          <Pager
            page={orders.data.page}
            pageSize={orders.data.pageSize}
            total={orders.data.total}
            shown={orders.data.items.length}
            noun="orders"
            busy={orders.isPlaceholderData}
            onPage={list.setPage}
          />
        </>
      )}
    </>
  );
}
