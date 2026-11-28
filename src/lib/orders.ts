import type { Customer, Order } from './schemas';

/** Pure helpers for the tables: search, filter and sort happen in the browser. */

export function orderCustomerName(order: Order): string {
  const fromCustomer = [order.customer.firstName, order.customer.lastName]
    .filter(Boolean)
    .join(' ')
    .trim();
  if (fromCustomer) return fromCustomer;
  return `${order.shippingAddress.firstName} ${order.shippingAddress.lastName}`.trim();
}

export function customerName(customer: Customer): string {
  return `${customer.firstName} ${customer.lastName}`.trim();
}

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  processing: 'Processing',
  'in-transit': 'In transit',
  delivered: 'Delivered',
};

export function statusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status;
}

export function filterOrders(orders: Order[], search: string, status: string): Order[] {
  const needle = search.trim().toLowerCase();
  return orders.filter((order) => {
    if (status && order.status !== status) return false;
    if (!needle) return true;
    return [order.id, order.customer.email, orderCustomerName(order), order.trackingNumber ?? '']
      .join('\n')
      .toLowerCase()
      .includes(needle);
  });
}

export const ORDER_SORT_KEYS = ['date', 'id', 'customer', 'status', 'total'] as const;
export type OrderSortKey = (typeof ORDER_SORT_KEYS)[number];
export type SortDirection = 'asc' | 'desc';

export function sortOrders(orders: Order[], key: OrderSortKey, direction: SortDirection): Order[] {
  const sign = direction === 'asc' ? 1 : -1;
  const compare = (a: Order, b: Order): number => {
    switch (key) {
      case 'date':
        return a.createdAt.localeCompare(b.createdAt);
      case 'id':
        return a.id.localeCompare(b.id, undefined, { numeric: true });
      case 'customer':
        return orderCustomerName(a).localeCompare(orderCustomerName(b));
      case 'status':
        return statusLabel(a.status).localeCompare(statusLabel(b.status));
      case 'total':
        return a.total - b.total;
    }
  };
  return [...orders].sort((a, b) => sign * compare(a, b));
}

export function filterCustomers(customers: Customer[], search: string): Customer[] {
  const needle = search.trim().toLowerCase();
  if (!needle) return customers;
  return customers.filter((customer) =>
    [customerName(customer), customer.email, customer.phone, customer.rewards.tier]
      .join('\n')
      .toLowerCase()
      .includes(needle),
  );
}
