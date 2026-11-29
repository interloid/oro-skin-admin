import { SearchXIcon } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { DetailList, None } from '@/components/detail-list';
import { PageHeader } from '@/components/page-header';
import { EmptyState, ErrorState } from '@/components/states';
import { PaymentBadge, StatusBadge } from '@/components/status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { OrderEditCard } from '@/components/order-edit-card';
import { OrderTimelineCard } from '@/components/order-timeline-card';
import { UnsavedGuard } from '@/components/unsaved-guard';
import { useOrder } from '@/hooks/use-orders';
import { formatDateTime, formatDay, formatMoney } from '@/lib/format';
import { isApiError } from '@/lib/http';
import { orderCustomerName } from '@/lib/orders';
import { cardLabel, isUnpaid } from '@/lib/payment';
import type { Order } from '@/lib/schemas';

const BACK = { to: '/orders', label: 'Orders' };
const CUSTOMER_KEYS = new Set(['email', 'firstName', 'lastName', 'phone']);
const ADDRESS_KEYS = new Set([
  'firstName',
  'lastName',
  'address1',
  'address2',
  'city',
  'province',
  'zip',
  'country',
  'phone',
]);

/** The extra string fields the checkout form sent along, which the API keeps as they are. */
function extraFields(source: Record<string, unknown>, known: Set<string>) {
  return Object.entries(source)
    .filter(([key, value]) => !known.has(key) && typeof value === 'string' && value.trim())
    .map(([key, value]) => ({ label: key, value: String(value) }));
}

