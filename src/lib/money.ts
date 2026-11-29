/**
 * Money typed by the admin. The API takes an integer in minor units (12500 is $125.00). Everything here
 * works on the digits of the text: no decimal number is ever multiplied, so there is no rounding drift
 * (in floating point 19.99 * 100 is 1998.9999999999998).
 */

const LOCALE = 'en-US';

/** The largest amount the API stores (a 32-bit integer column). */
export const MAX_MINOR_UNITS = 2_147_483_647;

/** How many digits follow the decimal point in a currency: 2 for USD, 0 for JPY. An unknown code is 2. */
export function currencyFractionDigits(currency: string): number {
  try {
    return (
      new Intl.NumberFormat(LOCALE, { style: 'currency', currency }).resolvedOptions()
        .maximumFractionDigits ?? 2
    );
  } catch {
    return 2;
  }
}

export type MoneyParse = { ok: true; minorUnits: number } | { ok: false; message: string };

const fail = (message: string): MoneyParse => ({ ok: false, message });

/**
 * Reads an amount as it is typed, "12", "12.5", "12.50", ".5" or "1,234.56", into minor units.
 * Refused, with a sentence to show: an empty text, a negative amount, anything that is not a plain
 * amount, commas that are not thousands separators, more decimals than the currency has (an amount is
 * never rounded for the admin), and an amount larger than the API can store.
 */
export function parseMoney(text: string, fractionDigits = 2): MoneyParse {
  const value = text.trim();
  if (!value) return fail('Enter an amount.');
  if (/^[-−]/.test(value)) return fail('The amount cannot be negative.');
  const example = fractionDigits > 0 ? `12.${'5'.padEnd(fractionDigits, '0')}` : '1250';
  const match = /^(\d{1,3}(?:,\d{3})+|\d*)(?:\.(\d*))?$/.exec(value);
  if (!match) return fail(`Enter an amount in digits, like ${example}.`);
  const whole = (match[1] ?? '').replaceAll(',', '');
  const fraction = match[2] ?? '';
  if (!whole && !fraction) return fail(`Enter an amount in digits, like ${example}.`);
  if (fraction.length > fractionDigits) {
    return fail(
      fractionDigits === 0
        ? 'This currency has no decimals.'
        : `Use at most ${fractionDigits} decimals.`,
    );
  }
  const digits = `${whole}${fraction.padEnd(fractionDigits, '0')}`.replace(/^0+(?=\d)/, '');
  // Compared as text first, so a very long entry never becomes an inexact number.
  if (digits.length > String(MAX_MINOR_UNITS).length) return fail('The amount is too large.');
  const minorUnits = Number(digits || '0');
  if (minorUnits > MAX_MINOR_UNITS) return fail('The amount is too large.');
  return { ok: true, minorUnits };
}

/** Minor units as the text of an input: 12500 becomes "125.00", 7 becomes "0.07". No currency sign. */
export function minorUnitsToInput(minorUnits: number, fractionDigits = 2): string {
  if (!Number.isSafeInteger(minorUnits)) return '';
  const sign = minorUnits < 0 ? '-' : '';
  const digits = String(Math.abs(minorUnits));
  if (fractionDigits === 0) return `${sign}${digits}`;
  const padded = digits.padStart(fractionDigits + 1, '0');
  return `${sign}${padded.slice(0, -fractionDigits)}.${padded.slice(-fractionDigits)}`;
}

export type StockParse = { ok: true; units: number } | { ok: false; message: string };

/** Units in stock: a whole number, 0 or more. */
export function parseStock(text: string): StockParse {
  const value = text.trim();
  if (!value) return { ok: false, message: 'Enter the number in stock.' };
  if (!/^\d+$/.test(value)) return { ok: false, message: 'Stock is a whole number, 0 or more.' };
  if (value.replace(/^0+(?=\d)/, '').length > String(MAX_MINOR_UNITS).length) {
    return { ok: false, message: 'The number is too large.' };
  }
  const units = Number(value);
  if (units > MAX_MINOR_UNITS) return { ok: false, message: 'The number is too large.' };
  return { ok: true, units };
}
