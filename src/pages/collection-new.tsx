import { useId, useState } from 'react';
import { toast } from 'sonner';
import { CollectionFields, CollectionProducts } from '@/components/collection-fields';
import { HandleField } from '@/components/handle-field';
import { PageHeader } from '@/components/page-header';
import { SaveError } from '@/components/save-error';
import { UnsavedGuard } from '@/components/unsaved-guard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { useCollections, useCreateCollection } from '@/hooks/use-collections';
import { useLeave } from '@/hooks/use-leave';
import { useUploadsRunning } from '@/hooks/use-uploads';
import { buildNewCollection, EMPTY_COLLECTION, type CollectionForm } from '@/lib/collections';
import { checkHandle, HANDLE_MAX } from '@/lib/handles';
import { errorMessage } from '@/lib/http';

const BACK = { to: '/collections', label: 'Collections' };

export function CollectionNewPage() {
  const id = useId();
  const existing = useCollections();
  const create = useCreateCollection();
  const { leaving, leave } = useLeave();
  const { uploading, onBusyChange } = useUploadsRunning();
  const [handle, setHandle] = useState('');
  const [form, setForm] = useState<CollectionForm>(EMPTY_COLLECTION);
  const [tried, setTried] = useState(false);

  const { body, errors } = buildNewCollection(handle, form);
  const taken = existing.data?.some((collection) => collection.handle === handle) ?? false;
  const valid = !checkHandle(handle, HANDLE_MAX.collection) && !taken && Object.keys(errors).length === 0;
  const dirty = Boolean(
    handle || form.title.trim() || form.description.trim() || form.image.trim() || form.position.trim() ||
      form.productHandles.length > 0,
  );
  // "Needs a title" is not shown on a form nobody has touched yet
  const shown = tried || form.title ? errors : { ...errors, title: undefined };

  function save() {
    setTried(true);
    if (!valid || create.isPending || uploading) return;
    create.mutate(body, {
      onSuccess: (collection) => {
        toast.success(`Collection "${collection.title}" created.`);
        leave(`/collections/${encodeURIComponent(collection.handle)}`);
      },
      onError: (error) => toast.error(errorMessage(error)),
    });
  }

  return (
    <>
      <UnsavedGuard when={dirty && !leaving} />
      <PageHeader
        title="New collection"
        description="A group of products with a page of its own in the shop. It is live as soon as it is created."
        back={BACK}
      >
        <Button type="submit" form={`${id}-form`} disabled={!valid || create.isPending || uploading}>
          {create.isPending && <Spinner data-icon="inline-start" />}
          Create collection
        </Button>
      </PageHeader>
      <SaveError title="The collection was not created" error={create.error} />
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
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            <HandleField
              id={`${id}-handle`}
              value={handle}
              onChange={setHandle}
              max={HANDLE_MAX.collection}
              title={form.title}
              note={`The shop shows the collection at /collections/${handle || 'your-handle'}.`}
              extraError={taken ? 'A collection with this handle exists already.' : null}
            />
            <CollectionFields
              form={form}
              errors={shown}
              onChange={setForm}
              onUploadingChange={onBusyChange}
              positionNote="Lowest first in the shop's list. Empty = after every collection there is."
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Products</h2>
            </CardTitle>
            <CardDescription>
              The products of the collection, in the order the shop shows them. They can also be added later.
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
    </>
  );
}
