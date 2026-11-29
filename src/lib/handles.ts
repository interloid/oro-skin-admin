/**
 * New handles and slugs. The API takes lowercase letters, digits and dashes, starting with a letter or a
 * digit (`^[a-z0-9][a-z0-9-]*$`), and a handle cannot be changed after it is made. The check here is a
 * copy of that rule, to say what is wrong while the admin types; the API's answer is what counts.
 */

/** The longest handle the API stores, per kind */
export const HANDLE_MAX = { page: 100, product: 150, collection: 150, article: 200 } as const;

const HANDLE = /^[a-z0-9][a-z0-9-]*$/;

/** What is wrong with a new handle, as a sentence to show, or null when it is fine. */
export function checkHandle(value: string, max: number): string | null {
  if (!value) return 'Enter a handle.';
  if (value !== value.trim() || /\s/.test(value)) return 'A handle has no spaces. Use dashes between words.';
  if (/[A-Z]/.test(value)) return 'Use lowercase letters only.';
  if (/^-/.test(value)) return 'Start with a letter or a digit, not a dash.';
  if (!HANDLE.test(value)) return 'Use only lowercase letters (a to z), digits and dashes.';
  if (value.length > max) return `Use at most ${max} characters.`;
  return null;
}

/**
 * A handle made from a title, as a suggestion: "Rose & Oud  Mist" becomes "rose-oud-mist". Letters with
 * accents lose them; anything else that is not a letter or a digit becomes a dash.
 */
export function suggestHandle(title: string, max: number): string {
  return title
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, max)
    .replace(/-+$/, '');
}
