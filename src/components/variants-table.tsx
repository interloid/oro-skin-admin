import { useCallback, useEffect, useId, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useUpdateVariant } from '@/hooks/use-products';
import type { VariantChanges } from '@/lib/api';
import { errorMessage, isApiError } from '@/lib/http';
import { currencyFractionDigits, minorUnitsToInput, parseMoney, parseStock } from '@/lib/money';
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
  const anyDirty = dirtyRows.size > 0;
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
                  <span className="sr-only">Save</span>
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
                />
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

type RowProps = {
  handle: string;
  variant: Variant;
  digits: number;
  onDirtyChange: (variantId: number, dirty: boolean) => void;
};

/** Remounts the row after a save, so its fields start again from the answer. */
function VariantRowSlot(props: RowProps) {
  const [version, setVersion] = useState(0);
  return <VariantRow key={version} {...props} onSaved={() => setVersion((current) => current + 1)} />;
}

function VariantRow({ handle, variant, digits, onDirtyChange, onSaved }: RowProps & { onSaved: () => void }) {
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
