import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-client';
import type { AuthUser } from '@/lib/schemas';
import { AuthContext, type AuthState } from './auth-context';
import {
  loadAdmin,
  NOT_ADMIN_MESSAGE,
  SESSION_ENDED_MESSAGE,
  sessionEndReason,
  signInAsAdmin,
} from './session';

const ignore = () => undefined;

/**
 * Knows who is signed in by asking `GET /auth/me`: the session is in HttpOnly cookies that this code
 * cannot read. Only the `admin` role may stay; any other account is signed out with a message.
 * The role is checked in three places: after sign-in, on the first load, and when a data call answers 403.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);

  const me = useQuery<AuthUser | null>({
    queryKey: queryKeys.me,
    queryFn: async ({ signal }) => {
      const { user, notice } = await loadAdmin(signal);
      if (notice) setNotice(notice);
      return user;
    },
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  });

  /** Forgets the account and every answer that was loaded for it. */
  const forget = useCallback(
    (message: string | null) => {
      setNotice(message);
      queryClient.setQueryData(queryKeys.me, null);
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'auth' });
    },
    [queryClient],
  );

  // A data call that still answers 401 after the refresh means the session is over; a 403 means the
  // account is not the admin (any more). Both end at the sign-in page with a reason.
  useEffect(() => {
    const onError = (error: unknown) => {
      const reason = sessionEndReason(error);
      if (reason === 'expired') forget(SESSION_ENDED_MESSAGE);
      if (reason === 'not-admin') {
        void api.auth.signOut().catch(ignore).then(() => forget(NOT_ADMIN_MESSAGE));
      }
    };
    const stopQueries = queryClient.getQueryCache().subscribe((event) => {
      if (event.type !== 'updated' || event.action.type !== 'error') return;
      if (event.query.queryKey[0] === 'auth') return;
      onError(event.action.error);
    });
    // A save can meet the same answers as a read
    const stopMutations = queryClient.getMutationCache().subscribe((event) => {
      if (event.type !== 'updated' || event.action.type !== 'error') return;
      onError(event.action.error);
    });
    return () => {
      stopQueries();
      stopMutations();
    };
  }, [queryClient, forget]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const user = await signInAsAdmin(email, password);
      setNotice(null);
      queryClient.setQueryData(queryKeys.me, user);
    },
    [queryClient],
  );

  const signOut = useCallback(async () => {
    await api.auth.signOut().catch(ignore);
    forget(null);
  }, [forget]);

  const { refetch } = me;
  const value = useMemo<AuthState>(
    () => ({
      user: me.data ?? null,
      status: me.isPending ? 'loading' : me.isError ? 'error' : 'ready',
      error: me.error,
      retry: () => void refetch(),
      notice,
      signIn,
      signOut,
    }),
    [me.data, me.isPending, me.isError, me.error, refetch, notice, signIn, signOut],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
