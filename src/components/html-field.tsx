import { useMemo } from 'react';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { formatNumber } from '@/lib/format';
import { htmlToPlainText } from '@/lib/products';

/**
 * A textarea for HTML the shop shows as it is written, with a text preview under it. The preview is
 * only the words: the HTML is parsed in a separate, inert document (`htmlToPlainText`) and never put
 * into the page.
 */
export function HtmlField({
  id,
  label,
  value,
  onChange,
  maxLength,
  rows = 10,
  error,
  emptyPreview,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
  rows?: number;
  error?: string;
  /** What the preview says when there are no words */
  emptyPreview: string;
}) {
  const preview = useMemo(() => htmlToPlainText(value), [value]);
  const near = value.length >= maxLength * 0.9;
  return (
    <>
      <Field data-invalid={error ? true : undefined}>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <Textarea
          id={id}
          value={value}
          rows={rows}
          spellCheck={false}
          className="max-h-[32rem] font-mono text-xs leading-relaxed md:text-xs"
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-note`}
          onChange={(event) => onChange(event.target.value)}
        />
        {error && <FieldError>{error}</FieldError>}
        <FieldDescription id={`${id}-note`}>
          This is HTML, and the shop shows it exactly as it is written here: it is not cleaned. Use
          simple tags such as &lt;p&gt;, &lt;h2&gt;, &lt;strong&gt; and &lt;ul&gt;, and never paste code you
          do not trust.
          {near && ` ${formatNumber(value.length)} of ${formatNumber(maxLength)} characters.`}
        </FieldDescription>
      </Field>
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-medium">Text preview</h3>
        <div className="max-h-64 overflow-auto rounded-lg border bg-muted/40 p-3 text-sm whitespace-pre-wrap">
          {preview || <span className="text-muted-foreground">{emptyPreview}</span>}
        </div>
        <p className="text-xs text-muted-foreground">
          Only the words, without the formatting: the portal does not run HTML that is typed here.
        </p>
      </div>
    </>
  );
}
