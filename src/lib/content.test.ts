import { describe, expect, it } from 'vitest';
import {
  addSection,
  formatJson,
  isProtectedPage,
  newPage,
  pageDeleteBlock,
  sectionTypes,
  uniqueSectionId,
  moveItem,
  moveSection,
  parseJsonObject,
  removeSection,
  sameJson,
  setPageTitle,
  setSectionProps,
  setSeoField,
  type PageJson,
} from './content';

/**
 * A page as the storefront may store it: keys this portal has never heard of at every level, in an
 * order no schema would pick.
 */
const TEXT = JSON.stringify({
  theme: { tone: 'warm', nested: { deep: [1, 2, { three: 3 }] } },
  slug: 'home',
  sections: [
    { settings: { padding: 'lg' }, type: 'hero', props: { heading: 'Glow', cta: { label: 'Shop', href: '/c' } }, id: 'hero-1' },
    { id: 'grid-1', type: 'product-grid', props: {}, experiment: null },
    { id: 'faq-1', hidden: true, type: 'faq', props: { items: [{ q: 'A?', a: 'B.' }] }, zzz: 0 },
  ],
  seo: { robots: 'index', description: 'Luxury skincare', title: 'Home', og: { image: '/a.jpg' } },
  title: 'Home',
  publishedAt: '2026-01-01',
});
const read = () => JSON.parse(TEXT) as PageJson;
const text = (value: unknown) => JSON.stringify(value);

describe('editing a page keeps what the portal does not know', () => {
  it('changes only the title', () => {
    const edited = setPageTitle(read(), 'Welcome');
    expect(text(edited)).toBe(TEXT.replace('"title":"Home","publishedAt"', '"title":"Welcome","publishedAt"'));
    expect(Object.keys(edited)).toEqual(['theme', 'slug', 'sections', 'seo', 'title', 'publishedAt']);
  });

  it('changes only one SEO field', () => {
    const edited = setSeoField(read(), 'description', 'New words');
    expect(text(edited)).toBe(TEXT.replace('Luxury skincare', 'New words'));
    expect(Object.keys(edited.seo ?? {})).toEqual(['robots', 'description', 'title', 'og']);
  });

  it('does not invent a seo object', () => {
    const page = read();
    delete page.seo;
    const edited = setSeoField(page, 'title', 'x');
    expect('seo' in edited).toBe(false);
    expect(text(edited)).toBe(text(page));
  });

  it('changes only the props of one section', () => {
    const edited = setSectionProps(read(), 0, { heading: 'Radiance', extra: [1] });
    expect(text(edited)).toBe(
      TEXT.replace(
        '"props":{"heading":"Glow","cta":{"label":"Shop","href":"/c"}}',
        '"props":{"heading":"Radiance","extra":[1]}',
      ),
    );
    expect(Object.keys(edited.sections[0] ?? {})).toEqual(['settings', 'type', 'props', 'id']);
    // The other sections are the very same objects
    const page = read();
    const again = setSectionProps(page, 0, {});
    expect(again.sections[1]).toBe(page.sections[1]);
    expect(again.sections[2]).toBe(page.sections[2]);
  });

  it('moves a section and keeps each one whole', () => {
    const page = read();
    const down = moveSection(page, 0, 1);
    expect(down.sections.map((section) => section.id)).toEqual(['grid-1', 'hero-1', 'faq-1']);
    expect(down.sections[1]).toBe(page.sections[0]);
    const up = moveSection(page, 2, -1);
    expect(up.sections.map((section) => section.id)).toEqual(['hero-1', 'faq-1', 'grid-1']);
    expect(text(up.sections[1])).toBe(text(page.sections[2]));
    // Everything outside `sections` is as it was
    expect(text({ ...down, sections: page.sections })).toBe(TEXT);
  });

  it('leaves the page alone when a move would leave the list', () => {
    expect(text(moveSection(read(), 0, -1))).toBe(TEXT);
    expect(text(moveSection(read(), 2, 1))).toBe(TEXT);
    expect(text(moveSection(read(), 9, -1))).toBe(TEXT);
  });

  it('removes one section', () => {
    const edited = removeSection(read(), 1);
    expect(edited.sections.map((section) => section.id)).toEqual(['hero-1', 'faq-1']);
    expect(text({ ...edited, sections: read().sections })).toBe(TEXT);
  });

  it('never changes the object it was given', () => {
    const page = read();
    setPageTitle(page, 'x');
    setSeoField(page, 'title', 'x');
    setSectionProps(page, 1, { a: 1 });
    moveSection(page, 0, 2);
    removeSection(page, 0);
    expect(text(page)).toBe(TEXT);
  });

  it('gives back the same JSON after several edits are undone by hand', () => {
    let page = read();
    page = moveSection(page, 0, 2);
    page = moveSection(page, 2, -2);
    page = setPageTitle(page, 'Other');
    page = setPageTitle(page, 'Home');
    expect(text(page)).toBe(TEXT);
    expect(sameJson(page, read())).toBe(true);
  });
});

