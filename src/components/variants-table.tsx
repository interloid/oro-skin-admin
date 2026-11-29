import { PlusIcon, Trash2Icon } from 'lucide-react';
import { useCallback, useEffect, useId, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDelete } from '@/components/delete-card';
import { ImageInput } from '@/components/image-input';
import { SaveError } from '@/components/save-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useCreateVariant, useDeleteVariant, useUpdateVariant } from '@/hooks/use-products';
import { useUploadsRunning } from '@/hooks/use-uploads';
import type { VariantChanges } from '@/lib/api';
import { errorMessage, isApiError } from '@/lib/http';
import { currencyFractionDigits, minorUnitsToInput, parseMoney, parseStock } from '@/lib/money';
import { buildVariant, emptyVariant, PRODUCT_LIMITS, type VariantForm } from '@/lib/product-create';
import type { AdminProduct, Variant } from '@/lib/schemas';

/**
 * The variants of a product, each row a small form: price, compare-at price, stock and the on-sale
 * switch. Prices are typed as an amount ("12.50") and sent in minor units (1250). A row is saved on its
 * own and then starts again from the API's answer.
 */
export function VariantsTable({
  product,
  currency,
  onDirtyChange,
}: {
  product: AdminProduct;
  /** The site's currency: every price of the API is in it */
  currency: string;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const [dirtyRows, setDirtyRows] = useState<ReadonlySet<number>>(new Set());
  const [addDirty, setAddDirty] = useState(false);
  const anyDirty = dirtyRows.size > 0 || addDirty;
  const remove = useDeleteVariant(product.handle);
  const [deleting, setDeleting] = useState<Variant | null>(null);
  const only = product.variants.length === 1;

  function removeVariant() {
    if (!deleting) return;
    remove.mutate(deleting.id, {
      onSuccess: () => {
        toast.success(`Variant "${deleting.title}" deleted.`);
        setDeleting(null);
      },
    });
  }
  useEffect(() => {
    onDirtyChange(anyDirty);
    return () => onDirtyChange(false);
  }, [anyDirty, onDirtyChange]);

  const setRowDirty = useCallback((variantId: number, dirty: boolean) => {
    setDirtyRows((current) => {
      if (current.has(variantId) === dirty) return current;
      const next = new Set(current);
      if (dirty) next.add(variantId);
      else next.delete(variantId);
      return next;
    });
  }, []);

  const digits = currencyFractionDigits(currency);
  const example = minorUnitsToInput(1250, digits);
  return (
    <>
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Variants</h2>
        </CardTitle>
        <CardDescription>
          Prices are in {currency}: type an amount such as {example}. Stock is the new number of units,
          not a difference. An order placed at the same moment may already have taken units from the old
          number. Each row is saved on its own.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {product.variants.length === 0 ? (
          <p className="text-sm text-muted-foreground">This product has no variants.</p>
        ) : (
          <Table>
            <caption className="sr-only">Variants of {product.title}</caption>
            <TableHeader>
              <TableRow>
                <TableHead>Variant</TableHead>
                <TableHead>Price ({currency})</TableHead>
                <TableHead>Compare-at price</TableHead>
                <TableHead>Stock</TableHead>
                <TableHead>On sale</TableHead>
                <TableHead>
                  <span className="sr-only">Save and delete</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {product.variants.map((variant) => (
                <VariantRowSlot
                  key={variant.id}
                  handle={product.handle}
                  variant={variant}
                  digits={digits}
                  onDirtyChange={setRowDirty}
                  onDelete={only ? undefined : setDeleting}
                />
              ))}
            </TableBody>
          </Table>
        )}
        {only && (
          <p className="pt-3 text-sm text-muted-foreground">
            This is the only variant, so it cannot be deleted: a product keeps at least one. To remove it,
            delete the product.
          </p>
        )}
      </CardContent>
      <ConfirmDelete
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleting(null);
            remove.reset();
          }
        }}
        title={`Delete the variant "${deleting?.title ?? ''}"?`}
        description={`The variant with the SKU ${deleting?.sku ?? ''} is removed from the shop at once. An option value that no other variant uses goes with it. The API refuses while the variant is in an order or in a cart. This cannot be undone.`}
        confirmLabel="Delete the variant"
        cancelLabel="Keep the variant"
        pending={remove.isPending}
        error={remove.error}
        onConfirm={removeVariant}
      />
    </Card>
    <AddVariant product={product} currency={currency} digits={digits} onDirtyChange={setAddDirty} />
    </>
  );
}

/**
 * A new variant of the product: its SKU, one value per option, the amounts and the stock. It goes to
 * the end of the list. A product without options has one variant only, and the card says so instead of
 * offering a form the API would refuse.
 */
