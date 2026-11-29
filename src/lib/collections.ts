import { moveItem } from './content';
import { MAX_MINOR_UNITS } from './money';
import type { AdminCollection } from './schemas';

/**
 * Pure helpers for the collection screens: the ordered product list, and what a form sends.
 * The API takes `productHandles` as the whole list in its new order, so adding, removing and moving are
 * all changes to one list here.
 */

export const COLLECTION_LIMITS = { title: 255, description: 5000, image: 2000, products: 1000 } as const;

/** The list with the handle at the end. A handle that is already in it is not added twice. */
export function addProduct(handles: readonly string[], handle: string): string[] {
  return handles.includes(handle) ? [...handles] : [...handles, handle];
}

export function removeProduct(handles: readonly string[], handle: string): string[] {
  return handles.filter((entry) => entry !== handle);
}

/** The list with the product at `index` moved up (-1) or down (1). Out of range = the same list. */
export function moveProduct(handles: readonly string[], index: number, delta: -1 | 1): string[] {
  return moveItem(handles, index, delta);
}

export function sameOrder(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((handle, index) => handle === b[index]);
}

export type PositionParse = { ok: true; position: number } | { ok: false; message: string };

/** The place in the list of collections: a whole number, 0 or more. */
export function parsePosition(text: string): PositionParse {
  const value = text.trim();
  if (!/^\d+$/.test(value)) return { ok: false, message: 'The position is a whole number, 0 or more.' };
  if (value.replace(/^0+(?=\d)/, '').length > String(MAX_MINOR_UNITS).length || Number(value) > MAX_MINOR_UNITS) {
    return { ok: false, message: 'The number is too large.' };
  }
  return { ok: true, position: Number(value) };
}

/** What the admin typed on a collection screen */
export interface CollectionForm {
  title: string;
  description: string;
  /** A URL or a path; empty for no image */
  image: string;
  /** Empty on a new collection means "after every collection there is" */
  position: string;
  productHandles: string[];
}

export const EMPTY_COLLECTION: CollectionForm = {
  title: '',
  description: '',
  image: '',
  position: '',
  productHandles: [],
};

export function collectionToForm(collection: AdminCollection): CollectionForm {
  return {
    title: collection.title,
    description: collection.description,
    image: collection.image ?? '',
    position: String(collection.position),
    productHandles: [...collection.productHandles],
  };
}

export type CollectionErrors = Partial<Record<'title' | 'description' | 'image' | 'position' | 'products', string>>;

function checkTexts(form: CollectionForm): CollectionErrors {
  const errors: CollectionErrors = {};
  if (!form.title.trim()) errors.title = 'A collection needs a title.';
  else if (form.title.trim().length > COLLECTION_LIMITS.title) {
    errors.title = `Use at most ${COLLECTION_LIMITS.title} characters.`;
  }
  if (form.description.trim().length > COLLECTION_LIMITS.description) {
    errors.description = `Use at most ${COLLECTION_LIMITS.description} characters.`;
  }
  if (form.image.trim().length > COLLECTION_LIMITS.image) {
    errors.image = `Use at most ${COLLECTION_LIMITS.image} characters.`;
  }
  if (form.productHandles.length > COLLECTION_LIMITS.products) {
    errors.products = `A collection holds at most ${COLLECTION_LIMITS.products} products.`;
  }
  return errors;
}

/** `PATCH /admin/collections/:handle` */
export interface CollectionChanges {
  title?: string;
  description?: string;
  /** `null` = no image */
  image?: string | null;
  position?: number;
  /** The whole list, in its new order */
  productHandles?: string[];
}

/**
 * What differs between the form and the stored collection: the body of the `PATCH`, with only those
 * fields. The API trims texts, so spaces around a text are no change. An emptied image is `null`.
 */
export function collectionChanges(
  stored: AdminCollection,
  form: CollectionForm,
): { changes: CollectionChanges; errors: CollectionErrors } {
  const errors = checkTexts(form);
  const changes: CollectionChanges = {};
  if (form.title.trim() !== stored.title.trim()) changes.title = form.title.trim();
  if (form.description.trim() !== stored.description.trim()) changes.description = form.description.trim();
  const image = form.image.trim() || null;
  if (image !== (stored.image?.trim() || null)) changes.image = image;
  // A position that still shows what the API sent is not checked and not sent
  if (form.position.trim() !== String(stored.position)) {
    const parsed = parsePosition(form.position);
    if (!parsed.ok) errors.position = parsed.message;
    else if (parsed.position !== stored.position) changes.position = parsed.position;
  }
  if (!sameOrder(form.productHandles, stored.productHandles)) changes.productHandles = [...form.productHandles];
  return { changes, errors };
}

/** `POST /admin/collections` */
export interface NewCollectionBody {
  handle: string;
  title: string;
  description?: string;
  image?: string;
  position?: number;
  productHandles?: string[];
}

/** The body of a new collection. Empty optional fields are left out: the API has a default for each. */
export function buildNewCollection(
  handle: string,
  form: CollectionForm,
): { body: NewCollectionBody; errors: CollectionErrors } {
  const errors = checkTexts(form);
  const body: NewCollectionBody = { handle, title: form.title.trim() };
  if (form.description.trim()) body.description = form.description.trim();
  if (form.image.trim()) body.image = form.image.trim();
  if (form.position.trim()) {
    const parsed = parsePosition(form.position);
    if (!parsed.ok) errors.position = parsed.message;
    else body.position = parsed.position;
  }
  if (form.productHandles.length > 0) body.productHandles = [...form.productHandles];
  return { body, errors };
}
