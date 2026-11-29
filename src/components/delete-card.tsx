import { CircleAlertIcon, InfoIcon, Trash2Icon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { errorMessage, isApiError } from '@/lib/http';

/**
 * The question before a delete. It stays open while the API works and when the API refuses: the API's
 * own sentence (a 409 says what still uses the thing) is shown in the dialog, with the request id.
 */
export function ConfirmDelete({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Keep it',
  pending,
  error,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  pending: boolean;
  error: unknown;
  onConfirm: () => void;
}) {
  const requestId = isApiError(error) ? error.requestId : undefined;
  return (
    <AlertDialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {Boolean(error) && (
          <Alert variant="destructive">
            <CircleAlertIcon />
            <AlertTitle>Not deleted</AlertTitle>
            <AlertDescription>
              <p>{errorMessage(error)}</p>
              {requestId && <p className="text-xs text-muted-foreground">Request id: {requestId}</p>}
            </AlertDescription>
          </Alert>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{error ? 'Close' : cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending}
            onClick={(event) => {
              // Stay open until the API has answered
              event.preventDefault();
              onConfirm();
            }}
          >
            {pending && <Spinner data-icon="inline-start" />}
            {error ? 'Try again' : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * The "Delete" block at the end of a detail screen: what a delete does, the button and its question.
 * When `blocked` says why the thing can never be deleted, the reason is shown and there is no button.
 */
export function DeleteCard({
  what,
  name,
  description,
  consequence,
  blocked,
  pending,
  error,
  onDelete,
  onReset,
}: {
  /** "page", "collection", "article", "product" */
  what: string;
  /** The title of the thing, for the question */
  name: string;
  /** Under the heading: what a delete does and what the API may refuse */
  description: ReactNode;
  /** In the question: what is lost */
  consequence: ReactNode;
  /** Why it can never be deleted, or null */
  blocked?: string | null;
  pending: boolean;
  error: unknown;
  onDelete: () => void;
  /** Forgets the last refusal when the question is closed */
  onReset: () => void;
}) {
  const [asking, setAsking] = useState(false);
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Delete this {what}</h2>
        </CardTitle>
        {!blocked && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>
        {blocked ? (
          <Alert>
            <InfoIcon />
            <AlertTitle>This {what} cannot be deleted</AlertTitle>
            <AlertDescription>{blocked}</AlertDescription>
          </Alert>
        ) : (
          <Button variant="destructive" onClick={() => setAsking(true)}>
            <Trash2Icon data-icon="inline-start" />
            Delete {what}
          </Button>
        )}
      </CardContent>
      <ConfirmDelete
        open={asking}
        onOpenChange={(open) => {
          setAsking(open);
          if (!open) onReset();
        }}
        title={`Delete the ${what} "${name}"?`}
        description={consequence}
        confirmLabel={`Delete the ${what}`}
        cancelLabel={`Keep the ${what}`}
        pending={pending}
        error={error}
        onConfirm={onDelete}
      />
    </Card>
  );
}
