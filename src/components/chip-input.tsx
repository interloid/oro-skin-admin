import { XIcon } from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { cleanLabels } from '@/lib/products';

/**
 * A list of short labels (tags, badges) as chips. Enter or a comma adds what is typed, the cross on a
 * chip removes it, and Backspace in the empty field removes the last one. A repeated label is not added.
 */
export function ChipInput({
  id,
  values,
  onChange,
  maxItems,
  maxLength,
  placeholder,
  invalid = false,
  describedBy,
}: {
  id: string;
  values: string[];
  onChange: (values: string[]) => void;
  maxItems: number;
  maxLength: number;
  placeholder: string;
  invalid?: boolean;
  describedBy?: string;
}) {
  const [text, setText] = useState('');
  const full = values.length >= maxItems;

  function add(raw: string) {
    const next = cleanLabels([...values, ...raw.split(',')]).slice(0, maxItems);
    if (next.length !== values.length) onChange(next);
    setText('');
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      add(text);
    } else if (event.key === 'Backspace' && !text && values.length > 0) {
      onChange(values.slice(0, -1));
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {values.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Current entries">
          {values.map((value) => (
            <li key={value}>
              <Badge variant="secondary" className="gap-1 pr-1">
                {value}
                <button
                  type="button"
                  aria-label={`Remove ${value}`}
                  className="rounded-sm p-0.5 hover:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-ring"
                  onClick={() => onChange(values.filter((entry) => entry !== value))}
                >
                  <XIcon className="size-3" aria-hidden="true" />
                </button>
              </Badge>
            </li>
          ))}
        </ul>
      )}
      <Input
        id={id}
        value={text}
        maxLength={maxLength}
        disabled={full}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        placeholder={full ? `At most ${maxItems} entries` : placeholder}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => {
          if (text.trim()) add(text);
        }}
      />
    </div>
  );
}
