/**
 * The Sentry options of the portal, as plain functions so they can be tested without a browser.
 * `src/instrument.ts` calls Sentry.init with them, and only when a DSN is set.
 *
 * SDK 11 has no `enableLogs` (logs are always on; they are sent only by Sentry.logger or an integration) and no
 * `sendDefaultPii`: what is collected is set by `dataCollection`, which by default collects everything.
 */
import type { BrowserOptions, Log } from '@sentry/react';

/** The DSN, or undefined when Sentry must stay off: no DSN, or a Vitest run (Vite loads `.env.local` there too). */
export function sentryDsn(dsn: string | undefined, mode: string): string | undefined {
  if (mode === 'test') return undefined;
  return dsn?.trim() || undefined;
}

/**
 * Matches the URLs of the API's origin and nothing else, so trace headers go only to our API. A plain string
 * would match anywhere in the URL (`http://localhost:4000` would also match `http://localhost:40001`).
 */
export function apiOriginPattern(apiUrl: string, base: string): RegExp {
  const origin = new URL(apiUrl, base).origin;
  const escaped = origin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${escaped}(?:[/?#]|$)`, 'i');
}

/** An email address, plain or URL-encoded. */
const EMAIL = /[^\s@/?&=:"'<>()]+(?:@|%40)[^\s@/?&=:"'<>()]+\.[a-z]{2,}/gi;
/** The value of an `email=` query parameter, whatever it holds. */
const EMAIL_PARAM = /(email=)[^&#\s:]+/gi;

const scrub = (text: string) => text.replace(EMAIL_PARAM, '$1[Filtered]').replace(EMAIL, '[Filtered]');

/**
 * Keeps customer data out of Sentry Logs: masks email addresses in the message and its parameters. The portal
 * shows customers' emails, so an error logged about a customer or an order can carry one.
 */
export function scrubLog(log: Log): Log {
  log.message = scrub(String(log.message));
  if (log.attributes) {
    for (const [key, value] of Object.entries(log.attributes)) {
      if (typeof value === 'string') log.attributes[key] = scrub(value);
    }
  }
  return log;
}

interface SentryEnv {
  dsn: string;
  environment: string | undefined;
  mode: string;
  dev: boolean;
  apiUrl: string;
  base: string;
}

/** Every option except the integrations, which need the router and are added in `src/instrument.ts`. */
export function sentryOptions({ dsn, environment, mode, dev, apiUrl, base }: SentryEnv) {
  return {
    dsn,
    environment: environment?.trim() || mode,
    // Every trace while developing, one in ten in production.
    tracesSampleRate: dev ? 1.0 : 0.1,
    tracePropagationTargets: [apiOriginPattern(apiUrl, base)],
    // The SDK 11 form of `sendDefaultPii: false`. The portal shows customers' names, emails, addresses and
    // orders, and the session is the API's HttpOnly cookies: so no user fields, no cookies, no request or
    // response bodies, and no headers that carry cookies, client IPs or credentials.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpBodies: [],
      httpHeaders: { deny: ['cookie', 'forwarded', '-ip', 'remote-', 'via', '-user', 'authorization'] },
    },
    beforeSendLog: scrubLog,
  } satisfies BrowserOptions;
}
