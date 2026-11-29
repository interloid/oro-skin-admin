import { describe, expect, it } from 'vitest';
import { auditActionLabel, auditTargetPath } from './audit';
import { formatExactDateTime } from './format';
import {
  checkNote,
  EMPTY_NOTE,
  isNoteDirty,
  limitCounter,
  localInputToIso,
  parseLocalDateTime,
  sortEvents,
  type NoteForm,
} from './order-events';
import { nextStatuses } from './order-status';
import { orderSchema } from './schemas';

/** An order as an API from before the timeline answers it: no `events`, no `cancelled`. */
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

const event = (id: number, happenedAt: string, type = 'note') => ({
  id,
  type,
  title: `Event ${id}`,
  detail: null,
  location: null,
  happenedAt,
});

describe('the order schema and the timeline', () => {
  it('reads an order of an older API: no events, not cancelled', () => {
    const order = orderSchema.parse(oldOrder);
    expect(order.events).toEqual([]);
    expect(order.cancelled).toBe(false);
  });

  it('reads the events and the cancelled flag', () => {
    const order = orderSchema.parse({
      ...oldOrder,
      status: 'cancelled',
      cancelled: true,
      events: [
        event(1, '2026-11-26T17:56:59.061Z', 'placed'),
        { ...event(2, '2026-11-27T08:00:00.000Z', 'tracking'), detail: '1Z999', location: 'Edison, NJ' },
        event(3, '2026-11-28T08:00:00.000Z', 'cancelled'),
      ],
    });
    expect(order.cancelled).toBe(true);
    expect(order.status).toBe('cancelled');
    expect(nextStatuses(order.status)).toEqual([]);
    expect(order.events.map((item) => item.type)).toEqual(['placed', 'tracking', 'cancelled']);
    expect(order.events[1]).toMatchObject({ detail: '1Z999', location: 'Edison, NJ' });
  });

  it('keeps an event type it does not know, and extra fields', () => {
    const order = orderSchema.parse({
      ...oldOrder,
      events: [{ ...event(9, '2026-11-27T08:00:00.000Z', 'returned'), carrier: 'UPS' }],
    });
    expect(order.events[0]).toMatchObject({ type: 'returned', carrier: 'UPS' });
  });

  it('refuses an event without a time', () => {
    const broken = { id: 1, type: 'note', title: 'x', detail: null, location: null };
    expect(orderSchema.safeParse({ ...oldOrder, events: [broken] }).success).toBe(false);
  });
});

describe('sortEvents', () => {
  it('puts the oldest first and leaves the input alone', () => {
    const input = [
      event(3, '2026-11-28T10:00:00.000Z'),
      event(1, '2026-11-26T10:00:00.000Z'),
      event(2, '2026-11-27T10:00:00.000Z'),
    ];
    expect(sortEvents(input).map((item) => item.id)).toEqual([1, 2, 3]);
    expect(input.map((item) => item.id)).toEqual([3, 1, 2]);
  });

  it('keeps events of the same moment in the order they were written', () => {
    const at = '2026-11-28T10:00:00.000Z';
    const sorted = sortEvents([event(8, at, 'tracking'), event(7, at, 'in-transit'), event(2, at)]);
    expect(sorted.map((item) => item.id)).toEqual([2, 7, 8]);
  });

  it('compares moments, not texts', () => {
    // 09:00+05:30 is 03:30 UTC, before 04:00Z, although its text sorts after
    const sorted = sortEvents([event(1, '2026-11-28T04:00:00Z'), event(2, '2026-11-28T09:00:00+05:30')]);
    expect(sorted.map((item) => item.id)).toEqual([2, 1]);
  });

  it('places a later note that happened earlier where it happened', () => {
    const sorted = sortEvents([
      event(1, '2026-11-26T10:00:00.000Z', 'placed'),
      event(2, '2026-11-28T10:00:00.000Z', 'delivered'),
      event(3, '2026-11-27T10:00:00.000Z', 'note'),
    ]);
    expect(sorted.map((item) => item.type)).toEqual(['placed', 'note', 'delivered']);
  });

  it('puts a time it cannot read last', () => {
    const sorted = sortEvents([event(1, 'soon'), event(2, '2026-11-27T10:00:00.000Z')]);
    expect(sorted.map((item) => item.id)).toEqual([2, 1]);
  });

  it('answers an empty list for no events', () => {
    expect(sortEvents([])).toEqual([]);
  });
});

