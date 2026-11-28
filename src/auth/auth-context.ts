import { createContext, useContext } from 'react';
import type { AuthUser } from '@/lib/schemas';

export interface AuthState {
  /** The signed-in admin, or null when nobody is signed in */
  user: AuthUser | null;
  /** `loading` while the first "who am I" call runs; `error` when it could not be answered */
  status: 'loading' | 'ready' | 'error';
  error: unknown;
  /** Asks the API again who is signed in */
  retry: () => void;
  /** Why the last session ended, for the sign-in page */
  notice: string | null;
  /** Rejects with an error whose message can be shown. A non-admin account is signed out again. */
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
