import { describe, expect, it } from 'vitest';
import { articleChanges, articleToForm, buildNewArticle, EMPTY_ARTICLE, isoToLocalInput } from './articles';
import type { OffsetAt } from './order-events';
import type { AdminArticle } from './schemas';

// Tests name the zone themselves, so they do not depend on the machine's
const UTC: OffsetAt = () => 0;
const INDIA: OffsetAt = () => 330;
const NEW_YORK_WINTER: OffsetAt = () => -300;

describe('isoToLocalInput', () => {
  it('shows a moment as the clock time of a zone', () => {
    expect(isoToLocalInput('2026-10-28T08:00:00Z', 'UTC')).toBe('2026-10-28T08:00');
    expect(isoToLocalInput('2026-10-28T08:00:00Z', 'Asia/Kolkata')).toBe('2026-10-28T13:30');
    expect(isoToLocalInput('2026-01-01T04:30:00.000Z', 'America/New_York')).toBe('2025-12-31T23:30');
    expect(isoToLocalInput('2026-03-01T00:00:00+05:30', 'UTC')).toBe('2026-02-28T18:30');
  });

  it('keeps the seconds only when there are some', () => {
    expect(isoToLocalInput('2026-10-28T08:00:07Z', 'UTC')).toBe('2026-10-28T08:00:07');
    expect(isoToLocalInput('2026-10-28T00:00:00.250Z', 'UTC')).toBe('2026-10-28T00:00');
  });

  it('is empty for a text that is no date', () => {
    expect(isoToLocalInput('soon', 'UTC')).toBe('');
    expect(isoToLocalInput('', 'UTC')).toBe('');
  });
});

describe('buildNewArticle', () => {
  it('sends the three required fields and leaves the rest to the defaults of the API', () => {
    expect(buildNewArticle('morning-ritual', { ...EMPTY_ARTICLE, title: ' Morning ritual ', author: ' Ada ' }, UTC)).toEqual({
      body: { handle: 'morning-ritual', title: 'Morning ritual', author: 'Ada' },
      errors: {},
    });
  });

  it('sends every field that is filled, the time with the offset of the zone', () => {
    const { body, errors } = buildNewArticle(
      'morning-ritual',
      {
        title: 'Morning ritual',
        author: 'Ada',
        tags: ['Science', 'Rituals'],
        publishedAt: '2026-11-29T00:05',
        image: ' /images/blog.webp ',
        imageAlt: ' A jar ',
        excerpt: ' Short. ',
        contentHtml: '<p>Light.</p>',
        readingMinutes: ' 4 ',
      },
      INDIA,
    );
    expect(errors).toEqual({});
    expect(body).toEqual({
      handle: 'morning-ritual',
      title: 'Morning ritual',
      author: 'Ada',
      tags: ['Science', 'Rituals'],
      publishedAt: '2026-11-29T00:05:00+05:30',
      image: '/images/blog.webp',
      imageAlt: 'A jar',
      excerpt: 'Short.',
      contentHtml: '<p>Light.</p>',
      readingMinutes: 4,
    });
  });

  it('sends the HTML exactly as typed, spaces and line ends included', () => {
    const html = '\n  <p>One</p>\n\n<p>Two</p>  \n';
    const { body } = buildNewArticle('a', { ...EMPTY_ARTICLE, title: 'T', author: 'A', contentHtml: html }, UTC);
    expect(body.contentHtml).toBe(html);
  });

  it('sends a time west of UTC and one in UTC', () => {
    const at = (offsetAt: OffsetAt) =>
      buildNewArticle('a', { ...EMPTY_ARTICLE, title: 'T', author: 'A', publishedAt: '2026-12-31T23:30' }, offsetAt).body.publishedAt;
    expect(at(NEW_YORK_WINTER)).toBe('2026-12-31T23:30:00-05:00');
    expect(at(UTC)).toBe('2026-12-31T23:30:00Z');
  });

  it('reports what is missing or wrong, and puts none of it in the body', () => {
    const { body, errors } = buildNewArticle(
      'a',
      { ...EMPTY_ARTICLE, publishedAt: '2026-02-30T10:00', readingMinutes: '0', contentHtml: 'x'.repeat(90_001) },
      UTC,
    );
    expect(Object.keys(errors).sort()).toEqual(['author', 'contentHtml', 'publishedAt', 'readingMinutes', 'title']);
    expect(body.publishedAt).toBeUndefined();
    expect(body.readingMinutes).toBeUndefined();
  });

  it.each(['1', '600'])('takes %s reading minutes', (text) => {
    const { body, errors } = buildNewArticle('a', { ...EMPTY_ARTICLE, title: 'T', author: 'A', readingMinutes: text }, UTC);
    expect(errors).toEqual({});
    expect(body.readingMinutes).toBe(Number(text));
  });

  it.each(['0', '601', '2.5', 'ten', '-3'])('refuses %s reading minutes', (text) => {
    const { errors } = buildNewArticle('a', { ...EMPTY_ARTICLE, title: 'T', author: 'A', readingMinutes: text }, UTC);
    expect(errors.readingMinutes).toBeDefined();
  });
});

