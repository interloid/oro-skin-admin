import { describe, expect, it } from 'vitest';
import {
  canMoveStatus,
  isFinalStatus,
  isOrderStatus,
  nextStatuses,
  ORDER_STATUSES,
} from './order-status';
import { statusLabel } from './orders';

describe('order status moves', () => {
  it('offers the moves the API allows', () => {
    expect(nextStatuses('pending')).toEqual(['processing', 'in-transit', 'delivered', 'cancelled']);
    expect(nextStatuses('processing')).toEqual(['in-transit', 'delivered', 'cancelled']);
    expect(nextStatuses('in-transit')).toEqual(['delivered']);
    expect(nextStatuses('delivered')).toEqual([]);
    expect(nextStatuses('cancelled')).toEqual([]);
  });

  it('offers nothing for a status it does not know', () => {
    expect(nextStatuses('returned')).toEqual([]);
    expect(isOrderStatus('returned')).toBe(false);
    expect(canMoveStatus('returned', 'delivered')).toBe(false);
    expect(canMoveStatus('pending', 'returned')).toBe(false);
  });

  it('checks every pair of statuses', () => {
    const allowed = new Set([
      'pending>processing',
      'pending>in-transit',
      'pending>delivered',
      'pending>cancelled',
      'processing>in-transit',
      'processing>delivered',
      'processing>cancelled',
      'in-transit>delivered',
    ]);
    for (const from of ORDER_STATUSES) {
      for (const to of ORDER_STATUSES) {
        // The status an order already has is always accepted
        const expected = from === to || allowed.has(`${from}>${to}`);
        expect(canMoveStatus(from, to), `${from} to ${to}`).toBe(expected);
      }
    }
  });

  it('never moves backwards, and a parcel that has left cannot be cancelled', () => {
    expect(canMoveStatus('processing', 'pending')).toBe(false);
    expect(canMoveStatus('in-transit', 'processing')).toBe(false);
    expect(canMoveStatus('in-transit', 'cancelled')).toBe(false);
    expect(canMoveStatus('delivered', 'cancelled')).toBe(false);
    expect(canMoveStatus('cancelled', 'pending')).toBe(false);
  });

  it('knows the final statuses', () => {
    expect(ORDER_STATUSES.filter(isFinalStatus)).toEqual(['delivered', 'cancelled']);
    expect(isFinalStatus('returned')).toBe(false);
  });

  it('has a label for every status', () => {
    expect(ORDER_STATUSES.map(statusLabel)).toEqual([
      'Pending',
      'Processing',
      'In transit',
      'Delivered',
      'Cancelled',
    ]);
    expect(statusLabel('returned')).toBe('returned');
  });
});
