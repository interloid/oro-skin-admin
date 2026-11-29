import { describe, expect, it } from 'vitest';
import { apiOriginPattern, scrubLog, sentryDsn, sentryOptions } from './sentry-options';

describe('sentryDsn', () => {
  it('is off without a DSN and under Vitest', () => {
    expect(sentryDsn(undefined, 'production')).toBeUndefined();
    expect(sentryDsn('  ', 'production')).toBeUndefined();
    expect(sentryDsn('https://key@sentry.example/1', 'test')).toBeUndefined();
  });

  it('is on with a DSN outside tests', () => {
    expect(sentryDsn(' https://key@sentry.example/1 ', 'development')).toBe('https://key@sentry.example/1');
  });

  it('is off in this test run even though .env.local may hold a DSN', () => {
    expect(sentryDsn(import.meta.env.VITE_SENTRY_DSN, import.meta.env.MODE)).toBeUndefined();
  });
});

describe('apiOriginPattern', () => {
  const pattern = apiOriginPattern('http://localhost:4000/api', 'http://localhost:5173');

  it('matches the API origin only', () => {
    expect(pattern.test('http://localhost:4000/api/admin/orders')).toBe(true);
    expect(pattern.test('http://localhost:4000')).toBe(true);
    expect(pattern.test('http://localhost:40001/api')).toBe(false);
    expect(pattern.test('http://localhost:5173/api')).toBe(false);
    expect(pattern.test('https://evil.example/?u=http://localhost:4000/')).toBe(false);
    expect(pattern.test('/api/admin/orders')).toBe(false);
  });

  it('reads a relative API URL against the page origin', () => {
    const relative = apiOriginPattern('/api', 'https://admin.example.com');
    expect(relative.test('https://admin.example.com/api/auth/me')).toBe(true);
  });
});

describe('sentryOptions', () => {
  const base = { dsn: 'd', mode: 'production', apiUrl: 'http://localhost:4000/api', base: 'http://x' };

  it('samples every trace in dev and one in ten otherwise', () => {
    expect(sentryOptions({ ...base, environment: undefined, dev: true }).tracesSampleRate).toBe(1);
    expect(sentryOptions({ ...base, environment: undefined, dev: false }).tracesSampleRate).toBe(0.1);
  });

  it('falls back to the mode for the environment', () => {
    expect(sentryOptions({ ...base, environment: ' ', dev: false }).environment).toBe('production');
    expect(sentryOptions({ ...base, environment: 'staging', dev: false }).environment).toBe('staging');
  });

  it('keeps bodies, cookies and user fields out', () => {
    const { dataCollection } = sentryOptions({ ...base, environment: undefined, dev: false });
    expect(dataCollection.httpBodies).toEqual([]);
    expect(dataCollection.cookies).toBe(false);
    expect(dataCollection.userInfo).toBe(false);
  });
});

describe('scrubLog', () => {
  it('masks email addresses in the message and its parameters, plain or URL-encoded', () => {
    const log = scrubLog({
      level: 'error',
      message: 'GET /admin/customers?email=jane%40example.com: 500 for jane@example.com',
      attributes: { 'sentry.message.parameter.0': 'a.b+c@shop.co.uk', count: 3 },
    });
    expect(log.message).toBe('GET /admin/customers?email=[Filtered]: 500 for [Filtered]');
    expect(log.attributes).toEqual({ 'sentry.message.parameter.0': '[Filtered]', count: 3 });
  });

  it('leaves a line without an email alone', () => {
    expect(scrubLog({ level: 'warn', message: 'Order ORO-1001 saved' }).message).toBe('Order ORO-1001 saved');
  });
});
