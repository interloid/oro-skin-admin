import type { Customer, Order } from './schemas';

/** Pure helpers for the tables. Orders are searched by the API; the customer list is filtered here. */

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
  cancelled: 'Cancelled',
};

export function statusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status;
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
