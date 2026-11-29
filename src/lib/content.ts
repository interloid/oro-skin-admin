/**
 * Editing a page or the site settings without losing anything.
 *
 * The API stores these objects exactly as they are sent, and the storefront owns their shape: a key
 * this portal has never heard of must come back untouched. So every helper here takes the object that
 * was read and returns a copy that differs only where the admin edited. Keys keep their order.
 */

export type JsonObject = Record<string, unknown>;

export interface SectionJson extends JsonObject {
  id: string;
  type: string;
  props: JsonObject;
}

export interface PageJson extends JsonObject {
  slug: string;
  title: string;
  seo?: JsonObject;
  sections: SectionJson[];
}

export function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** A copy of the list with the item at `index` moved by `delta` places. Out of range = the same list. */
export function moveItem<T>(items: readonly T[], index: number, delta: number): T[] {
  const copy = [...items];
  const target = index + delta;
  if (index < 0 || index >= copy.length || target < 0 || target >= copy.length) return copy;
  const [item] = copy.splice(index, 1);
  copy.splice(target, 0, item as T);
  return copy;
}

export function setPageTitle(page: PageJson, title: string): PageJson {
  return { ...page, title };
}

/** Sets one field of `seo`. Only for a page that has a `seo` object: the portal does not invent one. */
export function setSeoField(page: PageJson, field: string, value: string): PageJson {
  if (!isJsonObject(page.seo)) return page;
  return { ...page, seo: { ...page.seo, [field]: value } };
}

export function moveSection(page: PageJson, index: number, delta: number): PageJson {
  return { ...page, sections: moveItem(page.sections, index, delta) };
}

export function removeSection(page: PageJson, index: number): PageJson {
  return { ...page, sections: page.sections.filter((_, position) => position !== index) };
}

export function setSectionProps(page: PageJson, index: number, props: JsonObject): PageJson {
  return {
    ...page,
    sections: page.sections.map((section, position) =>
      position === index ? { ...section, props } : section,
    ),
  };
}

export type JsonParse = { ok: true; value: JsonObject } | { ok: false; message: string };

/** Reads the text of a JSON editor. It must be one JSON object: `{ ... }`. */
export function parseJsonObject(text: string): JsonParse {
  if (!text.trim()) return { ok: false, message: 'Enter a JSON object. An empty one is {}.' };
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'it could not be read';
    return { ok: false, message: `This is not valid JSON: ${reason}` };
  }
  if (!isJsonObject(value)) {
    return { ok: false, message: 'This must be a JSON object: it starts with { and ends with }.' };
  }
  return { ok: true, value };
}

export function formatJson(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

/** Whether two JSON values are the same, key order included (the API keeps the order too). */
export function sameJson(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * The pages the storefront's fixed routes read by name. The API refuses to delete them (409), and every
 * slug that starts with `account-` as well. A copy of `PROTECTED_PAGES` in the API, used only to explain
 * the refusal before it happens.
 */
export const PROTECTED_PAGES: readonly string[] = [
  'home',
  'product',
  'collection',
  'collections',
  'cart',
  'search',
  'blog',
  'article',
  'checkout',
];
export const PROTECTED_PAGE_PREFIX = 'account-';

export function isProtectedPage(slug: string): boolean {
  return PROTECTED_PAGES.includes(slug) || slug.startsWith(PROTECTED_PAGE_PREFIX);
}

/** Why a page cannot be deleted, or null when it can. */
export function pageDeleteBlock(slug: string): string | null {
  if (PROTECTED_PAGES.includes(slug)) {
    return `The shop needs the page "${slug}" for one of its fixed addresses (the home page, a product, a collection, the cart, the search, the blog or the checkout). Without it that address would show "not found" to every visitor. Change its content instead.`;
  }
  if (slug.startsWith(PROTECTED_PAGE_PREFIX)) {
    return `Pages whose slug starts with "${PROTECTED_PAGE_PREFIX}" belong to the account area and the track-order page of the shop. The API never deletes them. Change its content instead.`;
  }
  return null;
}

/**
 * An id for a new section that no section of the page has: the type as a slug plus the first free
 * number ("hero-1", "hero-2"). The storefront uses the id as a key, so it must not repeat on a page.
 */
export function uniqueSectionId(page: PageJson, type: string): string {
  const base =
    type
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section';
  const taken = new Set(page.sections.map((section) => section.id));
  for (let number = 1; ; number += 1) {
    const id = `${base}-${number}`;
    if (!taken.has(id)) return id;
  }
}

/** The page with a new, empty section at the end. The type is kept as typed, trimmed. */
export function addSection(page: PageJson, type: string): PageJson {
  const name = type.trim();
  const section: SectionJson = { id: uniqueSectionId(page, name), type: name, props: {} };
  return { ...page, sections: [...page.sections, section] };
}

/** Every section type the pages use, each once, in alphabetical order. */
export function sectionTypes(pages: readonly PageJson[]): string[] {
  const types = new Set<string>();
  for (const page of pages) {
    for (const section of page.sections) {
      if (typeof section.type === 'string' && section.type.trim()) types.add(section.type);
    }
  }
  return [...types].sort((a, b) => a.localeCompare(b));
}

/**
 * The body of a new page. Without a source it has no sections. With one it is the source as it was
 * read, every key in its place, with only the slug and the title replaced.
 */
export function newPage(slug: string, title: string, source?: PageJson): PageJson {
  if (!source) return { slug, title: title.trim(), sections: [] };
  return { ...source, slug, title: title.trim() };
}
