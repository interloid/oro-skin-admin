import { describe, expect, it } from 'vitest';
import { formatDate, formatDateTime, formatDay, formatMoney, formatNumber, formatWait } from './format';

describe('formatMoney', () => {
  it('reads minor units', () => {
    expect(formatMoney(12500, 'USD')).toBe('$125.00');
    expect(formatMoney(0, 'USD')).toBe('$0.00');
    expect(formatMoney(5, 'USD')).toBe('$0.05');
    expect(formatMoney(123456789, 'USD')).toBe('$1,234,567.89');
  });

  it('follows the currency', () => {
    expect(formatMoney(12500, 'GBP')).toBe('£125.00');
    // The yen has no minor unit
    expect(formatMoney(12500, 'JPY')).toBe('¥12,500');
  });

  it('does not throw on a currency code it does not know', () => {
    expect(formatMoney(12500, 'not a code')).toBe('125.00 not a code');
  });
});

describe('dates', () => {
  it('formats a timestamp in the given time zone', () => {
    expect(formatDateTime('2026-11-26T17:56:59.061Z', 'UTC')).toBe('Nov 26, 2026, 5:56 PM');
    expect(formatDateTime('2026-11-26T02:00:00.000Z', 'America/New_York')).toBe(
      'Nov 25, 2026, 9:00 PM',
    );
    expect(formatDate('2026-11-26T17:56:59.061Z', 'UTC')).toBe('Nov 26, 2026');
  });

  it('keeps a calendar day on its day whatever the time zone', () => {
    expect(formatDay('2026-06-30')).toBe('Jun 30, 2026');
    expect(formatDay('1992-04-18')).toBe('Apr 18, 1992');
  });

  it('gives back what it cannot read', () => {
    expect(formatDateTime('soon')).toBe('soon');
    expect(formatDate('soon')).toBe('soon');
    expect(formatDay('30/06/2026')).toBe('30/06/2026');
  });
});

describe('formatNumber and formatWait', () => {
  it('groups thousands', () => {
    expect(formatNumber(12500)).toBe('12,500');
  });

  it('words a wait', () => {
    expect(formatWait(1)).toBe('1 second');
    expect(formatWait(45)).toBe('45 seconds');
    expect(formatWait(60)).toBe('1 minute');
    expect(formatWait(61)).toBe('2 minutes');
    expect(formatWait(900)).toBe('15 minutes');
  });
});