function AddVariant({
  product,
  currency,
  digits,
  onDirtyChange,
}: {
  product: AdminProduct;
  currency: string;
  digits: number;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const id = useId();
  const create = useCreateVariant(product.handle);
  const count = product.options.length;
  const [form, setForm] = useState<VariantForm>(() => emptyVariant(0, count));
  const [tried, setTried] = useState(false);
  const { uploading, onBusyChange } = useUploadsRunning();
  // Bumped when the form starts again, so the image field drops its last upload line or refusal
  const [round, setRound] = useState(0);
  const set = (changes: Partial<VariantForm>) => setForm((current) => ({ ...current, ...changes }));

  const start = emptyVariant(0, count);
  const dirty =
    form.sku.trim() !== '' || form.price.trim() !== '' || form.compareAt.trim() !== '' ||
    form.stock.trim() !== start.stock || !form.available || form.values.some((value) => value.trim() !== '') ||
    form.image.trim() !== '';
  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);

  const { body, errors } = buildVariant(form, count, digits);
  // The same values as a variant the product already has: the API would answer 409
  const values = form.values.map((value) => value.trim());
  const twin =
    count > 0 && values.every(Boolean)
      ? product.variants.find((variant) => JSON.stringify(variant.options) === JSON.stringify(values))
      : undefined;
  const show = (message: string | undefined, text: string) => (message && (tried || text.trim()) ? message : undefined);

  function save() {
    setTried(true);
    if (!body || twin || create.isPending || uploading) return;
    create.mutate(body, {
      onSuccess: () => {
        toast.success(`Variant ${body.sku} added.`);
        setForm(emptyVariant(0, count));
        setTried(false);
        setRound((current) => current + 1);
      },
      onError: (error) => toast.error(errorMessage(error)),
    });
  }

  if (count === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Add a variant</h2>
          </CardTitle>
          <CardDescription>
            This product has no options (such as Size or Shade), so it has exactly one variant. Options
            are set when a product is created and cannot be added later: the API has no route for it.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const fields: { key: 'sku' | 'price' | 'compareAt' | 'stock'; label: string; error?: string; numeric?: boolean }[] = [
    { key: 'price', label: `Price (${currency})`, error: show(errors.price, form.price), numeric: true },
    { key: 'compareAt', label: 'Compare-at price', error: show(errors.compareAt, form.compareAt), numeric: true },
    { key: 'stock', label: 'Stock', error: show(errors.stock, form.stock), numeric: true },
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Add a variant</h2>
        </CardTitle>
        <CardDescription>
          One value for each option of the product. A value the option does not list yet is added to it,
          so the shop offers it. The SKU must be new in the whole catalogue.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          id={`${id}-form`}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <FieldGroup>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <Field data-invalid={show(errors.sku, form.sku) ? true : undefined}>
                <FieldLabel htmlFor={`${id}-sku`}>SKU</FieldLabel>
                <Input
                  id={`${id}-sku`}
                  value={form.sku}
                  maxLength={100}
                  autoComplete="off"
                  spellCheck={false}
                  className="font-mono"
                  aria-invalid={show(errors.sku, form.sku) ? true : undefined}
                  onChange={(event) => set({ sku: event.target.value })}
                />
                {show(errors.sku, form.sku) && <FieldError>{errors.sku}</FieldError>}
              </Field>
              {product.options.map((option, index) => {
                const error = show(errors.values[index], form.values[index] ?? '');
                return (
                  <Field key={option.name} data-invalid={error ? true : undefined}>
                    <FieldLabel htmlFor={`${id}-value-${index}`}>{option.name}</FieldLabel>
                    <Input
                      id={`${id}-value-${index}`}
                      value={form.values[index] ?? ''}
                      maxLength={100}
                      list={`${id}-values-${index}`}
                      autoComplete="off"
                      aria-invalid={error ? true : undefined}
                      onChange={(event) =>
                        set({ values: form.values.map((value, at) => (at === index ? event.target.value : value)) })
                      }
                    />
                    <datalist id={`${id}-values-${index}`}>
                      {option.values.map((value) => (
                        <option key={value} value={value} />
                      ))}
                    </datalist>
                    {error && <FieldError>{error}</FieldError>}
                  </Field>
                );
              })}
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {fields.map((field) => (
                <Field key={field.key} data-invalid={field.error ? true : undefined}>
                  <FieldLabel htmlFor={`${id}-${field.key}`}>{field.label}</FieldLabel>
                  <Input
                    id={`${id}-${field.key}`}
                    value={form[field.key]}
                    inputMode={field.key === 'stock' ? 'numeric' : 'decimal'}
                    autoComplete="off"
                    placeholder={field.key === 'compareAt' ? 'None' : undefined}
                    className="tabular-nums"
                    aria-invalid={field.error ? true : undefined}
                    onChange={(event) => set({ [field.key]: event.target.value })}
                  />
                  {field.error && <FieldError>{field.error}</FieldError>}
                </Field>
              ))}
              <Field orientation="horizontal" className="items-center sm:pt-6">
                <Switch id={`${id}-available`} checked={form.available} onCheckedChange={(available) => set({ available })} />
                <FieldLabel htmlFor={`${id}-available`}>On sale</FieldLabel>
              </Field>
            </div>
            <Field data-invalid={show(errors.image, form.image) ? true : undefined}>
              <FieldLabel htmlFor={`${id}-image`}>Image (optional)</FieldLabel>
              <ImageInput
                key={round}
                id={`${id}-image`}
                value={form.image}
                onChange={(image) => set({ image })}
                folder="products"
                label="the new variant"
                maxLength={PRODUCT_LIMITS.image}
                placeholder="/images/serum-30ml.webp or https://..."
                invalid={Boolean(show(errors.image, form.image))}
                describedBy={`${id}-image-hint`}
                onBusyChange={onBusyChange}
              />
              {show(errors.image, form.image) ? (
                <FieldError id={`${id}-image-hint`}>{errors.image}</FieldError>
              ) : (
                <FieldDescription id={`${id}-image-hint`}>
                  A path or a full URL, or upload a file. Set it now: a variant's image cannot be changed later.
                </FieldDescription>
              )}
            </Field>
            {twin && (
              <p role="alert" className="text-sm text-destructive">
                The variant "{twin.title}" has these values already. Change a value.
              </p>
            )}
            <SaveError title="The variant was not added" error={create.error} />
          </FieldGroup>
        </form>
      </CardContent>
      <CardFooter className="gap-2">
        <Button type="submit" form={`${id}-form`} disabled={!dirty || Boolean(twin) || create.isPending || uploading}>
          {create.isPending ? <Spinner data-icon="inline-start" /> : <PlusIcon data-icon="inline-start" />}
          Add variant
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={!dirty || create.isPending || uploading}
          onClick={() => {
            setForm(emptyVariant(0, count));
            setTried(false);
            setRound((current) => current + 1);
            create.reset();
          }}
        >
          Clear
        </Button>
      </CardFooter>
    </Card>
  );
}

type RowProps = {
  handle: string;
  variant: Variant;
  digits: number;
  onDirtyChange: (variantId: number, dirty: boolean) => void;
  /** Left out for the only variant of a product, which cannot be deleted */
  onDelete?: (variant: Variant) => void;
};

/** Remounts the row after a save, so its fields start again from the answer. */
function VariantRowSlot(props: RowProps) {
  const [version, setVersion] = useState(0);
  return <VariantRow key={version} {...props} onSaved={() => setVersion((current) => current + 1)} />;
}

function VariantRow({ handle, variant, digits, onDirtyChange, onDelete, onSaved }: RowProps & { onSaved: () => void }) {
  const id = useId();
  const update = useUpdateVariant(handle, variant.id);
  const start = {
    price: minorUnitsToInput(variant.price, digits),
    compareAt: variant.compareAtPrice === null ? '' : minorUnitsToInput(variant.compareAtPrice, digits),
    stock: String(variant.inventory),
  };
  const [price, setPrice] = useState(start.price);
  const [compareAt, setCompareAt] = useState(start.compareAt);
  const [stock, setStock] = useState(start.stock);
  const [available, setAvailable] = useState(variant.available);

  // A field that still shows what the API sent is not checked and not sent: a stock the API reports
  // as negative, for one, must not block a price change.
  const priceTouched = price.trim() !== start.price;
  const compareTouched = compareAt.trim() !== start.compareAt;
  const stockTouched = stock.trim() !== start.stock;

  const changes: VariantChanges = {};
  const errors: { price?: string; compareAt?: string; stock?: string } = {};
  if (priceTouched) {
    const parsed = parseMoney(price, digits);
    if (!parsed.ok) errors.price = parsed.message;
    else if (parsed.minorUnits !== variant.price) changes.price = parsed.minorUnits;
  }
  if (compareTouched) {
    if (!compareAt.trim()) {
      if (variant.compareAtPrice !== null) changes.compareAtPrice = null;
    } else {
      const parsed = parseMoney(compareAt, digits);
      if (!parsed.ok) errors.compareAt = parsed.message;
      else if (parsed.minorUnits !== variant.compareAtPrice) changes.compareAtPrice = parsed.minorUnits;
    }
  }
  if (stockTouched) {
    const parsed = parseStock(stock);
    if (!parsed.ok) errors.stock = parsed.message;
    else if (parsed.units !== variant.inventory) changes.inventory = parsed.units;
  }
  if (available !== variant.available) changes.available = available;

  const touched = priceTouched || compareTouched || stockTouched || available !== variant.available;
  const valid = !errors.price && !errors.compareAt && !errors.stock;
  const canSave = valid && Object.keys(changes).length > 0 && !update.isPending;

  useEffect(() => {
    onDirtyChange(variant.id, touched);
    return () => onDirtyChange(variant.id, false);
  }, [touched, variant.id, onDirtyChange]);

  function save() {
    update.mutate(changes, {
      onSuccess: () => {
        toast.success(`Variant "${variant.title}" saved.`);
        onSaved();
      },
      onError: (error) => toast.error(errorMessage(error)),
    });
  }

  function undo() {
    setPrice(start.price);
    setCompareAt(start.compareAt);
    setStock(start.stock);
    setAvailable(variant.available);
    update.reset();
  }

  const name = variant.title;
  const requestId = isApiError(update.error) ? update.error.requestId : undefined;
  const problems = [errors.price, errors.compareAt, errors.stock].filter(Boolean);
  return (
    <>
      <TableRow
        onKeyDown={(event) => {
          if (event.key === 'Enter' && event.target instanceof HTMLInputElement && canSave) save();
        }}
      >
        <TableCell>
          <div className="font-medium">{name}</div>
          <div className="font-mono text-xs text-muted-foreground">{variant.sku}</div>
        </TableCell>
        <TableCell>
          <Input
            aria-label={`Price of ${name}`}
            aria-invalid={errors.price ? true : undefined}
            aria-describedby={problems.length > 0 ? `${id}-problems` : undefined}
            inputMode="decimal"
            autoComplete="off"
            className="w-28 tabular-nums"
            value={price}
            onChange={(event) => setPrice(event.target.value)}
          />
        </TableCell>
        <TableCell>
          <Input
            aria-label={`Compare-at price of ${name}`}
            aria-invalid={errors.compareAt ? true : undefined}
            aria-describedby={problems.length > 0 ? `${id}-problems` : undefined}
            inputMode="decimal"
            autoComplete="off"
            placeholder="None"
            className="w-28 tabular-nums"
            value={compareAt}
            onChange={(event) => setCompareAt(event.target.value)}
          />
        </TableCell>
        <TableCell>
          <Input
            aria-label={`Stock of ${name}`}
            aria-invalid={errors.stock ? true : undefined}
            aria-describedby={problems.length > 0 ? `${id}-problems` : undefined}
            inputMode="numeric"
            autoComplete="off"
            className="w-24 tabular-nums"
            value={stock}
            onChange={(event) => setStock(event.target.value)}
          />
        </TableCell>
        <TableCell>
          <Switch
            aria-label={`${name} is on sale`}
            checked={available}
            onCheckedChange={setAvailable}
          />
        </TableCell>
        <TableCell>
          <div className="flex justify-end gap-2">
            <Button size="sm" disabled={!canSave} onClick={save}>
              {update.isPending && <Spinner data-icon="inline-start" />}
              Save
            </Button>
            <Button size="sm" variant="outline" disabled={!touched || update.isPending} onClick={undo}>
              Undo
            </Button>
            {onDelete && (
              <Button
                size="icon-sm"
                variant="outline"
                aria-label={`Delete the variant ${name}`}
                disabled={update.isPending}
                onClick={() => onDelete(variant)}
              >
                <Trash2Icon aria-hidden="true" />
              </Button>
            )}
          </div>
        </TableCell>
      </TableRow>
      {(problems.length > 0 || update.error) && (
        <TableRow className="hover:bg-transparent">
          <TableCell colSpan={6} className="pt-0 text-sm whitespace-normal text-destructive">
            <div id={`${id}-problems`} role="alert" className="flex flex-col gap-0.5">
              {errors.price && <p>Price: {errors.price}</p>}
              {errors.compareAt && <p>Compare-at price: {errors.compareAt}</p>}
              {errors.stock && <p>Stock: {errors.stock}</p>}
              {update.error && (
                <p>
                  Not saved: {errorMessage(update.error)}
                  {requestId && <span className="text-xs text-muted-foreground"> Request id: {requestId}</span>}
                </p>
              )}
            </div>
          </TableCell>
        </TableRow>
      )}
    </>
  );
}
