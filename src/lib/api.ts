import { z } from 'zod';
import { request } from './http';
import {
  adminSummarySchema,
  adminUserSchema,
  authSessionSchema,
  authUserSchema,
  customerSchema,
  orderSchema,
  type AdminSummary,
  type AdminUser,
  type AuthUser,
  type Customer,
  type Order,
} from './schemas';

/**
 * Every call the portal makes, one typed function each. The portal may call only `/auth/*` and
 * `/admin/*`: every other route of the API needs a service key that must never be in a browser.
 *
 * To add a write later: add a function here (`request(path, { method: 'PATCH', body, schema })`) and a
 * mutation next to the resource's query hook in `src/hooks`.
 */
export const api = {
  auth: {
    /** Signs in and answers the account. The tokens of the answer are dropped: the cookies are the session. */
    async signIn(credentials: { email: string; password: string }): Promise<AuthUser> {
      const session = await request('/auth/sign-in', {
        method: 'POST',
        body: credentials,
        schema: authSessionSchema,
        refreshOn401: false,
      });
      return session.user;
    },
    /** Ends the session and clears the cookies. The API always answers 204. */
    signOut(): Promise<void> {
      return request('/auth/sign-out', { method: 'POST', body: {}, refreshOn401: false });
    },
    /** The signed-in account. Fails with a 401 `ApiError` when nobody is signed in. */
    me(signal?: AbortSignal): Promise<AuthUser> {
      return request('/auth/me', { schema: authUserSchema, signal });
    },
  },
  admin: {
    summary(signal?: AbortSignal): Promise<AdminSummary> {
      return request('/admin/summary', { schema: adminSummarySchema, signal });
    },
    /** Every account, newest first */
    users(signal?: AbortSignal): Promise<AdminUser[]> {
      return request('/admin/users', { schema: z.array(adminUserSchema), signal });
    },
    /** Every customer, newest first */
    customers(signal?: AbortSignal): Promise<Customer[]> {
      return request('/admin/customers', { schema: z.array(customerSchema), signal });
    },
    /** The latest orders, newest first, at most 200 */
    orders(signal?: AbortSignal): Promise<Order[]> {
      return request('/admin/orders', { schema: z.array(orderSchema), signal });
    },
  },
};
