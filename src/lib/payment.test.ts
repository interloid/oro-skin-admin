import { describe, expect, it } from 'vitest';
import { cardLabel, isUnpaid, orderEditLock, PAYMENT_STATUSES, paymentLabel } from './payment';
import { orderSchema } from './schemas';

/** An order as an API from before payments answers it: no `paymentStatus`, `card` or `paidAt`. */
const oldOrder = {
  id: 'ORO-1832',
  cartId: 'c1',
  status: 'pending',
  createdAt: '2026-11-26T17:56:59.061Z',
  customer: { email: 'ana@example.com' },
  shippingAddress: {
    firstName: 'Ana',
    lastName: 'Roy',
    address1: '1 MG Road',
    city: 'Chennai',
    zip: '600001',
    country: 'IN',
  },
  lines: [],
  itemCount: 0,
  subtotal: 0,
  discountCodes: [],
  note: '',
  currency: 'USD',
  customerId: null,
  attributes: {},
  discount: 0,
  giftWrap: 0,
  shipping: 0,
  tax: 0,
  total: 0,
  trackingNumber: null,
  estimatedDelivery: null,
  deliveredAt: null,
};

describe('order payment fields', () => {
  it('defaults to no payment when an older API leaves them out', () => {
    const order = orderSchema.parse(oldOrder);
    expect(order.paymentStatus).toBe('none');
    expect(order.card).toBeNull();
    expect(order.paidAt).toBeNull();
  });

  it('reads a paid order with its card', () => {
    const order = orderSchema.parse({
      ...oldOrder,
      paymentStatus: 'paid',
      card: { brand: 'visa', last4: '4242' },
      paidAt: '2026-11-29T12:00:00.000Z',
    });
    expect(order.paymentStatus).toBe('paid');
    expect(order.card).toEqual({ brand: 'visa', last4: '4242' });
    expect(order.paidAt).toBe('2026-11-29T12:00:00.000Z');
  });

  it('keeps a payment status it does not know', () => {
    expect(orderSchema.parse({ ...oldOrder, paymentStatus: 'disputed' }).paymentStatus).toBe('disputed');
  });

  it('reads a card whose brand and last digits are null', () => {
    const order = orderSchema.parse({ ...oldOrder, card: { brand: null, last4: null } });
    expect(order.card).toEqual({ brand: null, last4: null });
  });
});

describe('payment labels', () => {
  it('names every payment status', () => {
    expect(PAYMENT_STATUSES.map(paymentLabel)).toEqual([
      'No payment',
      'Awaiting payment',
      'Paid',
      'Expired',
      'Refunded',
    ]);
  });

  it('shows an unknown payment status as it is', () => {
    expect(paymentLabel('disputed')).toBe('disputed');
  });
});

describe('card label', () => {
  it('shows the brand and the last four digits', () => {
    expect(cardLabel({ brand: 'visa', last4: '4242' })).toBe('Visa •••• 4242');
    expect(cardLabel({ brand: 'amex', last4: '0005' })).toBe('American Express •••• 0005');
  });

  it('shows a brand it does not know as Stripe names it', () => {
    expect(cardLabel({ brand: 'maestro', last4: '1234' })).toBe('maestro •••• 1234');
  });

  it('copes with missing parts', () => {
    expect(cardLabel({ brand: null, last4: '4242' })).toBe('Card •••• 4242');
    expect(cardLabel({ brand: 'visa', last4: null })).toBe('Visa');
    expect(cardLabel({ brand: null, last4: null })).toBeNull();
    expect(cardLabel({ brand: ' ', last4: '' })).toBeNull();
    expect(cardLabel(null)).toBeNull();
  });
});

describe('which orders can change their status and tracking', () => {
  it('leaves orders without payment and paid orders open', () => {
    for (const status of ['none', 'paid']) {
      expect(isUnpaid(status)).toBe(false);
      expect(orderEditLock(status)).toEqual({ locked: false, reason: null });
    }
  });

  it('locks unpaid orders, with a reason', () => {
    for (const status of ['awaiting', 'expired', 'refunded']) {
      expect(isUnpaid(status)).toBe(true);
      const lock = orderEditLock(status);
      expect(lock.locked).toBe(true);
      expect(lock.reason).toMatch(/status and tracking number/);
    }
    expect(orderEditLock('awaiting').reason).toMatch(/not paid yet/);
    expect(orderEditLock('expired').reason).toMatch(/never paid and has expired/);
    expect(orderEditLock('refunded').reason).toMatch(/was refunded/);
  });

  it('locks a payment status it does not know, like the API', () => {
    expect(isUnpaid('disputed')).toBe(true);
    expect(orderEditLock('disputed').reason).toMatch(/not paid \(disputed\)/);
  });
});