describe('localInputToIso', () => {
  const utc = () => 0;
  const india = () => 330;
  const newYork = () => -300;
  const moment = (iso: string | null) => new Date(iso ?? '').toISOString();

  it('writes Z for UTC and adds the seconds', () => {
    expect(localInputToIso('2026-12-02T09:15', utc)).toBe('2026-12-02T09:15:00Z');
    expect(localInputToIso('2026-12-02T09:15:42', utc)).toBe('2026-12-02T09:15:42Z');
  });

  it('keeps the clock time and names the offset east of UTC', () => {
    const iso = localInputToIso('2026-11-29T14:30', india);
    expect(iso).toBe('2026-11-29T14:30:00+05:30');
    expect(moment(iso)).toBe('2026-11-29T09:00:00.000Z');
  });

  it('just after midnight east of UTC is still the day before in UTC', () => {
    const iso = localInputToIso('2026-11-29T00:05', india);
    expect(iso).toBe('2026-11-29T00:05:00+05:30');
    expect(moment(iso)).toBe('2026-11-28T18:35:00.000Z');
  });

  it('late evening west of UTC is already the next day in UTC', () => {
    const iso = localInputToIso('2026-12-31T23:30', newYork);
    expect(iso).toBe('2026-12-31T23:30:00-05:00');
    expect(moment(iso)).toBe('2027-01-01T04:30:00.000Z');
  });

  it('just after midnight in UTC stays on its day', () => {
    expect(moment(localInputToIso('2026-01-01T00:00', utc))).toBe('2026-01-01T00:00:00.000Z');
  });

  it('asks for the offset of the day typed, not of today', () => {
    // A zone with summer time: +60 in winter, +120 in summer
    const berlin = ({ month }: { month: number }) => (month >= 4 && month <= 10 ? 120 : 60);
    expect(localInputToIso('2026-07-01T12:00', berlin)).toBe('2026-07-01T12:00:00+02:00');
    expect(localInputToIso('2026-12-01T12:00', berlin)).toBe('2026-12-01T12:00:00+01:00');
  });

  it('handles an offset that is not whole hours, west of UTC', () => {
    const iso = localInputToIso('2026-11-29T00:10', () => -210);
    expect(iso).toBe('2026-11-29T00:10:00-03:30');
    expect(moment(iso)).toBe('2026-11-29T03:40:00.000Z');
  });

  it("uses the machine's zone when no offset is given", () => {
    const iso = localInputToIso('2026-11-29T00:05');
    expect(iso).not.toBeNull();
    expect(new Date(iso ?? '').getTime()).toBe(new Date(2026, 10, 29, 0, 5, 0).getTime());
  });

  it('refuses what is not a date and time', () => {
    for (const bad of ['', '2026-11-29', '29/11/2026 10:00', '2026-11-29T24:00', '2026-11-29T10:60', 'now']) {
      expect(localInputToIso(bad, utc), bad).toBeNull();
    }
  });

  it('refuses a day that does not exist', () => {
    expect(parseLocalDateTime('2026-02-30T10:00')).toBeNull();
    expect(parseLocalDateTime('2026-13-01T10:00')).toBeNull();
    expect(parseLocalDateTime('2028-02-29T10:00')).not.toBeNull();
    expect(localInputToIso('2027-02-29T10:00', utc)).toBeNull();
  });
});

