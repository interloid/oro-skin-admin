import { describe, expect, it } from 'vitest';
import { formatMoney } from './format';
import {
  currencyFractionDigits,
  MAX_MINOR_UNITS,
  minorUnitsToInput,
  parseMoney,
  parseStock,
} from './money';

const minor = (text: string, digits?: number) => {
  const parsed = parseMoney(text, digits);
  return parsed.ok ? parsed.minorUnits : parsed.message;
};
const refused = (text: string, digits?: number) => parseMoney(text, digits).ok === false;

describe('parseMoney', () => {
  it('reads an amount into minor units', () => {
    expect(minor('12')).toBe(1200);
    expect(minor('12.5')).toBe(1250);
    expect(minor('12.50')).toBe(1250);
    expect(minor('0.07')).toBe(7);
    expect(minor('.5')).toBe(50);
    expect(minor('1,234.56')).toBe(123456);
    expect(minor('0')).toBe(0);
    expect(minor('0.00')).toBe(0);
    expect(minor('12.')).toBe(1200);
    expect(minor('  125.00  ')).toBe(12500);
    expect(minor('007.10')).toBe(710);
    expect(minor('1,234,567.89')).toBe(123456789);
  });

  it('has no floating point drift', () => {
    // Each of these is off by one cent, or not an integer, when worked out as Number(text) * 100
    expect(minor('19.99')).toBe(1999);
    expect(minor('0.29')).toBe(29);
    expect(minor('1.15')).toBe(115);
    expect(minor('4.35')).toBe(435);
    expect(minor('8.20')).toBe(820);
    expect(minor('1.10')).toBe(110);
    expect(minor('64.90')).toBe(6490);
    expect(minor('9.95')).toBe(995);
    expect(minor('1005.01')).toBe(100501);
  });

  it('refuses a negative amount', () => {
    expect(minor('-5')).toBe('The amount cannot be negative.');
    expect(refused('-0.01')).toBe(true);
    expect(refused('−5')).toBe(true);
  });

  it('refuses what is not a plain amount', () => {
    for (const text of ['', '   ', 'abc', '12abc', '$12', '12 50', '1e3', '0x10', '1.2.3', '.', ',', 'NaN', 'Infinity', '+5', '١٢']) {
      expect(refused(text), text).toBe(true);
    }
    expect(minor('')).toBe('Enter an amount.');
    expect(minor('abc')).toBe('Enter an amount in digits, like 12.50.');
  });

  it('refuses commas that are not thousands separators', () => {
    for (const text of ['12,5', '12,50', '1,23', '1,2345', ',123', '1,,234', '1234,567', '1,234,56']) {
      expect(refused(text), text).toBe(true);
    }
  });

  it('never rounds: more decimals than the currency has are refused', () => {
    expect(minor('12.345')).toBe('Use at most 2 decimals.');
    expect(refused('0.001')).toBe(true);
    expect(refused('12.500')).toBe(true);
  });

  it('follows the number of decimals of the currency', () => {
    expect(minor('1250', 0)).toBe(1250);
    expect(minor('1,250', 0)).toBe(1250);
    expect(minor('12.5', 0)).toBe('This currency has no decimals.');
    expect(minor('1.234', 3)).toBe(1234);
    expect(minor('1.2', 3)).toBe(1200);
  });

  it('refuses an amount the API cannot store', () => {
    expect(minor('21474836.47')).toBe(MAX_MINOR_UNITS);
    expect(minor('21474836.48')).toBe('The amount is too large.');
    expect(minor('99999999999999999999999')).toBe('The amount is too large.');
    expect(minor('0000000000000000000012.50')).toBe(1250);
  });
});

describe('minorUnitsToInput', () => {
  it('writes minor units as the text of an input', () => {
    expect(minorUnitsToInput(12500)).toBe('125.00');
    expect(minorUnitsToInput(1250)).toBe('12.50');
    expect(minorUnitsToInput(7)).toBe('0.07');
    expect(minorUnitsToInput(50)).toBe('0.50');
    expect(minorUnitsToInput(0)).toBe('0.00');
    expect(minorUnitsToInput(123456)).toBe('1234.56');
    expect(minorUnitsToInput(-250)).toBe('-2.50');
    expect(minorUnitsToInput(1250, 0)).toBe('1250');
    expect(minorUnitsToInput(1234, 3)).toBe('1.234');
    expect(minorUnitsToInput(1.5)).toBe('');
  });

  it('goes there and back without changing a cent', () => {
    for (let amount = 0; amount <= 20_000; amount += 1) {
      expect(minor(minorUnitsToInput(amount))).toBe(amount);
    }
    for (const amount of [99_999, 100_000, 123_456_789, MAX_MINOR_UNITS]) {
      expect(minor(minorUnitsToInput(amount))).toBe(amount);
      expect(minor(minorUnitsToInput(amount, 0), 0)).toBe(amount);
      expect(minor(minorUnitsToInput(amount, 3), 3)).toBe(amount);
    }
  });

  it('agrees with what the tables show', () => {
    // "$1,234.56" on screen, "1234.56" in the input, 123456 on the wire
    expect(formatMoney(123456, 'USD')).toBe('$1,234.56');
    expect(minor(formatMoney(123456, 'USD').replace('$', ''))).toBe(123456);
    expect(minor(formatMoney(7, 'USD').replace('$', ''))).toBe(7);
  });
});

describe('currencyFractionDigits', () => {
  it('knows the decimals of a currency', () => {
    expect(currencyFractionDigits('USD')).toBe(2);
    expect(currencyFractionDigits('JPY')).toBe(0);
    expect(currencyFractionDigits('KWD')).toBe(3);
    expect(currencyFractionDigits('not a code')).toBe(2);
  });
});

describe('parseStock', () => {
  it('reads a whole number, 0 or more', () => {
    expect(parseStock('0')).toEqual({ ok: true, units: 0 });
    expect(parseStock(' 25 ')).toEqual({ ok: true, units: 25 });
    expect(parseStock('007')).toEqual({ ok: true, units: 7 });
  });

  it('refuses everything else', () => {
    for (const text of ['', '-1', '1.5', '1,000', 'ten', '1e2', '99999999999']) {
      expect(parseStock(text).ok, text).toBe(false);
    }
  });
});
