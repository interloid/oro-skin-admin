import { SearchXIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { Link, useParams } from 'react-router';
import { toast } from 'sonner';
import { CollectionFields, CollectionProducts } from '@/components/collection-fields';
import { DeleteCard } from '@/components/delete-card';
import { PageHeader } from '@/components/page-header';
import { SaveError } from '@/components/save-error';
import { EmptyState, ErrorState } from '@/components/states';
import { UnsavedGuard } from '@/components/unsaved-guard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { useCollection, useDeleteCollection, useUpdateCollection } from '@/hooks/use-collections';
import { useLeave } from '@/hooks/use-leave';
import { useUploadsRunning } from '@/hooks/use-uploads';
import { collectionChanges, collectionToForm, type CollectionForm } from '@/lib/collections';
import { formatDateTime } from '@/lib/format';
import { errorMessage, isApiError } from '@/lib/http';
import type { AdminCollection } from '@/lib/schemas';

const BACK = { to: '/collections', label: 'Collections' };

export function CollectionDetailPage() {
  const { handle = '' } = useParams();
  const query = useCollection(handle);
  const [version, setVersion] = useState(0);

  if (query.isPending) {
    return (
      <>
        <PageHeader title="Collection" back={BACK} />
        <div className="flex flex-col gap-4" role="status" aria-label="Loading the collection">
          <Skeleton className="h-72" />
          <Skeleton className="h-96" />
        </div>
      </>
    );
  }
  if (query.isError && isApiError(query.error) && query.error.status === 404) {
    return (
      <>
        <PageHeader title="Collection not found" back={BACK} />
        <EmptyState
          icon={SearchXIcon}
          title={`No collection "${handle}"`}
          description="There is no collection with this handle."
        >
          <Button asChild variant="outline" size="sm">
            <Link to="/collections">Back to collections</Link>
          </Button>
        </EmptyState>
      </>
    );
  }
  if (query.isError) {
    return (
      <>
        <PageHeader title="Collection" back={BACK} />
        <ErrorState
          title="Could not load the collection"
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      </>
    );
  }
  // The editor works on a copy of what was read. After a save it starts again from the API's answer.
  return (
    <Editor
      key={`${handle}:${version}`}
      stored={query.data}
      onSaved={() => setVersion((current) => current + 1)}
    />
  );
}

function Editor({ stored, onSaved }: { stored: AdminCollection; onSaved: () => void }) {
  const id = useId();
  const update = useUpdateCollection(stored.handle);
  const remove = useDeleteCollection(stored.handle);
  const { leaving, leave } = useLeave();
  const { uploading, onBusyChange } = useUploadsRunning();
  const [form, setForm] = useState<CollectionForm>(() => collectionToForm(stored));

  const { changes, errors } = collectionChanges(stored, form);
  const start = collectionToForm(stored);
  const dirty =
    Object.keys(changes).length > 0 || form.position.trim() !== start.position || form.title !== start.title;
  const valid = Object.keys(errors).length === 0;
  const canSave = valid && Object.keys(changes).length > 0 && !update.isPending && !uploading;

  function save() {
    if (!canSave) return;
    update.mutate(changes, {
      onSuccess: (saved) => {
        toast.success(`Collection "${saved.title}" saved.`);
        onSaved();
      },
      onError: (error) => toast.error(errorMessage(error)),
    });
  }

  function removeCollection() {
    remove.mutate(undefined, {
      onSuccess: () => {
        toast.success(`Collection "${stored.title}" deleted.`);
        leave('/collections');
      },
    });
  }

  return (
    <>
      <UnsavedGuard when={dirty && !leaving} />
      <PageHeader
        title={stored.title || stored.handle}
        description={
          <>
            Collection <span className="font-mono text-xs">{stored.handle}</span>, at /collections/{stored.handle} in
            the shop. Details saved {formatDateTime(stored.updatedAt)}.
          </>
        }
        back={BACK}
      >
        <div className="flex items-center gap-2">
          {dirty && <Badge variant="outline">Not saved</Badge>}
          <Button variant="outline" disabled={!dirty || update.isPending} onClick={onSaved}>
            Undo all changes
          </Button>
          <Button type="submit" form={`${id}-form`} disabled={!canSave}>
            {update.isPending && <Spinner data-icon="inline-start" />}
            Save collection
          </Button>
        </div>
      </PageHeader>
      <SaveError title="The collection was not saved" error={update.error} />
      <form
        id={`${id}-form`}
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Collection details</h2>
            </CardTitle>
            <CardDescription>The handle cannot be changed: it is in the address of the collection.</CardDescription>
          </CardHeader>
          <CardContent>
            <CollectionFields
              form={form}
              errors={errors}
              onChange={setForm}
              onUploadingChange={onBusyChange}
              positionNote="Lowest first in the shop's list of collections."
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Products</h2>
            </CardTitle>
            <CardDescription>
              {form.productHandles.length} {form.productHandles.length === 1 ? 'product' : 'products'}, in the
              order the shop shows them. Adding, removing and moving are saved together with "Save collection":
              the whole list replaces the stored one.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CollectionProducts
              handles={form.productHandles}
              error={errors.products}
              onChange={(productHandles) => setForm((current) => ({ ...current, productHandles }))}
            />
          </CardContent>
        </Card>
      </form>
      <DeleteCard
        what="collection"
        name={stored.title || stored.handle}
        description={
          <>
            The products stay in the catalogue; only the collection and its page go. The API refuses while
            the site settings or a page still link to the collection, and names the places. The collection{' '}
            <span className="font-mono text-xs">all</span> is the main shop page and is never deleted.
          </>
        }
        consequence={`The collection "${stored.handle}" is removed from the shop at once, and its address shows "not found". Its ${stored.productHandles.length} ${stored.productHandles.length === 1 ? 'product stays' : 'products stay'} in the catalogue. This cannot be undone.`}
        pending={remove.isPending}
        error={remove.error}
        onDelete={removeCollection}
        onReset={() => remove.reset()}
      />
    </>
  );
}
