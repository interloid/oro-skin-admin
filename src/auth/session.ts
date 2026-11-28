import { api } from '@/lib/api';
import { isApiError } from '@/lib/http';
import type { AuthUser } from '@/lib/schemas';

/**
 * The admin-only rule, as plain functions so it can be tested without React.
 * Only the `admin` role may use the portal: any other account is signed out again at once.
 */

export const NOT_ADMIN_MESSAGE =
  'This account is not an admin account, so it cannot use the admin portal. You have been signed out.';
export const SESSION_ENDED_MESSAGE = 'Your session has ended. Sign in again to continue.';

const ignore = () => undefined;

/** Signs in. Rejects with a message to show; a non-admin account is signed out before it rejects. */
export async function signInAsAdmin(email: string, password: string): Promise<AuthUser> {
  const user = await api.auth.signIn({ email, password });
  if (user.role !== 'admin') {
    await api.auth.signOut().catch(ignore);
    throw new Error(NOT_ADMIN_MESSAGE);
  }
  return user;
}

/**
 * Asks the API who is signed in. `user` is null when nobody is, and also when the account is not the
 * admin: that account is signed out and `notice` says why. Other failures (network, 5xx) are thrown.
 */
export async function loadAdmin(
  signal?: AbortSignal,
): Promise<{ user: AuthUser | null; notice: string | null }> {
  let user: AuthUser;
  try {
    user = await api.auth.me(signal);
  } catch (error) {
    if (isApiError(error) && error.status === 401) return { user: null, notice: null };
    throw error;
  }
  if (user.role !== 'admin') {
    await api.auth.signOut().catch(ignore);
    return { user: null, notice: NOT_ADMIN_MESSAGE };
  }
  return { user, notice: null };
}

/** What a failed data call means for the session: nothing, or the reason to end it. */
export function sessionEndReason(error: unknown): 'expired' | 'not-admin' | null {
  if (!isApiError(error)) return null;
  if (error.status === 401) return 'expired';
  if (error.status === 403) return 'not-admin';
  return null;
}
