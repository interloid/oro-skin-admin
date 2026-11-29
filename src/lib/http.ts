import type { z } from 'zod';
import { API_URL } from './env';
import { formatWait } from './format';

/**
 * The one place that talks to the network.
 *
 * - Every request sends the API's HttpOnly cookies (`credentials: 'include'`). No token is ever read,
 *   kept or sent by this code.
 * - A 401 triggers one `POST /auth/refresh` and one retry. Parallel 401s share a single refresh, because
 *   the API replaces the refresh token on every use.
 * - Every failure becomes an `ApiError` with a message that can be shown to the user.
 */

export type ApiErrorKind = 'http' | 'network' | 'shape';

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  /** The HTTP status; 0 when there was no usable answer */
  readonly status: number;
  readonly requestId: string | undefined;
  readonly details: string[];
  /** From `Retry-After` on a 429, when the browser lets us read it */
  readonly retryAfterSeconds: number | undefined;

  constructor(
    message: string,
    options: {
      kind: ApiErrorKind;
      status?: number;
      requestId?: string;
      details?: string[];
      retryAfterSeconds?: number;
    },
  ) {
    super(message);
    this.name = 'ApiError';
    this.kind = options.kind;
    this.status = options.status ?? 0;
    this.requestId = options.requestId;
    this.details = options.details ?? [];
    this.retryAfterSeconds = options.retryAfterSeconds;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/** A sentence for any thrown value, for places that show an error. */
export function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'Something went wrong. Try again.';
}

const NETWORK_MESSAGE =
  'Could not reach the Oroskin API. Check your connection and that the API is running, then try again.';

function fallbackMessage(status: number): string {
  if (status === 401) return 'You are not signed in, or your session has ended.';
  if (status === 403) return 'This account is not allowed to do that.';
  if (status === 429) return 'Too many requests. Wait a moment and try again.';
  if (status >= 500) return 'The server had a problem. Try again in a moment.';
  return `The request failed (status ${status}).`;
}

function readRetryAfter(response: Response): number | undefined {
  const raw = response.headers.get('retry-after');
  if (!raw) return undefined;
  const seconds = Number(raw);
  return Number.isFinite(seconds) && seconds >= 0 ? Math.ceil(seconds) : undefined;
}

/** Reads the API's one error shape: `{ error, message, statusCode, requestId, details }`. */
async function toApiError(response: Response): Promise<ApiError> {
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    body = undefined;
  }
  const fields = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  const status = response.status;
  let message =
    typeof fields.message === 'string' && fields.message.trim()
      ? fields.message.trim()
      : fallbackMessage(status);
  const retryAfterSeconds = status === 429 ? readRetryAfter(response) : undefined;
  if (retryAfterSeconds !== undefined) {
    message = `${message.replace(/\.$/, '')}. Try again in ${formatWait(retryAfterSeconds)}.`;
  }
  return new ApiError(message, {
    kind: 'http',
    status,
    requestId:
      typeof fields.requestId === 'string'
        ? fields.requestId
        : (response.headers.get('x-request-id') ?? undefined),
    details: Array.isArray(fields.details)
      ? fields.details.filter((item): item is string => typeof item === 'string')
      : [],
    retryAfterSeconds,
  });
}

async function send(path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(`${API_URL}${path}`, { ...init, credentials: 'include' });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(NETWORK_MESSAGE, { kind: 'network' });
  }
}

let refreshing: Promise<boolean> | null = null;

async function doRefresh(): Promise<boolean> {
  const response = await send('/auth/refresh', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}',
  });
  if (response.ok) return true;
  // 400 or 401: the session is over. Anything else (429, 5xx) is a problem to show, not a sign-out.
  if (response.status === 400 || response.status === 401) return false;
  throw await toApiError(response);
}

/**
 * Asks the API for a new access cookie with the refresh cookie. Resolves to false when the session has
 * ended. Calls made while a refresh is running wait for that same refresh.
 */
export function refreshSession(): Promise<boolean> {
  refreshing ??= doRefresh().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

export interface RequestOptions<S extends z.ZodType | undefined = undefined> {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** Sent as JSON, or as `multipart/form-data` when it is a `FormData` (the browser sets the boundary) */
  body?: unknown;
  /** Checks the answer. Leave out for calls that answer nothing (204). */
  schema?: S;
  /**
   * Answer the JSON exactly as the API sent it, after the schema has checked it, instead of the schema's
   * copy (which may drop or reorder keys). For objects that are edited and sent back whole.
   */
  raw?: boolean;
  /** Set to false for the auth calls that must not trigger a refresh (sign-in, sign-out) */
  refreshOn401?: boolean;
  signal?: AbortSignal;
}

export function request<S extends z.ZodType>(
  path: string,
  options: RequestOptions<S> & { schema: S },
): Promise<z.output<S>>;
export function request(path: string, options?: RequestOptions): Promise<void>;
export async function request(
  path: string,
  options: RequestOptions<z.ZodType | undefined> = {},
): Promise<unknown> {
  const { method = 'GET', body, schema, raw = false, refreshOn401 = true, signal } = options;
  const init: RequestInit = { method, signal };
  if (body instanceof FormData) {
    // No content-type header: fetch writes `multipart/form-data` with its boundary. A FormData can be
    // sent twice, so the retry after a refresh works as for JSON.
    init.body = body;
  } else if (body !== undefined) {
    init.headers = { 'content-type': 'application/json' };
    init.body = JSON.stringify(body);
  }

  let response = await send(path, init);
  if (response.status === 401 && refreshOn401 && (await refreshSession())) {
    response = await send(path, init);
  }
  if (!response.ok) throw await toApiError(response);
  if (!schema || response.status === 204) return undefined;

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new ApiError('The API sent an answer that is not JSON.', {
      kind: 'shape',
      status: response.status,
    });
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    throw new ApiError('The API sent an answer this portal does not understand.', {
      kind: 'shape',
      status: response.status,
      requestId: response.headers.get('x-request-id') ?? undefined,
      details: parsed.error.issues
        .slice(0, 5)
        .map((issue) => `${issue.path.join('.') || 'answer'}: ${issue.message}`),
    });
  }
  return raw ? json : parsed.data;
}
