import { SearchIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';

const DELAY_MS = 300;

/**
 * A search field for a list the API searches. It answers what is typed at once and hands the text on
 * after a short pause, so there is one request per search and not one per letter.
 */
export function SearchBox({
  value,
  onSearch,
  label,
  placeholder,
}: {
  /** The search in use (from the address bar) */
  value: string;
  onSearch: (value: string) => void;
  label: string;
  placeholder: string;
}) {
  const [text, setText] = useState(value);
  // What this field last handed on: the trimmed text, which is also what comes back in `value`
  const [sent, setSent] = useState(value);
  const [seen, setSeen] = useState(value);
  // The search changed from outside (the back button, "Clear search"): show it. A change that only
  // echoes what this field sent must not overwrite the text, or a space typed between two words is lost.
  if (value !== seen) {
    setSeen(value);
    if (value !== sent) {
      setText(value);
      setSent(value);
    }
  }

  useEffect(() => {
    const wanted = text.trim();
    if (wanted === sent) return;
    const timer = setTimeout(() => {
      setSent(wanted);
      onSearch(wanted);
    }, DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, sent, onSearch]);

  return (
    <InputGroup className="w-full max-w-xs bg-card">
      <InputGroupAddon>
        <SearchIcon aria-hidden="true" />
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        aria-label={label}
        placeholder={placeholder}
        maxLength={100}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
    </InputGroup>
  );
}
