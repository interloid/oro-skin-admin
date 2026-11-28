import { SearchIcon, ShoppingBagIcon } from 'lucide-react';
import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/page-header';
import { SortHead } from '@/components/sort-head';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/states';
import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table';
import { useOrders } from '@/hooks/use-orders';
import { formatDateTime, formatMoney } from '@/lib/format';
import {
  filterOrders,
  ORDER_SORT_KEYS,
  orderCustomerName,
  sortOrders,
  statusLabel,
  type OrderSortKey,
  type SortDirection,
} from '@/lib/orders';
import { KNOWN_ORDER_STATUSES } from '@/lib/schemas';

const ALL = 'all';
const COLUMNS: { key: OrderSortKey; label: string; align?: 'right' }[] = [
  { key: 'id', label: 'Order' },
  { key: 'date', label: 'Date' },
  { key: 'customer', label: 'Customer' },
  { key: 'status', label: 'Status' },
  { key: 'total', label: 'Total', align: 'right' },
];

/** Dates and totals start with the newest and the largest; text columns start at A. */
function defaultDirection(key: OrderSortKey): SortDirection {
  return key === 'date' || key === 'total' ? 'desc' : 'asc';
}

/** Search, filter and sort live in the address bar, so the back button and a shared link keep them. */
function useOrderListState() {
  const [params, setParams] = useSearchParams();
  const sortParam = params.get('sort');
  const sort: OrderSortKey = ORDER_SORT_KEYS.find((key) => key === sortParam) ?? 'date';
  const dirParam = params.get('dir');
  const direction: SortDirection =
    dirParam === 'asc' || dirParam === 'desc' ? dirParam : defaultDirection(sort);

  function update(changes: Record<string, string | null>) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );
  }

  return {
    search: params.get('q') ?? '',
    status: params.get('status') ?? '',
    sort,
    direction,
    setSearch: (value: string) => update({ q: value || null }),
    setStatus: (value: string) => update({ status: value || null }),
    toggleSort: (key: OrderSortKey) =>
      update({
        sort: key,
        dir: key === sort ? (direction === 'asc' ? 'desc' : 'asc') : defaultDirection(key),
      }),
    reset: () => update({ q: null, status: null }),
  };
}

export function OrdersPage() {
  const orders = useOrders();
  const state = useOrderListState();
  const { search, status, sort, direction } = state;

  const statuses = useMemo(() => {
    const found = new Set<string>(KNOWN_ORDER_STATUSES);
    for (const order of orders.data ?? []) found.add(order.status);
    return [...found];
  }, [orders.data]);

  const rows = useMemo(
    () => sortOrders(filterOrders(orders.data ?? [], search, status), sort, direction),
    [orders.data, search, status, sort, direction],
  );

  return (
    <>
      <PageHeader
        title="Orders"
        description="The latest 200 orders, newest first. Search, filter and sort happen in your browser."
      />
      <div className="flex flex-wrap items-center gap-3">
        <InputGroup className="w-full max-w-xs bg-card">
          <InputGroupAddon>
            <SearchIcon aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label="Search orders"
            placeholder="Order id, name, email or tracking"
            value={search}
            onChange={(event) => state.setSearch(event.target.value)}
          />
        </InputGroup>
        <Select value={status || ALL} onValueChange={(value) => state.setStatus(value === ALL ? '' : value)}>
          <SelectTrigger aria-label="Filter by status" className="w-44 bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value={ALL}>All statuses</SelectItem>
              {statuses.map((value) => (
                <SelectItem key={value} value={value}>
                  {statusLabel(value)}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        {orders.data && (
          <p className="ml-auto text-sm text-muted-foreground" role="status">
            {rows.length === orders.data.length
              ? `${orders.data.length} orders`
              : `${rows.length} of ${orders.data.length} orders`}
          </p>
        )}
      </div>

      {orders.isPending ? (
        <TableSkeleton columns={COLUMNS.map((column) => column.label)} />
      ) : orders.isError ? (
        <ErrorState
          title="Could not load the orders"
          error={orders.error}
          onRetry={() => void orders.refetch()}
        />
      ) : orders.data.length === 0 ? (
        <EmptyState
          icon={ShoppingBagIcon}
          title="No orders yet"
          description="Orders show up here as soon as a customer checks out."
        />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={SearchIcon}
          title="No orders match"
          description="Try another search, or clear the status filter."
        >
          <Button variant="outline" size="sm" onClick={state.reset}>
            Clear search and filter
          </Button>
        </EmptyState>
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <caption className="sr-only">Orders</caption>
            <TableHeader>
              <TableRow>
                {COLUMNS.map((column) => (
                  <SortHead
                    key={column.key}
                    label={column.label}
                    align={column.align}
                    active={sort === column.key}
                    direction={direction}
                    onSort={() => state.toggleSort(column.key)}
                  />
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((order) => (
                <TableRow key={order.id}>
                  <TableCell>
                    <Link
                      to={`/orders/${encodeURIComponent(order.id)}`}
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      {order.id}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDateTime(order.createdAt)}
                  </TableCell>
                  <TableCell className="max-w-44 lg:max-w-72">
                    <div className="truncate">{orderCustomerName(order)}</div>
                    <div className="truncate text-xs text-muted-foreground" title={order.customer.email}>
                      {order.customer.email}
                    </div>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={order.status} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(order.total, order.currency)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
