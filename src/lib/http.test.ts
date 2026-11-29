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

describe('writes and whole objects', () => {
  it('hands back a page exactly as the API sent it, unknown keys and key order included', async () => {
    const stored =
      '{"theme":{"tone":"warm"},"slug":"home","sections":[{"extra":1,"type":"hero","props":{"b":2,"a":1},"id":"h"}],"title":"Home","zzz":null}';
    fetchMock.mockResolvedValueOnce(
      new Response(stored, { status: 200, headers: { 'content-type': 'application/json' } }),
    );
    const page = await api.admin.page('home');
    expect(JSON.stringify(page)).toBe(stored);
    expect(calls()).toEqual([`GET ${BASE}/admin/pages/home`]);
  });

  it('still refuses a page that is not a page', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { slug: 'home', title: 'Home' }));
    await expect(api.admin.page('home')).rejects.toMatchObject({ kind: 'shape' });
  });

  it('sends the whole page back on save', async () => {
    const page = { odd: true, slug: 'home', title: 'Home', sections: [], tail: [1] };
    fetchMock.mockResolvedValueOnce(json(200, page));
    await api.admin.replacePage('home', page);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toBe(`${BASE}/admin/pages/home`);
    expect(init?.method).toBe('PUT');
    expect(init?.body).toBe(JSON.stringify(page));
  });

  it('sends only the changed fields of an order, to the escaped id', async () => {
    fetchMock.mockResolvedValueOnce(apiError(409, 'An order cannot go from "delivered" to "pending"'));
    const error = (await api.admin
      .updateOrder('ORO 1/2', { trackingNumber: null })
      .catch((e: unknown) => e)) as ApiError;
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toBe(`${BASE}/admin/orders/ORO%201%2F2`);
    expect(init?.method).toBe('PATCH');
    expect(init?.body).toBe('{"trackingNumber":null}');
    // The API's own sentence is what the screen shows
    expect(error.status).toBe(409);
    expect(error.message).toBe('An order cannot go from "delivered" to "pending"');
    expect(error.requestId).toBe('req-1');
  });

  it('keeps every validation message of a 400', async () => {
    fetchMock.mockResolvedValueOnce(
      json(400, {
        error: 'price must be 0 or more',
        message: 'price must be 0 or more',
        statusCode: 400,
        requestId: 'req-2',
        details: ['price must be 0 or more', 'inventory must be a whole number of units'],
      }),
    );
    const error = (await api.admin
      .updateVariant('skin-tint', 100101, { price: -1 })
      .catch((e: unknown) => e)) as ApiError;
    expect(String(fetchMock.mock.calls[0]![0])).toBe(`${BASE}/admin/products/skin-tint/variants/100101`);
    expect(error.message).toBe('price must be 0 or more');
    expect(error.details).toHaveLength(2);
  });

  it('names the wait of a 429 on a save', async () => {
    fetchMock.mockResolvedValueOnce(apiError(429, 'Too many requests.', { 'retry-after': '42' }));
    const error = (await api.admin.replaceSite({ name: 'Oroskin' }).catch((e: unknown) => e)) as ApiError;
    expect(error.retryAfterSeconds).toBe(42);
    expect(error.message).toBe('Too many requests. Try again in 42 seconds.');
  });

  it('asks for one page of a list', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { items: [], total: 0, page: 2, pageSize: 25 }));
    await expect(api.admin.searchOrders({ page: 2, pageSize: 25, status: 'pending', q: 'ana' })).resolves.toEqual({
      items: [],
      total: 0,
      page: 2,
      pageSize: 25,
    });
    expect(calls()).toEqual([`GET ${BASE}/admin/orders/search?page=2&pageSize=25&status=pending&q=ana`]);
  });

  it('reads a summary from before revenue per currency existed', async () => {
    fetchMock.mockResolvedValueOnce(
      json(200, {
        customers: 1,
        orders: 2,
        products: 3,
        newsletterSubscribers: 4,
        contactMessages: 5,
        revenue: 600,
        currency: 'USD',
      }),
    );
    await expect(api.admin.summary()).resolves.toMatchObject({ revenue: 600, revenueByCurrency: [] });
  });
});