const STORED: AdminArticle = {
  id: 1,
  handle: 'morning-ritual',
  title: 'Morning ritual',
  author: 'Ada',
  tags: ['Science'],
  publishedAt: '2026-10-28T08:00:00.123Z',
  image: '/images/blog.webp',
  imageAlt: 'A jar',
  excerpt: 'Short.',
  contentHtml: '<p>Light.</p>\n',
  readingMinutes: 3,
  updatedAt: '2026-11-28T17:56:59.061Z',
};

describe('articleChanges', () => {
  const start = articleToForm(STORED, 'UTC');

  it('sends nothing for an article that was only opened, although its stored time has milliseconds', () => {
    expect(start.publishedAt).toBe('2026-10-28T08:00');
    expect(articleChanges(STORED, start, start, UTC)).toEqual({ changes: {}, errors: {} });
  });

  it('sends only the fields that differ', () => {
    const form = { ...start, title: 'Evening ritual', tags: ['Science', 'Night'] };
    expect(articleChanges(STORED, start, form, UTC).changes).toEqual({
      title: 'Evening ritual',
      tags: ['Science', 'Night'],
    });
  });

  it('treats spaces around a plain text as no change, but not inside the HTML', () => {
    expect(articleChanges(STORED, start, { ...start, title: ' Morning ritual ', excerpt: 'Short. ' }, UTC).changes).toEqual({});
    expect(articleChanges(STORED, start, { ...start, contentHtml: '<p>Light.</p>' }, UTC).changes).toEqual({
      contentHtml: '<p>Light.</p>',
    });
    expect(articleChanges(STORED, start, { ...start, contentHtml: '' }, UTC).changes).toEqual({ contentHtml: '' });
  });

  it('sends a new published time with the offset of the zone', () => {
    const form = { ...start, publishedAt: '2026-11-01T09:15' };
    expect(articleChanges(STORED, start, form, INDIA).changes).toEqual({ publishedAt: '2026-11-01T09:15:00+05:30' });
  });

  it('needs a published time on an article that exists', () => {
    const result = articleChanges(STORED, start, { ...start, publishedAt: '' }, UTC);
    expect(result.errors.publishedAt).toBe('An article needs a published time.');
    expect(result.changes).toEqual({});
  });

  it('sends null for an emptied image', () => {
    expect(articleChanges(STORED, start, { ...start, image: '' }, UTC).changes).toEqual({ image: null });
  });

  it('checks the reading minutes only when they were touched', () => {
    const odd = { ...STORED, readingMinutes: 0 };
    const oddStart = articleToForm(odd, 'UTC');
    expect(articleChanges(odd, oddStart, { ...oddStart, title: 'New' }, UTC)).toEqual({ changes: { title: 'New' }, errors: {} });
    expect(articleChanges(STORED, start, { ...start, readingMinutes: '' }, UTC).errors.readingMinutes).toBeDefined();
    expect(articleChanges(STORED, start, { ...start, readingMinutes: '5' }, UTC).changes).toEqual({ readingMinutes: 5 });
  });
});
