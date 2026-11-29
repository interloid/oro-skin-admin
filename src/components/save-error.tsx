import { CircleAlertIcon } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { errorMessage, isApiError } from '@/lib/http';

/**
 * Why a save was refused, next to the form: the API's own message (a 400 names the field, a 409 the
 * status move that is not allowed, a 429 the wait), every validation message when there are several,
 * and the request id to quote.
 */
export function SaveError({ title, error }: { title: string; error: unknown }) {
  if (!error) return null;
  const details = isApiError(error) ? error.details : [];
  const requestId = isApiError(error) ? error.requestId : undefined;
  return (
    <Alert variant="destructive">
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
      </AlertDescription>
    </Alert>
  );
}
