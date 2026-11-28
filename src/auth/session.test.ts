import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/http';
import { loadAdmin, NOT_ADMIN_MESSAGE, sessionEndReason, signInAsAdmin } from './session';

const BASE = 'http://localhost:4000/api';
const admin = { id: 1, email: 'admin@example.com', role: 'admin', customerId: null };
const customer = { id: 2, email: 'ana@example.com', role: 'customer', customerId: 12 };

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const unauthorized = () =>
  json(401, { error: 'Unauthorized', message: 'Unauthorized', statusCode: 401, requestId: 'r' });
const session = (user: unknown) =>
  json(200, { accessToken: 'a', refreshToken: 'b', expiresIn: 900, refreshExpiresAt: 'x', user });

const fetchMock = vi.fn<typeof fetch>();
const calls = () => fetchMock.mock.calls.map(([url, init]) => `${init?.method ?? 'GET'} ${String(url)}`);

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('signInAsAdmin', () => {
  it('lets the admin in', async () => {
    fetchMock.mockResolvedValueOnce(session(admin));
    await expect(signInAsAdmin('admin@example.com', 'x')).resolves.toMatchObject({ role: 'admin' });
    expect(calls()).toEqual([`POST ${BASE}/auth/sign-in`]);
  });

  it('signs a customer out again and says why', async () => {
    fetchMock
      .mockResolvedValueOnce(session(customer))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(signInAsAdmin('ana@example.com', 'x')).rejects.toThrow(NOT_ADMIN_MESSAGE);
    expect(calls()).toEqual([`POST ${BASE}/auth/sign-in`, `POST ${BASE}/auth/sign-out`]);
  });

  it('still refuses the customer when the sign-out call fails', async () => {
    fetchMock
      .mockResolvedValueOnce(session(customer))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(signInAsAdmin('ana@example.com', 'x')).rejects.toThrow(NOT_ADMIN_MESSAGE);
  });
});

describe('loadAdmin', () => {
  it('answers the admin', async () => {
    fetchMock.mockResolvedValueOnce(json(200, admin));
    await expect(loadAdmin()).resolves.toEqual({ user: admin, notice: null });
  });

  it('answers nobody, without a notice, when no session can be found or refreshed', async () => {
    fetchMock.mockResolvedValueOnce(unauthorized()).mockResolvedValueOnce(unauthorized());
    await expect(loadAdmin()).resolves.toEqual({ user: null, notice: null });
    expect(calls()).toEqual([`GET ${BASE}/auth/me`, `POST ${BASE}/auth/refresh`]);
  });

  it('signs out a customer who is already signed in and says why', async () => {
    fetchMock
      .mockResolvedValueOnce(json(200, customer))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(loadAdmin()).resolves.toEqual({ user: null, notice: NOT_ADMIN_MESSAGE });
    expect(calls()).toEqual([`GET ${BASE}/auth/me`, `POST ${BASE}/auth/sign-out`]);
  });

  it('throws when the API cannot be reached, so the user is not treated as signed out', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(loadAdmin()).rejects.toMatchObject({ kind: 'network' });
  });
});

describe('sessionEndReason', () => {
  it('ends the session on 401 and 403 only', () => {
    const http = (status: number) => new ApiError('x', { kind: 'http', status });
    expect(sessionEndReason(http(401))).toBe('expired');
    expect(sessionEndReason(http(403))).toBe('not-admin');
    expect(sessionEndReason(http(429))).toBeNull();
    expect(sessionEndReason(http(500))).toBeNull();
    expect(sessionEndReason(new ApiError('x', { kind: 'network' }))).toBeNull();
    expect(sessionEndReason(new Error('x'))).toBeNull();
  });
});
