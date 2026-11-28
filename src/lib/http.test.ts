import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { api } from './api';
import { ApiError, request } from './http';

const BASE = 'http://localhost:4000/api';

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });
}

function apiError(status: number, message: string, headers: Record<string, string> = {}): Response {
  return json(
    status,
    { error: message, message, statusCode: status, requestId: 'req-1', details: [] },
    headers,
  );
}

const fetchMock = vi.fn<typeof fetch>();
const calls = () => fetchMock.mock.calls.map(([url, init]) => `${init?.method ?? 'GET'} ${String(url)}`);

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const thing = z.object({ ok: z.boolean() });

describe('request', () => {
  it('sends the cookies with every call and never an authorization header', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { ok: true }));
    await expect(request('/admin/summary', { schema: thing })).resolves.toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(`${BASE}/admin/summary`);
    expect(init?.credentials).toBe('include');
    expect(init?.headers).toBeUndefined();
  });

  it('refreshes once after a 401 and retries the call', async () => {
    fetchMock
      .mockResolvedValueOnce(apiError(401, 'Unauthorized'))
      .mockResolvedValueOnce(json(200, { user: {} }))
      .mockResolvedValueOnce(json(200, { ok: true }));
    await expect(request('/admin/orders', { schema: thing })).resolves.toEqual({ ok: true });
    expect(calls()).toEqual([
      `GET ${BASE}/admin/orders`,
      `POST ${BASE}/auth/refresh`,
      `GET ${BASE}/admin/orders`,
    ]);
    expect(fetchMock.mock.calls[1]![1]?.credentials).toBe('include');
  });

  it('gives up with the 401 when the refresh is refused, without a second try', async () => {
    fetchMock
      .mockResolvedValueOnce(apiError(401, 'Unauthorized'))
      .mockResolvedValueOnce(apiError(401, 'The session has ended'));
    const error = await request('/admin/orders', { schema: thing }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not loop when the retried call answers 401 again', async () => {
    fetchMock
      .mockResolvedValueOnce(apiError(401, 'Unauthorized'))
      .mockResolvedValueOnce(json(200, { user: {} }))
      .mockResolvedValueOnce(apiError(401, 'Unauthorized'));
    await expect(request('/admin/orders', { schema: thing })).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('shares one refresh between calls that fail at the same time', async () => {
    let releaseRefresh!: (response: Response) => void;
    const pendingRefresh = new Promise<Response>((resolve) => {
      releaseRefresh = resolve;
    });
    const seen = new Map<string, number>();
    fetchMock.mockImplementation((input) => {
      const url = String(input);
      const count = (seen.get(url) ?? 0) + 1;
      seen.set(url, count);
      if (url.endsWith('/auth/refresh')) return pendingRefresh;
      return Promise.resolve(count === 1 ? apiError(401, 'Unauthorized') : json(200, { ok: true }));
    });

    const both = Promise.all([
      request('/admin/orders', { schema: thing }),
      request('/admin/users', { schema: thing }),
    ]);
    await vi.waitFor(() => expect(seen.get(`${BASE}/auth/refresh`)).toBe(1));
    releaseRefresh(json(200, { user: {} }));
    await expect(both).resolves.toEqual([{ ok: true }, { ok: true }]);
    expect(seen.get(`${BASE}/auth/refresh`)).toBe(1);
  });

  it('shows a refresh that failed for another reason instead of ending the session', async () => {
    fetchMock
      .mockResolvedValueOnce(apiError(401, 'Unauthorized'))
      .mockResolvedValueOnce(apiError(503, 'Service unavailable'));
    await expect(request('/admin/orders', { schema: thing })).rejects.toMatchObject({
      status: 503,
      message: 'Service unavailable',
    });
  });

  it('never refreshes for sign-in or sign-out', async () => {
    fetchMock.mockResolvedValueOnce(apiError(401, 'Wrong email or password'));
    await expect(api.auth.signIn({ email: 'a@example.com', password: 'x' })).rejects.toMatchObject({
      status: 401,
      message: 'Wrong email or password',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(api.auth.signOut()).resolves.toBeUndefined();
    expect(calls().at(-1)).toBe(`POST ${BASE}/auth/sign-out`);
  });

  it('keeps the account of a sign-in and drops the tokens', async () => {
    fetchMock.mockResolvedValueOnce(
      json(200, {
        accessToken: 'a',
        refreshToken: 'b',
        expiresIn: 900,
        refreshExpiresAt: '2026-12-28T00:00:00.000Z',
        user: { id: 1, email: 'admin@example.com', role: 'admin', customerId: null },
      }),
    );
    const user = await api.auth.signIn({ email: 'admin@example.com', password: 'x' });
    expect(user).toEqual({ id: 1, email: 'admin@example.com', role: 'admin', customerId: null });
  });
});

describe('errors', () => {
  it("carries the API's message, request id and details", async () => {
    fetchMock.mockResolvedValueOnce(
      json(400, {
        error: 'email is not a valid email address',
        message: 'email is not a valid email address',
        statusCode: 400,
        requestId: 'req-42',
        details: ['email is not a valid email address', 'password is required'],
      }),
    );
    const error = (await request('/auth/sign-in', { method: 'POST', body: {} }).catch(
      (e: unknown) => e,
    )) as ApiError;
    expect(error.message).toBe('email is not a valid email address');
    expect(error.requestId).toBe('req-42');
    expect(error.details).toHaveLength(2);
    expect(error.kind).toBe('http');
  });

  it('adds the wait of a 429 when Retry-After can be read', async () => {
    fetchMock.mockResolvedValueOnce(apiError(429, 'Too many sign-in attempts', { 'retry-after': '840' }));
    const error = (await request('/auth/sign-in', {
      method: 'POST',
      body: {},
      refreshOn401: false,
    }).catch((e: unknown) => e)) as ApiError;
    expect(error.status).toBe(429);
    expect(error.retryAfterSeconds).toBe(840);
    expect(error.message).toBe('Too many sign-in attempts. Try again in 14 minutes.');
  });

  it('still has a message for a 429 without a readable Retry-After', async () => {
    fetchMock.mockResolvedValueOnce(new Response('slow down', { status: 429 }));
    await expect(request('/admin/users')).rejects.toMatchObject({
      status: 429,
      message: 'Too many requests. Wait a moment and try again.',
    });
  });

  it('has a readable message for 403', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 403 }));
    await expect(request('/admin/users')).rejects.toMatchObject({
      status: 403,
      message: 'This account is not allowed to do that.',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('turns a network failure into a readable error', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const error = (await request('/admin/users').catch((e: unknown) => e)) as ApiError;
    expect(error.kind).toBe('network');
    expect(error.status).toBe(0);
    expect(error.message).toMatch(/Could not reach the Oroskin API/);
  });

  it('rejects an answer that does not match the schema', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { ok: 'yes' }));
    await expect(request('/admin/summary', { schema: thing })).rejects.toMatchObject({
      kind: 'shape',
    });
  });
});
