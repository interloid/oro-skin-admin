import { MapPinIcon, SearchXIcon, ShoppingBagIcon } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { DetailList, None } from '@/components/detail-list';
import { OrdersTable } from '@/components/orders-table';
import { PageHeader } from '@/components/page-header';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useCustomer, useCustomerAddresses, useCustomerOrders } from '@/hooks/use-customers';
import { formatDay, formatNumber } from '@/lib/format';
import { isApiError } from '@/lib/http';
import { customerName } from '@/lib/orders';

const BACK = { to: '/customers', label: 'Customers' };

/** `GET /admin/customers/:id/orders`: every order of the account, newest first. */
function CustomerOrders({ customerId }: { customerId: number }) {
  const orders = useCustomerOrders(customerId);
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Orders</h2>
        </CardTitle>
        <CardDescription>
          {orders.data
            ? `${formatNumber(orders.data.length)} ${orders.data.length === 1 ? 'order' : 'orders'}, newest first.`
            : 'Every order of this account, newest first.'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {orders.isPending ? (
          <TableSkeleton columns={['Order', 'Date', 'Customer', 'Status', 'Payment', 'Total']} rows={3} />
        ) : orders.isError ? (
          <ErrorState
            title="Could not load the orders"
            error={orders.error}
            onRetry={() => void orders.refetch()}
          />
        ) : orders.data.length === 0 ? (
          <EmptyState
            icon={ShoppingBagIcon}
            title="No orders"
            description="This customer has not ordered anything yet."
          />
        ) : (
          <OrdersTable orders={orders.data} caption="Orders of this customer" />
        )}
      </CardContent>
    </Card>
  );
}

/** `GET /admin/customers/:id/addresses`: the address book. Read-only: only the customer changes it. */
function CustomerAddresses({ customerId }: { customerId: number }) {
  const addresses = useCustomerAddresses(customerId);
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Addresses</h2>
        </CardTitle>
        <CardDescription>The customer's saved addresses. Only the customer can change them.</CardDescription>
      </CardHeader>
      <CardContent>
        {addresses.isPending ? (
          <div className="grid gap-3 md:grid-cols-2" role="status" aria-label="Loading the addresses">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
        ) : addresses.isError ? (
          <ErrorState
            title="Could not load the addresses"
            error={addresses.error}
            onRetry={() => void addresses.refetch()}
          />
        ) : addresses.data.length === 0 ? (
          <EmptyState
            icon={MapPinIcon}
            title="No saved addresses"
            description="This customer has not saved an address."
          />
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {addresses.data.map((address) => (
              <li key={address.id} className="flex flex-col gap-2 rounded-lg border p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{address.label}</span>
                  {address.isDefault && <Badge variant="secondary">Default</Badge>}
                </div>
                <address className="leading-relaxed not-italic">
                  <div>{address.name}</div>
                  <div>{address.line1}</div>
                  {address.line2 && <div>{address.line2}</div>}
                  <div>{[address.city, address.region, address.postalCode].filter(Boolean).join(', ')}</div>
                  <div>{address.country}</div>
                </address>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function NotFound() {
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

export function CustomerDetailPage() {
  const { customerId = '' } = useParams();
  // The API reads the id as a number: anything else is no customer
  const id = /^[1-9]\d{0,14}$/.test(customerId) ? Number(customerId) : null;
  const query = useCustomer(id);

  if (id === null) return <NotFound />;
  if (query.isPending) {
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
  if (query.isError && isApiError(query.error) && query.error.status === 404) return <NotFound />;
  if (query.isError) {
    return (
      <>
        <PageHeader title="Customer" back={BACK} />
        <ErrorState
          title="Could not load the customer"
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      </>
    );
  }

  const customer = query.data;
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
      <CustomerAddresses customerId={customer.id} />
      <CustomerOrders customerId={customer.id} />
    </>
  );
}
