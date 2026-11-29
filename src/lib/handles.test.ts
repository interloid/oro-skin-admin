import { describe, expect, it } from 'vitest';
import { checkHandle, HANDLE_MAX, suggestHandle } from './handles';

describe('checkHandle', () => {
  it.each(['a', '7', 'skin-tint', 'zz-portal-test-1', 'a--b', 'new', '2026-gift-sets', 'a-'])('accepts %s', (value) => {
    expect(checkHandle(value, 150)).toBeNull();
  });

  it('asks for a handle when the field is empty', () => {
    expect(checkHandle('', 150)).toBe('Enter a handle.');
  });

  it.each([
    ['Skin-Tint', 'lowercase'],
    ['skin tint', 'no spaces'],
    [' skin', 'no spaces'],
    ['skin ', 'no spaces'],
    ['-skin', 'Start with a letter or a digit'],
    ['skin_tint', 'only lowercase letters'],
    ['crème', 'only lowercase letters'],
    ['a/b', 'only lowercase letters'],
    ['a.b', 'only lowercase letters'],
  ])('refuses %j', (value, reason) => {
    expect(checkHandle(value, 150)).toContain(reason);
  });

  it('agrees with the pattern of the API on every refusal and every pass', () => {
    const api = /^[a-z0-9][a-z0-9-]*$/;
    for (const value of ['a', '-', '--', 'a-b', 'A', 'a b', 'ä', '0', '0-', '_', 'a\n', 'new', 'a\tb']) {
      expect(checkHandle(value, 150) === null, value).toBe(api.test(value) && !/\s/.test(value));
    }
  });

  it('counts the length against the limit of the kind', () => {
    expect(checkHandle('a'.repeat(100), HANDLE_MAX.page)).toBeNull();
    expect(checkHandle('a'.repeat(101), HANDLE_MAX.page)).toBe('Use at most 100 characters.');
    expect(checkHandle('a'.repeat(150), HANDLE_MAX.product)).toBeNull();
    expect(checkHandle('a'.repeat(151), HANDLE_MAX.collection)).toBe('Use at most 150 characters.');
    expect(checkHandle('a'.repeat(200), HANDLE_MAX.article)).toBeNull();
    expect(checkHandle('a'.repeat(201), HANDLE_MAX.article)).toBe('Use at most 200 characters.');
  });
});

describe('suggestHandle', () => {
  it('makes a handle the check accepts', () => {
    for (const title of ['Rose & Oud  Mist', '  Crème de la Nuit!  ', 'SPF 50+', '--Dash first', 'Ünïcödé Ñame']) {
      const handle = suggestHandle(title, 150);
      expect(checkHandle(handle, 150), `${title} -> ${handle}`).toBeNull();
    }
    expect(suggestHandle('Rose & Oud  Mist', 150)).toBe('rose-oud-mist');
    expect(suggestHandle('  Crème de la Nuit!  ', 150)).toBe('creme-de-la-nuit');
  });

  it('is empty when the title has no letter or digit, and never longer than the limit', () => {
    expect(suggestHandle('', 150)).toBe('');
    expect(suggestHandle('!!! ???', 150)).toBe('');
    expect(suggestHandle('abc def ghi', 7)).toBe('abc-def');
    expect(suggestHandle('abc def ghi', 8)).toBe('abc-def');
  });
});
