import { ShoppingBagIcon } from 'lucide-react';
import { Link } from 'react-router';
import { OrdersTable } from '@/components/orders-table';
import { PageHeader } from '@/components/page-header';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useOrders } from '@/hooks/use-orders';
import { useSummary } from '@/hooks/use-summary';
import { formatMoney, formatNumber } from '@/lib/format';
import type { AdminSummary } from '@/lib/schemas';

const LATEST = 8;

function stats(summary: AdminSummary): { label: string; value: string; hint: string }[] {
  return [
    {
      label: 'Revenue',
      value: formatMoney(summary.revenue, summary.currency),
      hint: `Sum of all order totals, in ${summary.currency}`,
    },
    { label: 'Orders', value: formatNumber(summary.orders), hint: 'All orders ever placed' },
    { label: 'Customers', value: formatNumber(summary.customers), hint: 'Customer profiles' },
    { label: 'Products', value: formatNumber(summary.products), hint: 'Products in the catalogue' },
    {
      label: 'Newsletter subscribers',
      value: formatNumber(summary.newsletterSubscribers),
      hint: 'Emails signed up for the newsletter',
    },
    {
      label: 'Contact messages',
      value: formatNumber(summary.contactMessages),
      hint: 'Messages sent through the contact form',
    },
  ];
}

const STAT_LABELS = ['Revenue', 'Orders', 'Customers', 'Products', 'Newsletter subscribers', 'Contact messages'];

function Summary() {
  const summary = useSummary();
  if (summary.isError) {
    return (
      <ErrorState
        title="Could not load the numbers"
        error={summary.error}
        onRetry={() => void summary.refetch()}
      />
    );
  }
  return (
    <section aria-label="Shop numbers" className="grid grid-cols-2 gap-4 lg:grid-cols-3">
      {summary.isPending
        ? STAT_LABELS.map((label) => (
            <Card key={label} size="sm" role="status" aria-label={`Loading ${label}`}>
              <CardHeader>
                <CardDescription>{label}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-1">
                <Skeleton className="h-8 w-24" />
                <Skeleton className="h-4 w-40" />
              </CardContent>
            </Card>
          ))
        : stats(summary.data).map((stat) => (
            <Card key={stat.label} size="sm">
              <CardHeader>
                <CardDescription>{stat.label}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-1">
                <p className="text-2xl font-semibold tracking-tight tabular-nums">{stat.value}</p>
                <p className="text-xs text-muted-foreground">{stat.hint}</p>
              </CardContent>
            </Card>
          ))}
    </section>
  );
}

function LatestOrders() {
  const orders = useOrders();
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Latest orders</h2>
        </CardTitle>
        <CardDescription>The {LATEST} most recent orders.</CardDescription>
        <CardAction>
          <Button asChild variant="outline" size="sm">
            <Link to="/orders">All orders</Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {orders.isPending ? (
          <TableSkeleton columns={['Order', 'Date', 'Customer', 'Status', 'Total']} rows={5} />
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
        ) : (
          <OrdersTable orders={orders.data.slice(0, LATEST)} caption="Latest orders" />
        )}
      </CardContent>
    </Card>
  );
}

export function DashboardPage() {
  return (
    <>
      <PageHeader title="Dashboard" description="How the shop is doing, at a glance." />
      <Summary />
      <LatestOrders />
    </>
  );
}
