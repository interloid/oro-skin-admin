import { browserOffsetAt, localInputToIso, type OffsetAt } from './order-events';
import type { AdminArticle } from './schemas';

/**
 * Pure helpers for the article screens: the form, what a new article sends and what an edit sends.
 *
 * `contentHtml` is the one text the API does not trim: it is stored exactly as sent, so it is compared
 * and sent exactly as typed. The published time is typed in the admin's own time zone and goes through
 * `localInputToIso` (the clock time plus the zone's offset), never through `new Date(text)`.
 */

export const ARTICLE_LIMITS = {
  title: 255,
  author: 150,
  image: 2000,
  imageAlt: 500,
  excerpt: 2000,
  contentHtml: 90_000,
} as const;
export const ARTICLE_TAGS = { maxItems: 20, maxLength: 100 } as const;
export const READING_MINUTES = { min: 1, max: 600 } as const;

/** What the admin typed on an article screen */
export interface ArticleForm {
  title: string;
  author: string;
  tags: string[];
  /** The value of a `datetime-local` field, in the admin's time zone; empty on a new article = now */
  publishedAt: string;
  /** A URL or a path; empty for no image */
  image: string;
  imageAlt: string;
  excerpt: string;
  contentHtml: string;
  /** Empty on a new article = worked out by the API from the text */
  readingMinutes: string;
}

export const EMPTY_ARTICLE: ArticleForm = {
  title: '',
  author: '',
  tags: [],
  publishedAt: '',
  image: '',
  imageAlt: '',
  excerpt: '',
  contentHtml: '',
  readingMinutes: '',
};

const two = (value: string | undefined) => (value ?? '00').padStart(2, '0');

/**
 * An ISO moment as the value of a `datetime-local` field in a time zone (the browser's when none is
 * given): "2026-10-28T08:00:00Z" is "2026-10-28T13:30" in India. Seconds are shown only when the moment
 * has them, so a time saved to the minute comes back as it was typed. Empty for a text that is no date.
 */
export function isoToLocalInput(iso: string, timeZone?: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    calendar: 'gregory',
    numberingSystem: 'latn',
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date);
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value;
  const text = `${(part('year') ?? '').padStart(4, '0')}-${two(part('month'))}-${two(part('day'))}T${two(part('hour'))}:${two(part('minute'))}`;
  const seconds = two(part('second'));
  return seconds === '00' ? text : `${text}:${seconds}`;
}

export function articleToForm(article: AdminArticle, timeZone?: string): ArticleForm {
  return {
    title: article.title,
    author: article.author,
    tags: [...article.tags],
    publishedAt: isoToLocalInput(article.publishedAt, timeZone),
    image: article.image ?? '',
    imageAlt: article.imageAlt,
    excerpt: article.excerpt,
    contentHtml: article.contentHtml,
    readingMinutes: String(article.readingMinutes),
  };
}

export type ArticleErrors = Partial<
  Record<'title' | 'author' | 'publishedAt' | 'image' | 'imageAlt' | 'excerpt' | 'contentHtml' | 'readingMinutes', string>
>;

const atMost = (max: number) => `Use at most ${max.toLocaleString('en-US')} characters.`;

function checkTexts(form: ArticleForm): ArticleErrors {
  const errors: ArticleErrors = {};
  if (!form.title.trim()) errors.title = 'An article needs a title.';
  else if (form.title.trim().length > ARTICLE_LIMITS.title) errors.title = atMost(ARTICLE_LIMITS.title);
  if (!form.author.trim()) errors.author = 'An article needs an author.';
  else if (form.author.trim().length > ARTICLE_LIMITS.author) errors.author = atMost(ARTICLE_LIMITS.author);
  if (form.image.trim().length > ARTICLE_LIMITS.image) errors.image = atMost(ARTICLE_LIMITS.image);
  if (form.imageAlt.trim().length > ARTICLE_LIMITS.imageAlt) errors.imageAlt = atMost(ARTICLE_LIMITS.imageAlt);
  if (form.excerpt.trim().length > ARTICLE_LIMITS.excerpt) errors.excerpt = atMost(ARTICLE_LIMITS.excerpt);
  if (form.contentHtml.length > ARTICLE_LIMITS.contentHtml) {
    errors.contentHtml = atMost(ARTICLE_LIMITS.contentHtml);
  }
  return errors;
}

type MinutesParse = { ok: true; minutes: number } | { ok: false; message: string };

