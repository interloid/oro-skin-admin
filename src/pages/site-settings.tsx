import { TriangleAlertIcon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { JsonField } from '@/components/json-field';
import { PageHeader } from '@/components/page-header';
import { SaveError } from '@/components/save-error';
import { ErrorState } from '@/components/states';
import { UnsavedGuard } from '@/components/unsaved-guard';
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
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { useReplaceSite, useSite } from '@/hooks/use-content';
import { formatJson, parseJsonObject, sameJson, type JsonObject } from '@/lib/content';
import { errorMessage } from '@/lib/http';

const TITLE = 'Site settings';

export function SiteSettingsPage() {
  const query = useSite();
  const [version, setVersion] = useState(0);

  if (query.isPending) {
    return (
      <>
        <PageHeader title={TITLE} />
        <Skeleton className="h-96" role="status" aria-label="Loading the site settings" />
      </>
    );
  }
  if (query.isError) {
    return (
      <>
        <PageHeader title={TITLE} />
        <ErrorState
          title="Could not load the site settings"
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      </>
    );
  }
  return <Editor key={version} stored={query.data} onSaved={() => setVersion((current) => current + 1)} />;
}

function Editor({ stored, onSaved }: { stored: JsonObject; onSaved: () => void }) {
  const replace = useReplaceSite();
  const [text, setText] = useState(() => formatJson(stored));
  const [confirming, setConfirming] = useState(false);

  const parsed = parseJsonObject(text);
  const error = parsed.ok ? null : parsed.message;
  const changed = parsed.ok && !sameJson(parsed.value, stored);
  const dirty = !parsed.ok || changed;

  function save() {
    if (!parsed.ok) return;
    replace.mutate(parsed.value, {
      onSuccess: () => {
        toast.success('Site settings saved. The shop uses them now.');
        onSaved();
      },
      onError: (failure) => toast.error(errorMessage(failure)),
    });
  }

  return (
    <>
      <UnsavedGuard when={dirty} />
      <PageHeader
        title={TITLE}
        description="Everything around the pages of the shop: the brand, the menus, the announcement bar, the footer and the checkout charges."
      />
      <Alert>
        <TriangleAlertIcon />
        <AlertTitle>This changes the live shop</AlertTitle>
        <AlertDescription>
          <p>
            Saving replaces the whole settings object at once, and every visitor sees the result: the
            announcement bar, the menus, the footer, the currency, and the delivery charge and tax that
            the checkout adds to new orders. There is no draft and no undo after saving.
          </p>
          <p>
            Change values and keep the keys: the storefront decides what each key means. The API refuses
            settings with a required field missing, and says which one.
          </p>
        </AlertDescription>
      </Alert>
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Settings as JSON</h2>
          </CardTitle>
          <CardDescription>
            Amounts are in minor units (1200 is 12.00). The tax is a percentage.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <JsonField
            label="Site settings"
            description={changed ? 'Valid JSON, with changes that are not saved.' : 'Valid JSON, the same as what is stored.'}
            value={text}
            error={error}
            onChange={setText}
          />
          <SaveError title="The site settings were not saved" error={replace.error} />
        </CardContent>
        <CardFooter className="gap-2">
          <Button disabled={!changed || replace.isPending} onClick={() => setConfirming(true)}>
            {replace.isPending && <Spinner data-icon="inline-start" />}
            Save site settings
          </Button>
          <Button
            variant="outline"
            disabled={!dirty || replace.isPending}
            onClick={() => {
              setText(formatJson(stored));
              replace.reset();
            }}
          >
            Undo changes
          </Button>
        </CardFooter>
      </Card>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Change the live shop?</AlertDialogTitle>
            <AlertDialogDescription>
              The settings are replaced at once for every visitor, the checkout charges included. Make
              sure the JSON is what you mean: there is no undo after saving.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Go back</AlertDialogCancel>
            <AlertDialogAction onClick={save}>Save and go live</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
