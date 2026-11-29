import { CircleAlertIcon, InfoIcon, PlusIcon, Trash2Icon, XIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { toast } from 'sonner';
import { ChipInput } from '@/components/chip-input';
import { HandleField } from '@/components/handle-field';
import { HtmlField } from '@/components/html-field';
import { ImageInput } from '@/components/image-input';
import { PageHeader } from '@/components/page-header';
import { SaveError } from '@/components/save-error';
import { ErrorState } from '@/components/states';
import { UnsavedGuard } from '@/components/unsaved-guard';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { useCollections } from '@/hooks/use-collections';
import { useLeave } from '@/hooks/use-leave';
import { useCreateProduct } from '@/hooks/use-products';
import { useSummary } from '@/hooks/use-summary';
import { useUploadsRunning } from '@/hooks/use-uploads';
import { HANDLE_MAX } from '@/lib/handles';
import { errorMessage } from '@/lib/http';
import { currencyFractionDigits, minorUnitsToInput } from '@/lib/money';
import {
  addOption,
  buildNewProduct,
  emptyProduct,
  emptyVariant,
  isProductFormDirty,
  MAIN_COLLECTION,
  MAX_IMAGES,
  MAX_OPTIONS,
  MAX_VARIANTS,
  PRODUCT_LIMITS,
  removeOption,
  variantProblems,
  type NewProductForm,
  type VariantForm,
} from '@/lib/product-create';

const BACK = { to: '/products', label: 'Products' };
const TAGS = { maxItems: 50, maxLength: 100 };
const BADGES = { maxItems: 10, maxLength: 50 };

export function ProductNewPage() {
  const summary = useSummary();
  // Prices are in the site's currency, which the summary names: the form waits for it
  if (summary.isError) {
    return (
      <>
        <PageHeader title="New product" back={BACK} />
        <ErrorState
          title="Could not load the shop's currency"
          error={summary.error}
          onRetry={() => void summary.refetch()}
        />
      </>
    );
  }
  if (summary.isPending) {
    return (
      <>
        <PageHeader title="New product" back={BACK} />
        <div className="flex flex-col gap-4" role="status" aria-label="Loading the form">
          <Skeleton className="h-96" />
          <Skeleton className="h-64" />
        </div>
      </>
    );
  }
  return <ProductNewForm currency={summary.data.currency} />;
}

function ProductNewForm({ currency }: { currency: string }) {
  const id = useId();
  const digits = currencyFractionDigits(currency);
  const create = useCreateProduct();
  const collections = useCollections();
  const { leaving, leave } = useLeave();
  const [form, setForm] = useState<NewProductForm>(emptyProduct);
  const [nextKey, setNextKey] = useState(1);
  // One key per image row, so a row's upload line and refusal stay with it when another row is removed
  const [imageKeys, setImageKeys] = useState<number[]>([]);
  const [tried, setTried] = useState(false);
  const { uploading, onBusyChange } = useUploadsRunning();
  const set = (changes: Partial<NewProductForm>) => setForm((current) => ({ ...current, ...changes }));

  const { body, errors } = buildNewProduct(form, digits);
  const dirty = isProductFormDirty(form);
  // A field that is still empty is not marked before the first try; one that holds a mistake is, at once
  const show = (message: string | undefined, text: string) => (message && (tried || text.trim()) ? message : undefined);

  function setVariant(index: number, changes: Partial<VariantForm>) {
    setForm((current) => ({
      ...current,
      variants: current.variants.map((variant, at) => (at === index ? { ...variant, ...changes } : variant)),
    }));
  }

  function save() {
    setTried(true);
    if (!body || create.isPending || uploading) return;
    create.mutate(body, {
      onSuccess: (product) => {
        toast.success(`Product "${product.title}" created.`);
        leave(`/products/${encodeURIComponent(product.handle)}`);
      },
      onError: (error) => toast.error(errorMessage(error)),
    });
  }

  const names = form.optionNames;
  const inMain = form.collections.includes(MAIN_COLLECTION);
  const known = collections.data ?? [];
  return (
    <>
      <UnsavedGuard when={dirty && !leaving} />
      <PageHeader
        title="New product"
        description="A product with its variants. It is in the shop as soon as it is created."
        back={BACK}
      >
        <Button type="submit" form={`${id}-form`} disabled={create.isPending || uploading}>
          {create.isPending && <Spinner data-icon="inline-start" />}
          Create product
        </Button>
      </PageHeader>

      {tried && !body && (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>The product was not sent</AlertTitle>
          <AlertDescription>Some fields need a look: each one says what is wrong.</AlertDescription>
        </Alert>
      )}
      <SaveError title="The product was not created" error={create.error} />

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
              <h2>Product details</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <Field data-invalid={show(errors.title, form.title) ? true : undefined}>
                <FieldLabel htmlFor={`${id}-title`}>Title</FieldLabel>
                <Input
                  id={`${id}-title`}
                  value={form.title}
                  maxLength={PRODUCT_LIMITS.title}
                  aria-invalid={show(errors.title, form.title) ? true : undefined}
                  onChange={(event) => set({ title: event.target.value })}
                />
                {show(errors.title, form.title) && <FieldError>{errors.title}</FieldError>}
              </Field>
              <HandleField
                id={`${id}-handle`}
                value={form.handle}
                onChange={(handle) => set({ handle })}
                max={HANDLE_MAX.product}
                title={form.title}
                note={`The shop shows the product at /products/${form.handle || 'your-handle'}.`}
              />
              {tried && !form.handle && <FieldError>Enter a handle.</FieldError>}
              <Field>
                <FieldLabel htmlFor={`${id}-subtitle`}>Subtitle</FieldLabel>
                <Input
                  id={`${id}-subtitle`}
                  value={form.subtitle}
                  maxLength={PRODUCT_LIMITS.subtitle}
                  onChange={(event) => set({ subtitle: event.target.value })}
                />
                <FieldDescription>The line under the title. May be empty.</FieldDescription>
              </Field>
              <div className="grid gap-5 md:grid-cols-2">
                <Field data-invalid={show(errors.vendor, form.vendor) ? true : undefined}>
                  <FieldLabel htmlFor={`${id}-vendor`}>Vendor</FieldLabel>
                  <Input
                    id={`${id}-vendor`}
                    value={form.vendor}
                    maxLength={PRODUCT_LIMITS.vendor}
                    aria-invalid={show(errors.vendor, form.vendor) ? true : undefined}
                    onChange={(event) => set({ vendor: event.target.value })}
                  />
                  {show(errors.vendor, form.vendor) && <FieldError>{errors.vendor}</FieldError>}
                </Field>
                <Field data-invalid={show(errors.type, form.type) ? true : undefined}>
                  <FieldLabel htmlFor={`${id}-type`}>Type</FieldLabel>
                  <Input
                    id={`${id}-type`}
                    value={form.type}
                    maxLength={PRODUCT_LIMITS.type}
                    aria-invalid={show(errors.type, form.type) ? true : undefined}
                    onChange={(event) => set({ type: event.target.value })}
                  />
                  {show(errors.type, form.type) ? (
                    <FieldError>{errors.type}</FieldError>
                  ) : (
                    <FieldDescription>Used by the collection filters and the recommendations.</FieldDescription>
                  )}
                </Field>
              </div>
              <Field>
                <FieldLabel htmlFor={`${id}-tags`}>Tags</FieldLabel>
                <ChipInput
                  id={`${id}-tags`}
                  values={form.tags}
                  onChange={(tags) => set({ tags })}
                  maxItems={TAGS.maxItems}
                  maxLength={TAGS.maxLength}
                  placeholder="Type a tag and press Enter"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor={`${id}-badges`}>Badges</FieldLabel>
                <ChipInput
                  id={`${id}-badges`}
                  values={form.badges}
                  onChange={(badges) => set({ badges })}
                  maxItems={BADGES.maxItems}
                  maxLength={BADGES.maxLength}
                  placeholder="Type a badge and press Enter"
                  describedBy={`${id}-badges-note`}
                />
                <FieldDescription id={`${id}-badges-note`}>
                  Short labels on the product card, such as "New".
                </FieldDescription>
              </Field>
              <HtmlField
                id={`${id}-description`}
                label="Description (HTML)"
                value={form.descriptionHtml}
                onChange={(descriptionHtml) => set({ descriptionHtml })}
                maxLength={PRODUCT_LIMITS.descriptionHtml}
                rows={8}
                error={errors.descriptionHtml}
                emptyPreview="The description has no text."
              />
            </FieldGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Options</h2>
            </CardTitle>
            <CardDescription>
              What a buyer chooses between, such as Size or Shade: up to {MAX_OPTIONS} names. Each variant
              below then gives one value per option, and the shop collects the values from the variants.
              A product without options has exactly one variant. The names cannot be changed later.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {names.length === 0 ? (
              <p className="text-sm text-muted-foreground">No options: the product has one variant.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {names.map((name, index) => {
                  const error = show(errors.optionNames[index], name) ?? (tried ? errors.optionNames[index] : undefined);
                  return (
                    <li key={index}>
                      <Field data-invalid={error ? true : undefined}>
                        <FieldLabel htmlFor={`${id}-option-${index}`}>Option {index + 1}</FieldLabel>
                        <div className="flex gap-2">
                          <Input
                            id={`${id}-option-${index}`}
                            value={name}
                            maxLength={PRODUCT_LIMITS.optionName}
                            placeholder={['Size', 'Shade', 'Scent'][index]}
                            className="max-w-sm"
                            aria-invalid={error ? true : undefined}
                            onChange={(event) =>
                              set({ optionNames: names.map((entry, at) => (at === index ? event.target.value : entry)) })
                            }
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label={`Remove option ${index + 1}${name.trim() ? ` (${name.trim()})` : ''}`}
                            onClick={() => setForm((current) => removeOption(current, index))}
                          >
                            <XIcon aria-hidden="true" />
                          </Button>
                        </div>
                        {error && <FieldError>{error}</FieldError>}
                      </Field>
                    </li>
                  );
                })}
              </ul>
            )}
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={names.length >= MAX_OPTIONS}
                onClick={() => setForm(addOption)}
              >
                <PlusIcon data-icon="inline-start" />
                Add an option
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Variants</h2>
            </CardTitle>
            <CardDescription>
              What is sold: each variant has its own SKU, price and stock. Prices are in {currency}: type
              an amount such as {minorUnitsToInput(1250, digits)}. A compare-at price is the price before a
              reduction; leave it empty for none.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <ol className="flex flex-col gap-3">
              {form.variants.map((variant, index) => {
                const rowErrors = errors.variants[index] ?? { values: [] };
                const visible = {
                  ...rowErrors,
                  sku: show(rowErrors.sku, variant.sku),
                  price: show(rowErrors.price, variant.price),
                  compareAt: show(rowErrors.compareAt, variant.compareAt),
                  stock: show(rowErrors.stock, variant.stock),
                  image: show(rowErrors.image, variant.image),
                  values: rowErrors.values.map((message, at) => show(message, variant.values[at] ?? '')),
                };
                const problems = variantProblems(visible, names);
                const label = `variant ${index + 1}`;
                const describedBy = problems.length > 0 ? `${id}-problems-${variant.key}` : undefined;
                return (
                  <li key={variant.key} className="flex flex-col gap-3 rounded-lg border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-medium">Variant {index + 1}</h3>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        aria-label={`Remove ${label}`}
                        disabled={form.variants.length === 1 || uploading}
                        onClick={() => set({ variants: form.variants.filter((_, at) => at !== index) })}
                      >
                        <Trash2Icon aria-hidden="true" />
                      </Button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <Field>
                        <FieldLabel htmlFor={`${id}-sku-${variant.key}`}>SKU</FieldLabel>
                        <Input
                          id={`${id}-sku-${variant.key}`}
                          value={variant.sku}
                          maxLength={PRODUCT_LIMITS.sku}
                          autoComplete="off"
                          spellCheck={false}
                          className="font-mono"
                          aria-invalid={visible.sku ? true : undefined}
                          aria-describedby={describedBy}
                          onChange={(event) => setVariant(index, { sku: event.target.value })}
                        />
                      </Field>
                      {names.map((name, at) => (
                        <Field key={at}>
                          <FieldLabel htmlFor={`${id}-value-${variant.key}-${at}`}>
                            {name.trim() || `Option ${at + 1}`}
                          </FieldLabel>
                          <Input
                            id={`${id}-value-${variant.key}-${at}`}
                            value={variant.values[at] ?? ''}
                            maxLength={PRODUCT_LIMITS.optionValue}
                            autoComplete="off"
                            aria-invalid={visible.values[at] ? true : undefined}
                            aria-describedby={describedBy}
                            onChange={(event) =>
                              setVariant(index, {
                                values: names.map((_, position) =>
                                  position === at ? event.target.value : (variant.values[position] ?? ''),
                                ),
                              })
                            }
                          />
                        </Field>
                      ))}
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <Field>
                        <FieldLabel htmlFor={`${id}-price-${variant.key}`}>Price ({currency})</FieldLabel>
                        <Input
                          id={`${id}-price-${variant.key}`}
                          value={variant.price}
                          inputMode="decimal"
                          autoComplete="off"
                          className="tabular-nums"
                          aria-invalid={visible.price ? true : undefined}
                          aria-describedby={describedBy}
                          onChange={(event) => setVariant(index, { price: event.target.value })}
                        />
                      </Field>
                      <Field>
                        <FieldLabel htmlFor={`${id}-compare-${variant.key}`}>Compare-at price</FieldLabel>
                        <Input
                          id={`${id}-compare-${variant.key}`}
                          value={variant.compareAt}
                          inputMode="decimal"
                          autoComplete="off"
                          placeholder="None"
                          className="tabular-nums"
                          aria-invalid={visible.compareAt ? true : undefined}
                          aria-describedby={describedBy}
                          onChange={(event) => setVariant(index, { compareAt: event.target.value })}
                        />
                      </Field>
                      <Field>
                        <FieldLabel htmlFor={`${id}-stock-${variant.key}`}>Stock</FieldLabel>
                        <Input
                          id={`${id}-stock-${variant.key}`}
                          value={variant.stock}
                          inputMode="numeric"
                          autoComplete="off"
                          className="tabular-nums"
                          aria-invalid={visible.stock ? true : undefined}
                          aria-describedby={describedBy}
                          onChange={(event) => setVariant(index, { stock: event.target.value })}
                        />
                      </Field>
                      <Field orientation="horizontal" className="items-center sm:pt-6">
                        <Switch
                          id={`${id}-available-${variant.key}`}
                          checked={variant.available}
                          onCheckedChange={(available) => setVariant(index, { available })}
                        />
                        <FieldLabel htmlFor={`${id}-available-${variant.key}`}>On sale</FieldLabel>
                      </Field>
                    </div>
                    <Field>
                      <FieldLabel htmlFor={`${id}-variant-image-${variant.key}`}>Image (optional)</FieldLabel>
                      <ImageInput
                        id={`${id}-variant-image-${variant.key}`}
                        value={variant.image}
                        onChange={(image) => setVariant(index, { image })}
                        folder="products"
                        label={`the image of ${label}`}
                        maxLength={PRODUCT_LIMITS.image}
                        placeholder="/images/serum-30ml.webp or https://..."
                        invalid={Boolean(visible.image)}
                        describedBy={describedBy}
                        onBusyChange={onBusyChange}
                      />
                    </Field>
                    {problems.length > 0 && (
                      <ul id={`${id}-problems-${variant.key}`} role="alert" className="flex flex-col gap-0.5 text-sm text-destructive">
                        {problems.map((problem) => (
                          <li key={problem}>{problem}</li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ol>
            {errors.variantList && (
              <p role="alert" className="text-sm text-destructive">
                {errors.variantList}
              </p>
            )}
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={form.variants.length >= MAX_VARIANTS}
                onClick={() => {
                  set({ variants: [...form.variants, emptyVariant(nextKey, names.length)] });
                  setNextKey((current) => current + 1);
                }}
              >
                <PlusIcon data-icon="inline-start" />
                Add a variant
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Images</h2>
            </CardTitle>
            <CardDescription>
              One address per image, the main image first: a path on the shop's own domain
              (/images/serum.webp) or a full URL, or upload a JPEG, PNG, WebP, AVIF or GIF file. The images
              cannot be changed after the product is made. Each image gets the product title as its description.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {form.images.length === 0 && <p className="text-sm text-muted-foreground">No images.</p>}
            {form.images.map((image, index) => (
              <Field key={imageKeys[index] ?? `row-${index}`} data-invalid={errors.images[index] ? true : undefined}>
                <FieldLabel htmlFor={`${id}-image-${index}`}>
                  Image {index + 1}
                  {index === 0 ? ' (main)' : ''}
                </FieldLabel>
                <ImageInput
                  id={`${id}-image-${index}`}
                  value={image}
                  onChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      images: current.images.map((entry, at) => (at === index ? value : entry)),
                    }))
                  }
                  folder="products"
                  label={`image ${index + 1}`}
                  maxLength={PRODUCT_LIMITS.image}
                  placeholder="/images/serum.webp or https://..."
                  invalid={Boolean(errors.images[index])}
                  describedBy={errors.images[index] ? `${id}-image-error-${index}` : undefined}
                  onBusyChange={onBusyChange}
                >
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={`Remove image ${index + 1}`}
                    // Rows are numbered by place: removing one while an upload runs would move its answer
                    disabled={uploading}
                    onClick={() => {
                      setForm((current) => ({ ...current, images: current.images.filter((_, at) => at !== index) }));
                      setImageKeys((current) => current.filter((_, at) => at !== index));
                    }}
                  >
                    <XIcon aria-hidden="true" />
                  </Button>
                </ImageInput>
                {errors.images[index] && <FieldError id={`${id}-image-error-${index}`}>{errors.images[index]}</FieldError>}
              </Field>
            ))}
            {errors.imageList && (
              <p role="alert" className="text-sm text-destructive">
                {errors.imageList}
              </p>
            )}
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={form.images.length >= MAX_IMAGES}
                onClick={() => {
                  set({ images: [...form.images, ''] });
                  setImageKeys((current) => [...current, nextKey]);
                  setNextKey((current) => current + 1);
                }}
              >
                <PlusIcon data-icon="inline-start" />
                Add an image
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Collections</h2>
            </CardTitle>
            <CardDescription>The product goes to the end of each collection that is ticked.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Alert>
              <InfoIcon />
              <AlertTitle>
                "<span className="font-mono">{MAIN_COLLECTION}</span>" is ticked for you
              </AlertTitle>
              <AlertDescription>
                The main shop page is the collection "{MAIN_COLLECTION}", and the API puts a new product into
                no collection by itself. Without it the product is only reached by its own link, the search
                and the recommendations.
                {!inMain && ' It is not ticked now: the product will not be on the main shop page.'}
              </AlertDescription>
            </Alert>
            {collections.isPending ? (
              <div className="flex flex-col gap-2" role="status" aria-label="Loading the collections">
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-5 w-40" />
              </div>
            ) : collections.isError ? (
              <ErrorState
                title="Could not load the collections"
                error={collections.error}
                onRetry={() => void collections.refetch()}
              />
            ) : known.length === 0 ? (
              <p className="text-sm text-muted-foreground">The shop has no collections.</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {known.map((collection) => {
                  const checked = form.collections.includes(collection.handle);
                  return (
                    <li key={collection.handle}>
                      <Field orientation="horizontal">
                        <Checkbox
                          id={`${id}-collection-${collection.handle}`}
                          checked={checked}
                          onCheckedChange={(next) =>
                            set({
                              collections:
                                next === true
                                  ? [...form.collections, collection.handle]
                                  : form.collections.filter((handle) => handle !== collection.handle),
                            })
                          }
                        />
                        <FieldLabel htmlFor={`${id}-collection-${collection.handle}`} className="font-normal">
                          {collection.title}{' '}
                          <span className="font-mono text-xs text-muted-foreground">{collection.handle}</span>
                        </FieldLabel>
                      </Field>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </form>
    </>
  );
}