describe('checkNote', () => {
  const placedAt = '2026-11-26T17:56:59.061Z';
  const context = { placedAt, offsetAt: () => 0, now: new Date('2026-11-29T12:00:00Z') };
  const form = (over: Partial<NoteForm>): NoteForm => ({ ...EMPTY_NOTE, ...over });

  it('needs a title', () => {
    expect(checkNote(EMPTY_NOTE, context)).toEqual({ errors: { title: 'Write a title.' }, body: null });
    expect(checkNote(form({ title: '   ', detail: 'x' }), context).body).toBeNull();
  });

  it('sends the title alone when nothing else is typed', () => {
    expect(checkNote(form({ title: 'Held at customs' }), context)).toEqual({
      errors: {},
      body: { title: 'Held at customs' },
    });
  });

  it('trims the texts and leaves empty ones out', () => {
    const { body } = checkNote(
      form({ title: '  Held at customs ', detail: '  ', location: ' Newark, NJ ' }),
      context,
    );
    expect(body).toEqual({ title: 'Held at customs', location: 'Newark, NJ' });
  });

  it('sends every field that is filled, the time with its offset', () => {
    const { body } = checkNote(
      form({ title: 'T', detail: 'D', location: 'L', happenedAt: '2026-11-28T00:05' }),
      { ...context, offsetAt: () => 330 },
    );
    expect(body).toEqual({ title: 'T', detail: 'D', location: 'L', happenedAt: '2026-11-28T00:05:00+05:30' });
  });

  it('accepts texts at their limits and refuses one character more', () => {
    const atLimit = form({ title: 'a'.repeat(200), detail: 'b'.repeat(1000), location: 'c'.repeat(200) });
    expect(checkNote(atLimit, context).body).not.toBeNull();
    const over = checkNote(
      form({ title: 'a'.repeat(201), detail: 'b'.repeat(1001), location: 'c'.repeat(201) }),
      context,
    );
    expect(over.body).toBeNull();
    expect(Object.keys(over.errors).sort()).toEqual(['detail', 'location', 'title']);
  });

  it('counts the length after trimming, as the API does', () => {
    expect(checkNote(form({ title: ` ${'a'.repeat(200)} ` }), context).body).not.toBeNull();
  });

  it('refuses a time before the order was placed', () => {
    const early = checkNote(form({ title: 'T', happenedAt: '2026-11-26T17:56' }), context);
    expect(early.body).toBeNull();
    expect(early.errors.happenedAt).toMatch(/before the order was placed/);
    expect(checkNote(form({ title: 'T', happenedAt: '2026-11-26T17:57' }), context).body).not.toBeNull();
  });

  it('compares with the placing time as moments, across zones', () => {
    // 23:30 on the 26th in India is 18:00 UTC: after 17:56 UTC
    const india = { ...context, offsetAt: () => 330 };
    expect(checkNote(form({ title: 'T', happenedAt: '2026-11-26T23:30' }), india).body).not.toBeNull();
    expect(checkNote(form({ title: 'T', happenedAt: '2026-11-26T23:20' }), india).body).toBeNull();
  });

  it('refuses a time in the future only when it is told what time it is', () => {
    const future = form({ title: 'T', happenedAt: '2026-11-29T12:01' });
    expect(checkNote(future, context).errors.happenedAt).toMatch(/in the future/);
    expect(checkNote(future, { placedAt, offsetAt: () => 0 }).body).not.toBeNull();
    expect(checkNote(form({ title: 'T', happenedAt: '2026-11-29T12:00' }), context).body).not.toBeNull();
  });

  it('refuses a time it cannot read', () => {
    const { errors, body } = checkNote(form({ title: 'T', happenedAt: '2026-02-30T10:00' }), context);
    expect(body).toBeNull();
    expect(errors.happenedAt).toBeDefined();
  });

  it('knows when the form has something typed', () => {
    expect(isNoteDirty(EMPTY_NOTE)).toBe(false);
    expect(isNoteDirty(form({ title: '  ' }))).toBe(false);
    expect(isNoteDirty(form({ location: 'x' }))).toBe(true);
    expect(isNoteDirty(form({ happenedAt: '2026-11-28T00:05' }))).toBe(true);
  });

  it('shows a counter only near the limit', () => {
    expect(limitCounter(0, 200)).toBeNull();
    expect(limitCounter(159, 200)).toBeNull();
    expect(limitCounter(160, 200)).toBe('160 / 200');
    expect(limitCounter(200, 200)).toBe('200 / 200');
  });
});

describe('the timeline elsewhere', () => {
  it('names the audit action and links it to the order', () => {
    expect(auditActionLabel('order.event')).toBe('Timeline note added');
    expect(auditTargetPath('order', 'ORO-1832')).toBe('/orders/ORO-1832');
  });

  it('formats the exact moment with its zone', () => {
    expect(formatExactDateTime('2026-11-26T17:56:59.061Z', 'UTC')).toBe(
      'Thursday, November 26, 2026 at 5:56:59 PM UTC',
    );
    expect(formatExactDateTime('2026-11-26T17:56:59.061Z', 'Asia/Kolkata')).toMatch(/11:26:59 PM GMT\+5:30$/);
    expect(formatExactDateTime('soon')).toBe('soon');
  });
});