function parseMinutes(text: string): MinutesParse {
  const value = text.trim();
  const message = `Reading minutes is a whole number from ${READING_MINUTES.min} to ${READING_MINUTES.max}.`;
  if (!/^\d{1,4}$/.test(value)) return { ok: false, message };
  const minutes = Number(value);
  if (minutes < READING_MINUTES.min || minutes > READING_MINUTES.max) return { ok: false, message };
  return { ok: true, minutes };
}

const BAD_TIME = 'Enter a date and a time.';

/** `POST /admin/articles` */
export interface NewArticleBody {
  handle: string;
  title: string;
  author: string;
  tags?: string[];
  publishedAt?: string;
  image?: string;
  imageAlt?: string;
  excerpt?: string;
  contentHtml?: string;
  readingMinutes?: number;
}

/**
 * The body of a new article. Empty optional fields are left out, so the API uses its own default: an
 * empty published time is "now" and empty reading minutes are worked out from the text.
 */
export function buildNewArticle(
  handle: string,
  form: ArticleForm,
  offsetAt: OffsetAt = browserOffsetAt,
): { body: NewArticleBody; errors: ArticleErrors } {
  const errors = checkTexts(form);
  const body: NewArticleBody = { handle, title: form.title.trim(), author: form.author.trim() };
  if (form.tags.length > 0) body.tags = [...form.tags];
  if (form.publishedAt.trim()) {
    const iso = localInputToIso(form.publishedAt, offsetAt);
    if (iso) body.publishedAt = iso;
    else errors.publishedAt = BAD_TIME;
  }
  if (form.image.trim()) body.image = form.image.trim();
  if (form.imageAlt.trim()) body.imageAlt = form.imageAlt.trim();
  if (form.excerpt.trim()) body.excerpt = form.excerpt.trim();
  if (form.contentHtml) body.contentHtml = form.contentHtml;
  if (form.readingMinutes.trim()) {
    const parsed = parseMinutes(form.readingMinutes);
    if (parsed.ok) body.readingMinutes = parsed.minutes;
    else errors.readingMinutes = parsed.message;
  }
  return { body, errors };
}

/** `PATCH /admin/articles/:handle` */
export interface ArticleChanges {
  title?: string;
  author?: string;
  tags?: string[];
  publishedAt?: string;
  /** `null` = no image */
  image?: string | null;
  imageAlt?: string;
  excerpt?: string;
  contentHtml?: string;
  readingMinutes?: number;
}

const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((item, index) => item === b[index]);

/**
 * What differs between the form and the stored article: the body of the `PATCH`, with only those fields.
 * `start` is the form as it was filled from the stored article: the published time and the reading
 * minutes are sent only when their field no longer shows that text, so a stored moment with seconds or
 * milliseconds is never "changed" just by opening the screen.
 */
export function articleChanges(
  stored: AdminArticle,
  start: ArticleForm,
  form: ArticleForm,
  offsetAt: OffsetAt = browserOffsetAt,
): { changes: ArticleChanges; errors: ArticleErrors } {
  const errors = checkTexts(form);
  const changes: ArticleChanges = {};
  if (form.title.trim() !== stored.title.trim()) changes.title = form.title.trim();
  if (form.author.trim() !== stored.author.trim()) changes.author = form.author.trim();
  if (!sameList(form.tags, stored.tags)) changes.tags = [...form.tags];
  if (form.publishedAt !== start.publishedAt) {
    const iso = form.publishedAt.trim() ? localInputToIso(form.publishedAt, offsetAt) : null;
    if (!iso) errors.publishedAt = form.publishedAt.trim() ? BAD_TIME : 'An article needs a published time.';
    else if (new Date(iso).getTime() !== new Date(stored.publishedAt).getTime()) changes.publishedAt = iso;
  }
  const image = form.image.trim() || null;
  if (image !== (stored.image?.trim() || null)) changes.image = image;
  if (form.imageAlt.trim() !== stored.imageAlt.trim()) changes.imageAlt = form.imageAlt.trim();
  if (form.excerpt.trim() !== stored.excerpt.trim()) changes.excerpt = form.excerpt.trim();
  // Not trimmed: the API stores the HTML exactly as it is sent
  if (form.contentHtml !== stored.contentHtml) changes.contentHtml = form.contentHtml;
  if (form.readingMinutes.trim() !== start.readingMinutes) {
    const parsed = parseMinutes(form.readingMinutes);
    if (!parsed.ok) errors.readingMinutes = parsed.message;
    else if (parsed.minutes !== stored.readingMinutes) changes.readingMinutes = parsed.minutes;
  }
  return { changes, errors };
}
