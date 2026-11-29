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
