import * as Sentry from '@sentry/react';
import { CircleAlertIcon, RotateCwIcon, type LucideIcon } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { useRouteError } from 'react-router';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { errorMessage, isApiError } from '@/lib/http';
import { cn } from '@/lib/utils';

/** An error with the API's message, the request id to quote, and a way to try again. */
export function ErrorState({
  title,
  error,
  onRetry,
}: {
  title: string;
  error: unknown;
  onRetry?: () => void;
}) {
  const requestId = isApiError(error) ? error.requestId : undefined;
  const details = isApiError(error) ? error.details : [];
  return (
    <Alert variant="destructive" className="w-full">
      <CircleAlertIcon />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        {/* With several validation messages the API's `message` is the first of them: show the list once */}
        {details.length > 1 ? (
          <ul className="list-disc pl-4">
            {details.map((detail) => (
              <li key={detail}>{detail}</li>
            ))}
          </ul>
        ) : (
          <p>{errorMessage(error)}</p>
        )}
        {requestId && <p className="text-xs text-muted-foreground">Request id: {requestId}</p>}
        {onRetry && (
          <Button variant="outline" size="sm" onClick={onRetry} className="mt-2">
            <RotateCwIcon data-icon="inline-start" />
            Try again
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <Empty className="border border-dashed">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      {children && <EmptyContent>{children}</EmptyContent>}
    </Empty>
  );
}

/** A table-shaped placeholder while a list loads. */
export function TableSkeleton({ columns, rows = 8 }: { columns: string[]; rows?: number }) {
  return (
    <div className="rounded-lg border bg-card" role="status" aria-label="Loading">
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((column) => (
              <TableHead key={column}>{column}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: rows }, (_, row) => (
            <TableRow key={row}>
              {columns.map((column) => (
                <TableCell key={column}>
                  <Skeleton className="h-4 w-full max-w-32" />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** Shown while the code of a screen is being fetched (each screen is its own chunk). */
export function ScreenLoading({ full = false }: { full?: boolean }) {
  return (
    <div
      role="status"
      className={cn(
        'flex items-center justify-center gap-2 text-sm text-muted-foreground',
        full ? 'min-h-svh' : 'py-24',
      )}
    >
      <Spinner />
      Loading the screen
    </div>
  );
}

/**
 * Shown by the router when a screen fails to render or its code cannot be fetched (a dropped
 * connection, or a new version of the portal that replaced the files this tab knows).
 */
export function ScreenError({ full = false }: { full?: boolean }) {
  const error = useRouteError();
  // React Router keeps these errors to itself, so report them (a no-op while Sentry is off). An error React
  // already reported through `onCaughtError` (main.tsx) is not sent twice.
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);
  return (
    <div className={cn(full && 'mx-auto flex min-h-svh max-w-md items-center p-6')}>
      <Alert variant="destructive" className="w-full">
        <CircleAlertIcon />
        <AlertTitle>This screen could not be shown</AlertTitle>
        <AlertDescription>
          <p>
            The portal could not load or draw this screen. Check your connection and reload the page:
            a new version of the portal may have been published.
          </p>
          <p className="text-xs text-muted-foreground">{errorMessage(error)}</p>
          <Button variant="outline" size="sm" onClick={() => window.location.reload()} className="mt-2">
            <RotateCwIcon data-icon="inline-start" />
            Reload the page
          </Button>
        </AlertDescription>
      </Alert>
    </div>
  );
}
