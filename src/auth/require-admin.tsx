import { Navigate, Outlet, useLocation } from 'react-router';
import { ErrorState } from '@/components/states';
import { Spinner } from '@/components/ui/spinner';
import { useAuth } from './auth-context';

/** Lets the signed-in admin through; everybody else goes to the sign-in page. */
export function RequireAdmin() {
  const { user, status, error, retry } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <div className="flex min-h-svh items-center justify-center gap-2 text-sm text-muted-foreground" role="status">
        <Spinner />
        Checking your session
      </div>
    );
  }
  if (status === 'error') {
    return (
      <div className="mx-auto flex min-h-svh max-w-md items-center p-6">
        <ErrorState title="Could not check your session" error={error} onRetry={retry} />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/sign-in" replace state={{ from: location.pathname + location.search }} />;
  }
  return <Outlet />;
}
