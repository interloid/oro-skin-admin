import { useId } from 'react';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

/** A textarea for JSON with its parse error right under it. The caller parses and passes the error. */
export function JsonField({
  label,
  description,
  value,
  onChange,
  error,
  rows = 12,
  className,
}: {
  label: string;
  description?: string;
  value: string;
  onChange: (value: string) => void;
  /** The parse error to show, or null when the text is a JSON object */
  error: string | null;
  rows?: number;
  className?: string;
}) {
  const id = useId();
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Textarea
        id={id}
        value={value}
        rows={rows}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-note`}
        className={cn('max-h-[32rem] font-mono text-xs leading-relaxed md:text-xs', className)}
        onChange={(event) => onChange(event.target.value)}
      />
      <div id={`${id}-note`} aria-live="polite">
        {error ? <FieldError>{error}</FieldError> : description && <FieldDescription>{description}</FieldDescription>}
      </div>
    </Field>
  );
}
