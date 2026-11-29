import type { OrderEvent } from './schemas';

/**
 * The order's timeline: the order the events are shown in, and the "Add a note" form
 * (`POST /admin/orders/:id/events`). The limits are a copy of the API's `addOrderEventSchema`: the API
 * is the judge, this copy only catches typing mistakes early.
 */

export const NOTE_TITLE_MAX = 200;
export const NOTE_DETAIL_MAX = 1000;
export const NOTE_LOCATION_MAX = 200;
/** The API refuses a new event on an order that already has this many. */
export const MAX_ORDER_EVENTS = 200;

/**
 * Oldest first, as the customer sees it. The API already answers in this order; sorting here keeps the
 * screen right whatever arrives. Events of the same moment keep the order they were written in (their
 * id): a status and a tracking number saved together show the status first. A time that cannot be read
 * goes last.
 */
export function sortEvents<T extends Pick<OrderEvent, 'id' | 'happenedAt'>>(events: readonly T[]): T[] {
  const time = (event: T) => {
    const ms = Date.parse(event.happenedAt);
    return Number.isNaN(ms) ? Number.POSITIVE_INFINITY : ms;
  };
  return [...events].sort((a, b) => {
    const [left, right] = [time(a), time(b)];
    if (left !== right) return left < right ? -1 : 1;
    return a.id - b.id;
  });
}

/** The date and time of a `datetime-local` input, as numbers. */
export interface LocalDateTime {
  year: number;
  /** 1 to 12 */
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

/**
 * How many minutes the local clock is ahead of UTC at that local date and time: 330 for India, -300 for
 * New York in winter. Asked per date, because the offset of a day in summer is not the one of today.
 */
export type OffsetAt = (local: LocalDateTime) => number;

/** The browser's own time zone. `getTimezoneOffset` counts the other way round (UTC minus local). */
export const browserOffsetAt: OffsetAt = ({ year, month, day, hour, minute, second }) => {
  const offset = -new Date(year, month - 1, day, hour, minute, second).getTimezoneOffset();
  return offset === 0 ? 0 : offset;
};

const two = (value: number) => String(value).padStart(2, '0');

function offsetText(minutes: number): string {
  if (minutes === 0) return 'Z';
  const abs = Math.abs(minutes);
  return `${minutes < 0 ? '-' : '+'}${two(Math.floor(abs / 60))}:${two(abs % 60)}`;
}

/** Reads `YYYY-MM-DDTHH:mm` or `YYYY-MM-DDTHH:mm:ss`. Null for anything else, and for a day that does not exist. */
export function parseLocalDateTime(value: string): LocalDateTime | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/.exec(value.trim());
  if (!match) return null;
  const [year, month, day, hour, minute] = match.slice(1, 6).map(Number) as [
    number,
    number,
    number,
    number,
    number,
  ];
  const second = match[6] === undefined ? 0 : Number(match[6]);
  if (hour > 23 || minute > 59 || second > 59) return null;
  // Feb 30 would roll over to March: only a date that comes back unchanged is a real day
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    return null;
  }
  return { year, month, day, hour, minute, second };
}

/**
 * The value of a `datetime-local` input as the ISO text the API takes: the same clock time with the
 * zone's offset behind it ("2026-11-29T00:05:00+05:30"), or `Z` when the offset is zero. The time is
 * never passed through `new Date(text)`, so nothing depends on how a browser reads a text without a
 * zone. Null when the text is not a date and time.
 */
export function localInputToIso(value: string, offsetAt: OffsetAt = browserOffsetAt): string | null {
  const local = parseLocalDateTime(value);
  if (!local) return null;
  const offset = offsetAt(local);
  if (!Number.isInteger(offset) || Math.abs(offset) >= 24 * 60) return null;
  const { year, month, day, hour, minute, second } = local;
  return `${String(year).padStart(4, '0')}-${two(month)}-${two(day)}T${two(hour)}:${two(minute)}:${two(second)}${offsetText(offset)}`;
}

/** What the admin typed into the "Add a note" form. */
export interface NoteForm {
  title: string;
  detail: string;
  location: string;
  /** The value of the `datetime-local` input; empty = now, decided by the API */
  happenedAt: string;
}

export const EMPTY_NOTE: NoteForm = { title: '', detail: '', location: '', happenedAt: '' };

/** The body of `POST /admin/orders/:id/events`. Empty fields are left out. */
export interface NoteBody {
  title: string;
  detail?: string;
  location?: string;
  happenedAt?: string;
}

export type NoteErrors = Partial<Record<keyof NoteForm, string>>;

export interface NoteCheck {
  /** One sentence per field that cannot be sent */
  errors: NoteErrors;
  /** The body to send, or null while a field is wrong */
  body: NoteBody | null;
}

/** Whether anything is typed: the form then counts as unsaved. */
export function isNoteDirty(form: NoteForm): boolean {
  return (
    form.title.trim() !== '' ||
    form.detail.trim() !== '' ||
    form.location.trim() !== '' ||
    form.happenedAt !== ''
  );
}

/**
 * Checks the form the way the API will and builds the body. Texts are trimmed first, as the API does.
 * The time must not be before the order was placed and, when `now` is given, not in the future (leave
 * `now` out while rendering and pass it when the form is sent).
 */
export function checkNote(
  form: NoteForm,
  context: { placedAt: string; now?: Date; offsetAt?: OffsetAt },
): NoteCheck {
  const errors: NoteErrors = {};
  const title = form.title.trim();
  const detail = form.detail.trim();
  const location = form.location.trim();

  if (!title) errors.title = 'Write a title.';
  else if (title.length > NOTE_TITLE_MAX) errors.title = `Use at most ${NOTE_TITLE_MAX} characters.`;
  if (detail.length > NOTE_DETAIL_MAX) errors.detail = `Use at most ${NOTE_DETAIL_MAX} characters.`;
  if (location.length > NOTE_LOCATION_MAX) {
    errors.location = `Use at most ${NOTE_LOCATION_MAX} characters.`;
  }

  let happenedAt: string | undefined;
  if (form.happenedAt !== '') {
    const iso = localInputToIso(form.happenedAt, context.offsetAt);
    if (iso === null) {
      errors.happenedAt = 'Pick a date and a time, or clear the field for now.';
    } else {
      const moment = Date.parse(iso);
      const placed = Date.parse(context.placedAt);
      if (!Number.isNaN(placed) && moment < placed) {
        errors.happenedAt = 'This is before the order was placed.';
      } else if (context.now && moment > context.now.getTime()) {
        errors.happenedAt = 'This is in the future. Clear the field for now.';
      } else {
        happenedAt = iso;
      }
    }
  }

  if (Object.keys(errors).length > 0) return { errors, body: null };
  const body: NoteBody = { title };
  if (detail) body.detail = detail;
  if (location) body.location = location;
  if (happenedAt) body.happenedAt = happenedAt;
  return { errors, body };
}

/** "172 / 200" once the text is within a fifth of its limit, nothing before. */
export function limitCounter(length: number, max: number): string | null {
  return length >= max * 0.8 ? `${length} / ${max}` : null;
}
