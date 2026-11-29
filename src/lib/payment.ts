import type { Order } from './schemas';

/**
 * An order's payment (`paymentStatus`), kept apart from its `status`. A copy of the API's
 * `src/modules/orders/order-payment.ts`:
 * - `none`: no payment is taken (the demo checkout, the seeded orders, orders from before payments).
 * - `awaiting`: placed, the card is not charged yet, the stock is held. It expires by itself.
 * - `paid`: the money came in.
 * - `expired`: never paid. The order was cancelled and its stock went back.
 * - `refunded`: paid after it had expired, and refunded at once.
 * The API is the judge: this copy only decides what the screens show and which controls are on.
 */
export const PAYMENT_STATUSES = ['none', 'awaiting', 'paid', 'expired', 'refunded'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

/** The payments that count as a real order (the API's `COUNTED_PAYMENT_STATUSES`). */
const COUNTED: readonly string[] = ['none', 'paid'];

const LABELS: Record<string, string> = {
  none: 'No payment',
  awaiting: 'Awaiting payment',
  paid: 'Paid',
  expired: 'Expired',
  refunded: 'Refunded',
};

export function paymentLabel(paymentStatus: string): string {
  return LABELS[paymentStatus] ?? paymentStatus;
}

/**
 * Whether the order is unpaid: its status (cancelling included) and tracking number cannot change, the API
 * answers 409. Like the API, anything but `none` and `paid` counts, so a payment status added later is
 * locked too.
 */
export function isUnpaid(paymentStatus: string): boolean {
  return !COUNTED.includes(paymentStatus);
}

/**
 * What the edit form may change. `reason` is the sentence shown next to the locked fields, or null when
 * nothing is locked. The expected delivery day can always change.
 */
export function orderEditLock(paymentStatus: string): { locked: boolean; reason: string | null } {
  if (!isUnpaid(paymentStatus)) return { locked: false, reason: null };
  if (paymentStatus === 'awaiting')
    return {
      locked: true,
      reason:
        'This order is not paid yet. Its status and tracking number can change once the payment has come in. If it is not paid in time, it is cancelled by itself.',
    };
  const why: Record<string, string> = {
    expired: 'This order was never paid and has expired, so it was cancelled.',
    refunded: 'The payment came in after this order had expired, and it was refunded.',
  };
  return {
    locked: true,
    reason: `${why[paymentStatus] ?? `This order is not paid (${paymentStatus}).`} Its status and tracking number cannot change.`,
  };
}

const BRANDS: Record<string, string> = {
  visa: 'Visa',
  mastercard: 'Mastercard',
  amex: 'American Express',
  discover: 'Discover',
  diners: 'Diners Club',
  jcb: 'JCB',
  unionpay: 'UnionPay',
  cartes_bancaires: 'Cartes Bancaires',
  eftpos_au: 'eftpos',
  link: 'Link',
};

/** The card as people read it, like "Visa •••• 4242". Null when there is nothing to show. */
export function cardLabel(card: Order['card']): string | null {
  if (!card) return null;
  const brand = card.brand?.trim() ? (BRANDS[card.brand.trim().toLowerCase()] ?? card.brand.trim()) : null;
  const last4 = card.last4?.trim() ? `•••• ${card.last4.trim()}` : null;
  if (!brand && !last4) return null;
  return [brand ?? 'Card', last4].filter(Boolean).join(' ');
}