function Lines({ order }: { order: Order }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Items</h2>
        </CardTitle>
        <CardDescription>
          {order.itemCount} {order.itemCount === 1 ? 'item' : 'items'}, as they were in the cart when
          the order was placed.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {order.lines.length === 0 ? (
          <None>This order has no lines.</None>
        ) : (
          <Table>
            <caption className="sr-only">Order lines</caption>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead className="text-right">Quantity</TableHead>
                <TableHead className="text-right">Unit price</TableHead>
                <TableHead className="text-right">Line total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {order.lines.map((line) => (
                <TableRow key={line.key}>
                  <TableCell>
                    <div className="font-medium">{line.title}</div>
                    <div className="text-xs text-muted-foreground">
                      {[line.variantTitle, line.productHandle].filter(Boolean).join(' / ')}
                    </div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{line.quantity}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(line.price, order.currency)}
                    {line.compareAtPrice !== null && line.compareAtPrice > line.price && (
                      <div className="text-xs text-muted-foreground line-through">
                        <span className="sr-only">Was </span>
                        {formatMoney(line.compareAtPrice, order.currency)}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(line.lineTotal, order.currency)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={3}>Subtotal</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatMoney(order.subtotal, order.currency)}
                </TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function Charges({ order }: { order: Order }) {
  const money = (value: number) => formatMoney(value, order.currency);
  const rows = [
    { label: 'Subtotal', value: money(order.subtotal) },
    { label: 'Discount', value: order.discount > 0 ? `-${money(order.discount)}` : money(0) },
    { label: 'Gift wrap', value: money(order.giftWrap) },
    { label: 'Shipping', value: order.shipping === 0 ? 'Free' : money(order.shipping) },
    { label: 'Tax', value: money(order.tax) },
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Charges</h2>
        </CardTitle>
        <CardDescription>Amounts in {order.currency}.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <dl className="flex flex-col gap-2 text-sm">
          {rows.map((row) => (
            <div key={row.label} className="flex justify-between gap-4">
              <dt className="text-muted-foreground">{row.label}</dt>
              <dd className="tabular-nums">{row.value}</dd>
            </div>
          ))}
          <Separator />
          <div className="flex justify-between gap-4 text-base font-semibold">
            <dt>Total</dt>
            <dd className="tabular-nums">{money(order.total)}</dd>
          </div>
        </dl>
        {order.discountCodes.length > 0 && (
          <div className="flex flex-col gap-2 text-sm">
            <h3 className="text-muted-foreground">Discount codes</h3>
            <ul className="flex flex-col gap-1">
              {order.discountCodes.map((code) => (
                <li key={code.code} className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <Badge variant="secondary">{code.code}</Badge>
                    {code.applicable ? (
                      typeof code.percent === 'number' && <span>{code.percent}% off</span>
                    ) : (
                      <span className="text-muted-foreground">Not applicable</span>
                    )}
                  </span>
                  {code.applicable && typeof code.amount === 'number' && (
                    <span className="tabular-nums">-{money(code.amount)}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function CustomerCard({ order }: { order: Order }) {
  const { customer } = order;
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Customer</h2>
        </CardTitle>
        <CardDescription>
          {order.customerId === null ? 'Ordered without an account.' : 'Ordered with an account.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <DetailList
          items={[
            { label: 'Name', value: orderCustomerName(order) || <None /> },
            { label: 'Email', value: <a className="underline underline-offset-4" href={`mailto:${customer.email.trim()}`}>{customer.email}</a> },
            { label: 'Phone', value: customer.phone || <None /> },
            ...extraFields(customer, CUSTOMER_KEYS),
          ]}
        />
        {order.customerId !== null && (
          <Button asChild variant="outline" size="sm" className="w-fit">
            <Link to={`/customers/${order.customerId}`}>Open customer</Link>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

function ShippingCard({ order }: { order: Order }) {
  const address = order.shippingAddress;
  const cityLine = [address.city, address.province, address.zip].filter(Boolean).join(', ');
  const extras = extraFields(address, ADDRESS_KEYS);
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Shipping address</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        <address className="not-italic leading-relaxed">
          <div className="font-medium">
            {address.firstName} {address.lastName}
          </div>
          <div>{address.address1}</div>
          {address.address2 && <div>{address.address2}</div>}
          <div>{cityLine}</div>
          <div>{address.country}</div>
          {address.phone && <div className="text-muted-foreground">{address.phone}</div>}
        </address>
        {extras.length > 0 && <DetailList items={extras} />}
      </CardContent>
    </Card>
  );
}

const PAYMENT_NOTES: Record<string, string> = {
  none: 'No payment was taken for this order: it was placed without card payments, or before them.',
  awaiting: 'The card is not charged yet and the stock is held. If it is not paid in time, the order is cancelled by itself.',
  paid: 'The payment came in.',
  expired: 'Never paid. The order was cancelled and its stock went back on sale.',
  refunded: 'The payment came in after the order had expired, so it was refunded in full.',
};

function PaymentCard({ order }: { order: Order }) {
  const card = cardLabel(order.card);
  const note = PAYMENT_NOTES[order.paymentStatus];
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Payment</h2>
        </CardTitle>
        {note && <CardDescription>{note}</CardDescription>}
      </CardHeader>
      <CardContent>
        <DetailList
          items={[
            { label: 'Payment', value: <PaymentBadge paymentStatus={order.paymentStatus} /> },
            ...(order.paymentStatus === 'none'
              ? []
              : [
                  // A card shows once the money came in; before that there is none to show
                  ...(card || order.paymentStatus === 'paid' || order.paymentStatus === 'refunded'
                    ? [{ label: 'Card', value: card ?? <None>Not known</None> }]
                    : []),
                  {
                    label: 'Paid',
                    value: order.paidAt ? formatDateTime(order.paidAt) : <None>Not paid</None>,
                  },
                ]),
          ]}
        />
      </CardContent>
    </Card>
  );
}

function TrackingCard({ order }: { order: Order }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Delivery</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <DetailList
          items={[
            { label: 'Status', value: <StatusBadge status={order.status} /> },
            {
              label: 'Tracking number',
              value: order.trackingNumber ? (
                <span className="font-mono text-xs">{order.trackingNumber}</span>
              ) : (
                <None>Not assigned yet</None>
              ),
            },
            {
              label: 'Expected delivery',
              value: order.estimatedDelivery ? formatDay(order.estimatedDelivery) : <None>Not set</None>,
            },
            {
              label: 'Delivered',
              value: order.deliveredAt ? formatDateTime(order.deliveredAt) : <None>Not yet</None>,
            },
          ]}
        />
      </CardContent>
    </Card>
  );
}

function NotesCard({ order }: { order: Order }) {
  const attributes = Object.entries(order.attributes).map(([label, value]) => ({ label, value }));
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Notes and extras</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <DetailList
          items={[
            {
              label: 'Order note',
              value: order.note.trim() ? <span className="whitespace-pre-wrap">{order.note}</span> : <None />,
            },
            ...attributes,
            { label: 'Cart id', value: <span className="font-mono text-xs">{order.cartId}</span> },
          ]}
        />
      </CardContent>
    </Card>
  );
}

export function OrderDetailPage() {
  const { orderId = '' } = useParams();
  const query = useOrder(orderId);
  // One flag per form: each form clears only its own when it is saved or goes away
  const [editDirty, setEditDirty] = useState(false);
  const [noteDirty, setNoteDirty] = useState(false);

  if (query.isPending) {
    return (
      <>
        <PageHeader title={`Order ${orderId}`} back={BACK} />
        <div className="grid gap-4 lg:grid-cols-3" role="status" aria-label="Loading the order">
          <Skeleton className="h-64 lg:col-span-2" />
          <Skeleton className="h-64" />
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      </>
    );
  }
  if (query.isError && isApiError(query.error) && query.error.status === 404) {
    return (
      <>
        <PageHeader title="Order not found" back={BACK} />
        <EmptyState
          icon={SearchXIcon}
          title={`No order "${orderId}"`}
          description="There is no order with this id. Check the id, or look for the order in the list."
        >
          <Button asChild variant="outline" size="sm">
            <Link to="/orders">Back to orders</Link>
          </Button>
        </EmptyState>
      </>
    );
  }
  if (query.isError) {
    return (
      <>
        <PageHeader title={`Order ${orderId}`} back={BACK} />
        <ErrorState
          title="Could not load the order"
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      </>
    );
  }

  const order = query.data;
  return (
    <>
      <UnsavedGuard when={editDirty || noteDirty} />
      <PageHeader
        title={`Order ${order.id}`}
        description={`Placed ${formatDateTime(order.createdAt)}`}
        back={BACK}
      >
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={order.status} />
          {isUnpaid(order.paymentStatus) && <PaymentBadge paymentStatus={order.paymentStatus} />}
        </div>
      </PageHeader>
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
          <Lines order={order} />
          <div className="grid items-start gap-4 md:grid-cols-2 [&>*]:min-w-0">
            <CustomerCard order={order} />
            <ShippingCard order={order} />
          </div>
          <OrderTimelineCard order={order} onDirtyChange={setNoteDirty} />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <OrderEditCard order={order} onDirtyChange={setEditDirty} />
          <Charges order={order} />
          <PaymentCard order={order} />
          <TrackingCard order={order} />
          <NotesCard order={order} />
        </div>
      </div>
    </>
  );
}
