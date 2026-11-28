import { SearchXIcon, ShoppingBagIcon } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { DetailList, None } from '@/components/detail-list';
import { OrdersTable } from '@/components/orders-table';
import { PageHeader } from '@/components/page-header';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useCustomers } from '@/hooks/use-customers';
import { useOrders } from '@/hooks/use-orders';
import { formatDay, formatNumber } from '@/lib/format';
import { customerName } from '@/lib/orders';

const BACK = { to: '/customers', label: 'Customers' };

/** The customer's orders, taken from the admin order list (the latest 200) by account id. */
function CustomerOrders({ customerId }: { customerId: number }) {
  const orders = useOrders();
  const own = (orders.data ?? []).filter((order) => order.customerId === customerId);
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Orders</h2>
        </CardTitle>
        <CardDescription>
          Orders of this account among the latest 200 orders of the shop.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {orders.isPending ? (
          <TableSkeleton columns={['Order', 'Date', 'Customer', 'Status', 'Total']} rows={3} />
        ) : orders.isError ? (
          <ErrorState
            title="Could not load the orders"
            error={orders.error}
            onRetry={() => void orders.refetch()}
          />
        ) : own.length === 0 ? (
          <EmptyState
            icon={ShoppingBagIcon}
            title="No recent orders"
            description="This customer has no order among the latest 200."
          />
        ) : (
          <OrdersTable orders={own} caption="Orders of this customer" />
        )}
      </CardContent>
    </Card>
  );
}

export function CustomerDetailPage() {
  const { customerId = '' } = useParams();
  const customers = useCustomers();

  if (customers.isPending) {
    return (
      <>
        <PageHeader title="Customer" back={BACK} />
        <div className="grid gap-4 md:grid-cols-2" role="status" aria-label="Loading the customer">
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
        </div>
      </>
    );
  }
  if (customers.isError) {
    return (
      <>
        <PageHeader title="Customer" back={BACK} />
        <ErrorState
          title="Could not load the customer"
          error={customers.error}
          onRetry={() => void customers.refetch()}
        />
      </>
    );
  }

  const customer = customers.data.find((candidate) => String(candidate.id) === customerId);
  if (!customer) {
    return (
      <>
        <PageHeader title="Customer not found" back={BACK} />
        <EmptyState
          icon={SearchXIcon}
          title="No such customer"
          description="There is no customer with this id."
        >
          <Button asChild variant="outline" size="sm">
            <Link to="/customers">Back to customers</Link>
          </Button>
        </EmptyState>
      </>
    );
  }

  const { rewards } = customer;
  return (
    <>
      <PageHeader
        title={customerName(customer) || `Customer ${customer.id}`}
        description={`Customer ${customer.id}, member since ${customer.memberSince}`}
        back={BACK}
      >
        <Badge variant="secondary">{rewards.tier}</Badge>
      </PageHeader>
      <div className="grid items-start gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Profile</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <DetailList
              items={[
                { label: 'First name', value: customer.firstName || <None /> },
                { label: 'Last name', value: customer.lastName || <None /> },
                {
                  label: 'Email',
                  value: (
                    <a className="underline underline-offset-4" href={`mailto:${customer.email}`}>
                      {customer.email}
                    </a>
                  ),
                },
                { label: 'Phone', value: customer.phone || <None /> },
                {
                  label: 'Birthday',
                  value: customer.birthday ? formatDay(customer.birthday) : <None>Not on file</None>,
                },
                { label: 'Member since', value: customer.memberSince },
              ]}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Rewards</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <DetailList
              items={[
                { label: 'Tier', value: rewards.tier },
                { label: 'Points', value: formatNumber(rewards.points) },
                { label: 'Next tier', value: rewards.nextTier ?? <None>Already at the top tier</None> },
                {
                  label: 'Points to next tier',
                  value: rewards.pointsToNext !== null ? formatNumber(rewards.pointsToNext) : <None />,
                },
              ]}
            />
          </CardContent>
        </Card>
      </div>
      <CustomerOrders customerId={customer.id} />
    </>
  );
}
