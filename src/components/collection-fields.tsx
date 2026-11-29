import { ArrowDownIcon, ArrowUpIcon, PlusIcon, XIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { Link } from 'react-router';
import { ImageInput } from '@/components/image-input';
import { SearchBox } from '@/components/search-box';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { useProducts } from '@/hooks/use-products';
import {
  addProduct,
  COLLECTION_LIMITS,
  moveProduct,
  removeProduct,
  type CollectionErrors,
  type CollectionForm,
} from '@/lib/collections';
import { errorMessage } from '@/lib/http';

/** The texts of a collection: title, description, image and position. */
export function CollectionFields({
  form,
  errors,
  onChange,
  positionNote,
  onUploadingChange,
}: {
  form: CollectionForm;
  errors: CollectionErrors;
  onChange: (form: CollectionForm) => void;
  positionNote: string;
  /** True while an image upload runs: the screen keeps its save button off until it ends */
  onUploadingChange?: (busy: boolean) => void;
}) {
  const id = useId();
  const set = (changes: Partial<CollectionForm>) => onChange({ ...form, ...changes });
  return (
    <FieldGroup>
      <Field data-invalid={errors.title ? true : undefined}>
        <FieldLabel htmlFor={`${id}-title`}>Title</FieldLabel>
        <Input
          id={`${id}-title`}
          value={form.title}
          maxLength={COLLECTION_LIMITS.title}
          aria-invalid={errors.title ? true : undefined}
          onChange={(event) => set({ title: event.target.value })}
        />
        {errors.title && <FieldError>{errors.title}</FieldError>}
      </Field>
      <Field data-invalid={errors.description ? true : undefined}>
        <FieldLabel htmlFor={`${id}-description`}>Description</FieldLabel>
        <Textarea
          id={`${id}-description`}
          value={form.description}
          rows={3}
          maxLength={COLLECTION_LIMITS.description}
          aria-invalid={errors.description ? true : undefined}
          onChange={(event) => set({ description: event.target.value })}
        />
        {errors.description ? (
          <FieldError>{errors.description}</FieldError>
        ) : (
          <FieldDescription>Plain text. May be empty.</FieldDescription>
        )}
      </Field>
      <div className="grid gap-5 md:grid-cols-3">
        <Field className="md:col-span-2" data-invalid={errors.image ? true : undefined}>
          <FieldLabel htmlFor={`${id}-image`}>Image</FieldLabel>
          <ImageInput
            id={`${id}-image`}
            value={form.image}
            onChange={(image) => set({ image })}
            folder="collections"
            label="the collection image"
            maxLength={COLLECTION_LIMITS.image}
            placeholder="/images/skincare.webp or https://..."
            invalid={Boolean(errors.image)}
            describedBy={`${id}-image-hint`}
            onBusyChange={onUploadingChange}
          />
          {errors.image ? (
            <FieldError id={`${id}-image-hint`}>{errors.image}</FieldError>
          ) : (
            <FieldDescription id={`${id}-image-hint`}>
              A path on the shop's own domain or a full URL, or upload a JPEG, PNG, WebP, AVIF or GIF file.
              Empty for no image.
            </FieldDescription>
          )}
        </Field>
        <Field data-invalid={errors.position ? true : undefined}>
          <FieldLabel htmlFor={`${id}-position`}>Position</FieldLabel>
          <Input
            id={`${id}-position`}
            value={form.position}
            inputMode="numeric"
            autoComplete="off"
            className="tabular-nums"
            aria-invalid={errors.position ? true : undefined}
            onChange={(event) => set({ position: event.target.value })}
          />
          {errors.position ? (
            <FieldError>{errors.position}</FieldError>
          ) : (
            <FieldDescription>{positionNote}</FieldDescription>
          )}
        </Field>
      </div>
    </FieldGroup>
  );
}

const RESULTS = 8;

/**
 * The products of a collection, in the collection's own order: move up or down, remove, and add by
 * searching the catalogue (the API's product search). Nothing is saved here: the whole list goes to the
 * API with the save of the screen.
 */
export function CollectionProducts({
  handles,
  onChange,
  error,
}: {
  handles: string[];
  onChange: (handles: string[]) => void;
  error?: string;
}) {
  const [q, setQ] = useState('');
  // The titles of the products that were found here, so a row that was just added shows more than a handle
  const [titles, setTitles] = useState<Record<string, string>>({});
  const search = useProducts({ page: 1, pageSize: RESULTS, q }, q !== '');
  const found = q ? (search.data?.items ?? []) : [];

  return (
    <div className="flex flex-col gap-4">
      {handles.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No products yet. The shop shows this collection empty until you add some.
        </p>
      ) : (
        <ol className="flex flex-col gap-2" aria-label="Products of the collection, in order">
          {handles.map((handle, index) => (
            <li key={handle} className="flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2">
              <span className="w-6 text-sm text-muted-foreground tabular-nums">{index + 1}</span>
              <div className="min-w-0 flex-1">
                {titles[handle] && <div className="truncate font-medium">{titles[handle]}</div>}
                <Link
                  to={`/products/${encodeURIComponent(handle)}`}
                  className="block truncate font-mono text-xs text-muted-foreground underline-offset-4 hover:underline"
                >
                  {handle}
                </Link>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label={`Move ${handle} up`}
                  disabled={index === 0}
                  onClick={() => onChange(moveProduct(handles, index, -1))}
                >
                  <ArrowUpIcon aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label={`Move ${handle} down`}
                  disabled={index === handles.length - 1}
                  onClick={() => onChange(moveProduct(handles, index, 1))}
                >
                  <ArrowDownIcon aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label={`Remove ${handle} from the collection`}
                  onClick={() => onChange(removeProduct(handles, handle))}
                >
                  <XIcon aria-hidden="true" />
                </Button>
              </div>
            </li>
          ))}
        </ol>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-3 border-t pt-4">
        <h3 className="text-sm font-medium">Add a product</h3>
        <SearchBox value={q} onSearch={setQ} label="Search products to add" placeholder="Search the catalogue" />
        <div aria-live="polite" className="flex flex-col gap-2">
          {!q ? (
            <p className="text-sm text-muted-foreground">Type part of a title or a handle to find a product.</p>
          ) : search.isPending ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
              <Spinner /> Searching
            </p>
          ) : search.isError ? (
            <p className="text-sm text-destructive" role="alert">
              The search failed: {errorMessage(search.error)}{' '}
              <Button type="button" variant="outline" size="sm" onClick={() => void search.refetch()}>
                Try again
              </Button>
            </p>
          ) : found.length === 0 ? (
            <p className="text-sm text-muted-foreground">No product matches "{q}".</p>
          ) : (
            <>
              <ul className="flex flex-col gap-2">
                {found.map((product) => {
                  const inside = handles.includes(product.handle);
                  return (
                    <li key={product.handle} className="flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2">
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{product.title}</div>
                        <div className="truncate font-mono text-xs text-muted-foreground">{product.handle}</div>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={inside}
                        aria-label={inside ? `${product.title} is in the collection` : `Add ${product.title}`}
                        onClick={() => {
                          setTitles((current) => ({ ...current, [product.handle]: product.title }));
                          onChange(addProduct(handles, product.handle));
                        }}
                      >
                        {!inside && <PlusIcon data-icon="inline-start" />}
                        {inside ? 'In the collection' : 'Add'}
                      </Button>
                    </li>
                  );
                })}
              </ul>
              {(search.data?.total ?? 0) > found.length && (
                <p className="text-xs text-muted-foreground">
                  The first {found.length} of {search.data?.total} matches. Type more to narrow the search.
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
