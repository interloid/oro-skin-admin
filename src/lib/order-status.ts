/**
 * The order statuses and the moves the API allows (`ORDER_TRANSITIONS` in the API's
 * `src/modules/admin/orders/admin-orders.schemas.ts`). The API is the judge: a move it refuses answers
 * 409. This copy only decides what the status menu offers.
 */

export const ORDER_STATUSES = ['pending', 'processing', 'in-transit', 'delivered', 'cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ['processing', 'in-transit', 'delivered', 'cancelled'],
  processing: ['in-transit', 'delivered', 'cancelled'],
  'in-transit': ['delivered'],
  delivered: [],
  cancelled: [],
};

export function isOrderStatus(status: string): status is OrderStatus {
  return (ORDER_STATUSES as readonly string[]).includes(status);
}

/** Where an order may go from `status`. A status this portal does not know may go nowhere. */
export function nextStatuses(status: string): readonly OrderStatus[] {
  return isOrderStatus(status) ? ORDER_TRANSITIONS[status] : [];
}

/** Whether the API accepts the move. Staying on the same status is always accepted. */
export function canMoveStatus(from: string, to: string): boolean {
  if (from === to) return isOrderStatus(from);
  return (nextStatuses(from) as readonly string[]).includes(to);
}

/** Delivered and cancelled orders do not move any more. */
export function isFinalStatus(status: string): boolean {
  return isOrderStatus(status) && ORDER_TRANSITIONS[status].length === 0;
}