describe('moveItem', () => {
  it('moves within the list only', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
    expect(moveItem(['a', 'b', 'c'], 2, -2)).toEqual(['c', 'a', 'b']);
    expect(moveItem(['a', 'b', 'c'], 0, -1)).toEqual(['a', 'b', 'c']);
    expect(moveItem(['a'], 0, 1)).toEqual(['a']);
    expect(moveItem([], 0, 1)).toEqual([]);
  });
});

describe('parseJsonObject', () => {
  it('reads a JSON object and keeps the order of its keys', () => {
    const parsed = parseJsonObject(' {"b": 1, "a": {"z": [1, 2], "y": null}} ');
    expect(parsed).toEqual({ ok: true, value: { b: 1, a: { z: [1, 2], y: null } } });
    expect(parsed.ok && text(parsed.value)).toBe('{"b":1,"a":{"z":[1,2],"y":null}}');
    expect(parseJsonObject('{}')).toEqual({ ok: true, value: {} });
  });

  it('says why a text is not valid JSON', () => {
    for (const bad of ['{', '{"a": 1,}', "{'a': 1}", '{a: 1}', 'hello']) {
      const parsed = parseJsonObject(bad);
      expect(parsed.ok, bad).toBe(false);
      expect(!parsed.ok && parsed.message).toMatch(/^This is not valid JSON: /);
    }
    expect(parseJsonObject('')).toEqual({ ok: false, message: 'Enter a JSON object. An empty one is {}.' });
  });

  it('refuses JSON that is not an object', () => {
    for (const other of ['[]', '[{"a":1}]', '"text"', '12', 'null', 'true']) {
      const parsed = parseJsonObject(other);
      expect(parsed.ok, other).toBe(false);
      expect(!parsed.ok && parsed.message).toMatch(/must be a JSON object/);
    }
  });

  it('round-trips through the editor text', () => {
    const page = read();
    const parsed = parseJsonObject(formatJson(page));
    expect(parsed.ok && text(parsed.value)).toBe(TEXT);
  });
});

describe('sameJson', () => {
  it('compares values and key order', () => {
    expect(sameJson({ a: 1, b: [1, { c: 2 }] }, { a: 1, b: [1, { c: 2 }] })).toBe(true);
    expect(sameJson({ a: 1 }, { a: 2 })).toBe(false);
    expect(sameJson({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(false);
  });
});

describe('adding a section', () => {
  it('puts an empty section at the end and keeps everything else as it was', () => {
    const page = read();
    const edited = addSection(page, ' rich-text ');
    expect(edited.sections).toHaveLength(4);
    expect(edited.sections[3]).toEqual({ id: 'rich-text-1', type: 'rich-text', props: {} });
    expect(edited.sections.slice(0, 3)).toEqual(page.sections);
    expect(edited.sections[0]).toBe(page.sections[0]);
    expect(text({ ...edited, sections: page.sections })).toBe(TEXT);
  });

  it('gives the new section an id no section of the page has', () => {
    const page = read();
    expect(uniqueSectionId(page, 'hero')).toBe('hero-2');
    expect(uniqueSectionId(page, 'faq')).toBe('faq-2');
    expect(uniqueSectionId(page, 'Product Grid')).toBe('product-grid-1');
    const twice = addSection(addSection(page, 'banner'), 'banner');
    expect(twice.sections.map((section) => section.id).slice(3)).toEqual(['banner-1', 'banner-2']);
    expect(new Set(twice.sections.map((section) => section.id)).size).toBe(5);
  });

  it('still makes an id for a type without a letter or a digit', () => {
    expect(uniqueSectionId(read(), '***')).toBe('section-1');
  });
});

describe('sectionTypes', () => {
  it('lists every type the pages use, once, in alphabetical order', () => {
    const other = { slug: 'about', title: 'About', sections: [{ id: 'a', type: 'hero', props: {} }, { id: 'b', type: 'banner', props: {} }] };
    expect(sectionTypes([read(), other])).toEqual(['banner', 'faq', 'hero', 'product-grid']);
    expect(sectionTypes([])).toEqual([]);
  });
});

describe('a new page', () => {
  it('starts without sections', () => {
    expect(newPage('zz-test', ' Test ')).toEqual({ slug: 'zz-test', title: 'Test', sections: [] });
  });

  it('as a copy is the source with only the slug and the title replaced, every key in its place', () => {
    const copy = newPage('zz-test', 'Copy', read());
    expect(text(copy)).toBe(
      TEXT.replace('"slug":"home"', '"slug":"zz-test"').replace('"title":"Home","publishedAt"', '"title":"Copy","publishedAt"'),
    );
    expect(Object.keys(copy)).toEqual(['theme', 'slug', 'sections', 'seo', 'title', 'publishedAt']);
  });
});

describe('pages that cannot be deleted', () => {
  it.each(['home', 'product', 'collection', 'collections', 'cart', 'search', 'blog', 'article', 'checkout', 'account-orders', 'account-'])(
    'protects %s',
    (slug) => {
      expect(isProtectedPage(slug)).toBe(true);
      expect(pageDeleteBlock(slug)).toEqual(expect.any(String));
    },
  );

  it.each(['about', 'homepage', 'my-account', 'accounts', 'zz-portal-test-page'])('lets %s be deleted', (slug) => {
    expect(isProtectedPage(slug)).toBe(false);
    expect(pageDeleteBlock(slug)).toBeNull();
  });
});
