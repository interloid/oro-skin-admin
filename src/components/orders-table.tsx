import { Link } from 'react-router';
import { PaymentBadge, StatusBadge } from '@/components/status-badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatDateTime, formatMoney } from '@/lib/format';
import { orderCustomerName } from '@/lib/orders';
import type { Order } from '@/lib/schemas';

/** A plain list of orders, used on the orders screen, the dashboard and a customer's page. */
export function OrdersTable({ orders, caption }: { orders: Order[]; caption: string }) {
  return (
    <Table>
      <caption className="sr-only">{caption}</caption>
      <TableHeader>
        <TableRow>
          <TableHead>Order</TableHead>
          <TableHead>Date</TableHead>
          <TableHead>Customer</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Payment</TableHead>
          <TableHead className="text-right">Total</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {orders.map((order) => (
          <TableRow key={order.id}>
            <TableCell>
              <Link
                to={`/orders/${encodeURIComponent(order.id)}`}
                className="font-medium underline-offset-4 hover:underline"
              >
                {order.id}
              </Link>
            </TableCell>
            <TableCell className="text-muted-foreground">{formatDateTime(order.createdAt)}</TableCell>
            <TableCell className="max-w-44 lg:max-w-72">
              <div className="truncate">{orderCustomerName(order)}</div>
              <div className="truncate text-xs text-muted-foreground" title={order.customer.email}>
                {order.customer.email}
              </div>
            </TableCell>
            <TableCell>
              <StatusBadge status={order.status} />
            </TableCell>
            <TableCell>
              <PaymentBadge paymentStatus={order.paymentStatus} />
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {formatMoney(order.total, order.currency)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
