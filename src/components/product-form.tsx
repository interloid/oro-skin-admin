import { useEffect, useId, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ChipInput } from '@/components/chip-input';
import { SaveError } from '@/components/save-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { useUpdateProduct } from '@/hooks/use-products';
import type { ProductChanges } from '@/lib/api';
import { errorMessage } from '@/lib/http';
import { htmlToPlainText } from '@/lib/products';
import type { AdminProduct } from '@/lib/schemas';

/** The API's limits (`updateProductSchema`), so most refusals are caught before the request. */
const LIMITS = { title: 255, subtitle: 500, descriptionHtml: 50_000, vendor: 100, type: 100 } as const;
const TAGS = { maxItems: 50, maxLength: 100 };
const BADGES = { maxItems: 10, maxLength: 50 };

const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((item, index) => item === b[index]);

/**
 * The texts of a product. Only the fields that differ are sent, and the form starts again from the
 * API's answer after a save.
 */
export function ProductForm({
  product,
  onDirtyChange,
}: {
  product: AdminProduct;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const [version, setVersion] = useState(0);
  return (
    <ProductFields
      key={version}
      product={product}
      onDirtyChange={onDirtyChange}
      onSaved={() => setVersion((current) => current + 1)}
    />
  );
}

function ProductFields({
  product,
  onDirtyChange,
  onSaved,
}: {
  product: AdminProduct;
  onDirtyChange: (dirty: boolean) => void;
  onSaved: () => void;
}) {
  const id = useId();
  const update = useUpdateProduct(product.handle);
  const [title, setTitle] = useState(product.title);
  const [subtitle, setSubtitle] = useState(product.subtitle);
  const [vendor, setVendor] = useState(product.vendor);
  const [type, setType] = useState(product.type);
  const [descriptionHtml, setDescriptionHtml] = useState(product.descriptionHtml);
  const [tags, setTags] = useState(product.tags);
  const [badges, setBadges] = useState(product.badges);

  // The API trims texts, so " Skin Tint " is no change
  const changes: ProductChanges = {};
  if (title.trim() !== product.title.trim()) changes.title = title.trim();
  if (subtitle.trim() !== product.subtitle.trim()) changes.subtitle = subtitle.trim();
  if (vendor.trim() !== product.vendor.trim()) changes.vendor = vendor.trim();
  if (type.trim() !== product.type.trim()) changes.type = type.trim();
  if (descriptionHtml.trim() !== product.descriptionHtml.trim()) changes.descriptionHtml = descriptionHtml.trim();
  if (!sameList(tags, product.tags)) changes.tags = tags;
  if (!sameList(badges, product.badges)) changes.badges = badges;
  const dirty = Object.keys(changes).length > 0;

  const errors = {
    title: title.trim() ? null : 'A product needs a title.',
    vendor: vendor.trim() ? null : 'A product needs a vendor.',
    type: type.trim() ? null : 'A product needs a type.',
  };
  const valid = !errors.title && !errors.vendor && !errors.type;

  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);

  const preview = useMemo(() => htmlToPlainText(descriptionHtml), [descriptionHtml]);

  function save() {
    update.mutate(changes, {
      onSuccess: (saved) => {
        toast.success(`"${saved.title}" saved.`);
        onSaved();
      },
      onError: (error) => toast.error(errorMessage(error)),
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Product details</h2>
        </CardTitle>
        <CardDescription>
          What the shop shows for this product. Prices and stock belong to the variants below.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          id={`${id}-form`}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (dirty && valid && !update.isPending) save();
          }}
        >
          <FieldGroup>
            <Field data-invalid={errors.title ? true : undefined}>
              <FieldLabel htmlFor={`${id}-title`}>Title</FieldLabel>
              <Input
                id={`${id}-title`}
                value={title}
                maxLength={LIMITS.title}
                aria-invalid={errors.title ? true : undefined}
                onChange={(event) => setTitle(event.target.value)}
              />
              {errors.title && <FieldError>{errors.title}</FieldError>}
            </Field>
            <Field>
              <FieldLabel htmlFor={`${id}-subtitle`}>Subtitle</FieldLabel>
              <Input
                id={`${id}-subtitle`}
                value={subtitle}
                maxLength={LIMITS.subtitle}
                onChange={(event) => setSubtitle(event.target.value)}
              />
              <FieldDescription>The line under the title. May be empty.</FieldDescription>
            </Field>
            <div className="grid gap-5 md:grid-cols-2">
              <Field data-invalid={errors.vendor ? true : undefined}>
                <FieldLabel htmlFor={`${id}-vendor`}>Vendor</FieldLabel>
                <Input
                  id={`${id}-vendor`}
                  value={vendor}
                  maxLength={LIMITS.vendor}
                  aria-invalid={errors.vendor ? true : undefined}
                  onChange={(event) => setVendor(event.target.value)}
                />
                {errors.vendor && <FieldError>{errors.vendor}</FieldError>}
              </Field>
              <Field data-invalid={errors.type ? true : undefined}>
                <FieldLabel htmlFor={`${id}-type`}>Type</FieldLabel>
                <Input
                  id={`${id}-type`}
                  value={type}
                  maxLength={LIMITS.type}
                  aria-invalid={errors.type ? true : undefined}
                  onChange={(event) => setType(event.target.value)}
                />
                {errors.type ? (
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
                values={tags}
                onChange={setTags}
                maxItems={TAGS.maxItems}
                maxLength={TAGS.maxLength}
                placeholder="Type a tag and press Enter"
                describedBy={`${id}-tags-note`}
              />
              <FieldDescription id={`${id}-tags-note`}>
                Enter or a comma adds a tag. At most {TAGS.maxItems}, no repeats.
              </FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor={`${id}-badges`}>Badges</FieldLabel>
              <ChipInput
                id={`${id}-badges`}
                values={badges}
                onChange={setBadges}
                maxItems={BADGES.maxItems}
                maxLength={BADGES.maxLength}
                placeholder="Type a badge and press Enter"
                describedBy={`${id}-badges-note`}
              />
              <FieldDescription id={`${id}-badges-note`}>
                Short labels on the product card, such as "New". At most {BADGES.maxItems}, no repeats.
              </FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor={`${id}-description`}>Description (HTML)</FieldLabel>
              <Textarea
                id={`${id}-description`}
                value={descriptionHtml}
                maxLength={LIMITS.descriptionHtml}
                rows={8}
                spellCheck={false}
                className="max-h-96 font-mono text-xs leading-relaxed md:text-xs"
                aria-describedby={`${id}-description-note`}
                onChange={(event) => setDescriptionHtml(event.target.value)}
              />
              <FieldDescription id={`${id}-description-note`}>
                This is HTML, and the shop shows it exactly as it is written here: it is not cleaned.
                Use simple tags such as &lt;p&gt;, &lt;strong&gt; and &lt;ul&gt;, and never paste code
                you do not trust.
              </FieldDescription>
            </Field>
            <div className="flex flex-col gap-2">
              <h3 className="text-sm font-medium">Text preview</h3>
              <div
                className="max-h-64 overflow-auto rounded-lg border bg-muted/40 p-3 text-sm whitespace-pre-wrap"
                aria-live="off"
              >
                {preview || <span className="text-muted-foreground">The description has no text.</span>}
              </div>
              <p className="text-xs text-muted-foreground">
                Only the words, without the formatting: the portal does not run HTML that is typed here.
              </p>
            </div>
            <SaveError title="The product was not saved" error={update.error} />
          </FieldGroup>
        </form>
      </CardContent>
      <CardFooter className="gap-2">
        <Button type="submit" form={`${id}-form`} disabled={!dirty || !valid || update.isPending}>
          {update.isPending && <Spinner data-icon="inline-start" />}
          Save product
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={!dirty || update.isPending}
          onClick={() => {
            setTitle(product.title);
            setSubtitle(product.subtitle);
            setVendor(product.vendor);
            setType(product.type);
            setDescriptionHtml(product.descriptionHtml);
            setTags(product.tags);
            setBadges(product.badges);
            update.reset();
          }}
        >
          Undo changes
        </Button>
      </CardFooter>
    </Card>
  );
}
