import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { checkHandle, suggestHandle } from '@/lib/handles';

/**
 * The handle (or slug) of something new, checked while it is typed: lowercase letters, digits and
 * dashes, starting with a letter or a digit. It cannot be changed later, and the field says so.
 * "Use the title" fills it from the title when there is one.
 */
export function HandleField({
  id,
  label = 'Handle',
  value,
  onChange,
  max,
  title,
  note,
  extraError,
}: {
  id: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  /** The longest handle the API stores for this kind */
  max: number;
  /** The title typed so far, for the suggestion */
  title: string;
  /** Where the handle shows, such as the address of the page in the shop */
  note: string;
  /** A second rule of the screen, shown when the handle itself is fine */
  extraError?: string | null;
}) {
  // An empty field is not shouted at before anything is typed: the save button is off and says why
  const error = value ? (checkHandle(value, max) ?? extraError ?? null) : null;
  const suggestion = suggestHandle(title, max);
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="flex flex-wrap gap-2">
        <Input
          id={id}
          value={value}
          maxLength={max + 20}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          className="min-w-48 flex-1 font-mono"
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-note`}
          onChange={(event) => onChange(event.target.value)}
        />
        <Button
          type="button"
          variant="outline"
          disabled={!suggestion || suggestion === value}
          onClick={() => onChange(suggestion)}
        >
          Use the title
        </Button>
      </div>
      <div id={`${id}-note`} aria-live="polite">
        {error ? (
          <FieldError>{error}</FieldError>
        ) : (
          <FieldDescription>
            {note} Lowercase letters, digits and dashes. It cannot be changed later.
          </FieldDescription>
        )}
      </div>
    </Field>
  );
}
