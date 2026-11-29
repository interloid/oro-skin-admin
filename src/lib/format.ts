/** Display formatting. The API sends money as integers in minor units and dates as ISO strings. */

const LOCALE = 'en-US';

function fractionDigits(currency: string): number {
  return (
    new Intl.NumberFormat(LOCALE, { style: 'currency', currency }).resolvedOptions()
      .maximumFractionDigits ?? 2
  );
}

/** 12500, "USD" becomes "$125.00". An unknown currency code falls back to the number and the code. */
export function formatMoney(minorUnits: number, currency = 'USD'): string {
  try {
    const digits = fractionDigits(currency);
    return new Intl.NumberFormat(LOCALE, { style: 'currency', currency }).format(
      minorUnits / 10 ** digits,
    );
  } catch {
    return `${(minorUnits / 100).toFixed(2)} ${currency}`;
  }
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat(LOCALE).format(value);
}

/** A full ISO timestamp as "Nov 26, 2026, 5:56 PM", in the viewer's time zone unless one is given. */
export function formatDateTime(iso: string, timeZone?: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(LOCALE, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  }).format(date);
}

/**
 * The exact moment, for a `title`: "Thursday, November 26, 2026 at 5:56:59 PM UTC", with the name of the
 * viewer's time zone unless one is given.
 */
export function formatExactDateTime(iso: string, timeZone?: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(LOCALE, {
    dateStyle: 'full',
    timeStyle: 'long',
    timeZone,
  }).format(date);
}

/** A full ISO timestamp as "Nov 26, 2026", in the viewer's time zone unless one is given. */
export function formatDate(iso: string, timeZone?: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium', timeZone }).format(date);
}

/**
 * A calendar day, `YYYY-MM-DD`, as "Jun 30, 2026". It is a day, not a moment: it is read in UTC so it
 * never slips to the day before in time zones west of Greenwich.
 */
export function formatDay(day: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return day;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (Number.isNaN(date.getTime())) return day;
  return new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium', timeZone: 'UTC' }).format(date);
}

/** Seconds as a short wait: "45 seconds", "1 minute", "12 minutes". */
export function formatWait(seconds: number): string {
  if (seconds < 60) {
    const whole = Math.max(1, Math.ceil(seconds));
    return `${whole} ${whole === 1 ? 'second' : 'seconds'}`;
  }
  const minutes = Math.ceil(seconds / 60);
  return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
}
