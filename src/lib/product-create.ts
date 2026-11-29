import { checkHandle, HANDLE_MAX } from './handles';
import { parseMoney, parseStock } from './money';
import { cleanLabels } from './products';

/**
 * A new product and a new variant: from what the admin typed to the body the API takes.
 *
 * The rules are the API's (`createProductSchema` and the checks of its service), copied here so a mistake
 * shows next to its field before anything is sent:
 * - up to 3 option names, no repeats; each variant gives one value per option, in that order;
 * - a product without options has exactly one variant;
 * - no two variants with the same values, and no two with the same SKU;
 * - prices are typed amounts and go through `parseMoney` (digits of the text, no floating point).
 */

export const MAX_OPTIONS = 3;
export const MAX_VARIANTS = 100;
export const MAX_IMAGES = 50;
export const PRODUCT_LIMITS = {
  title: 255,
  subtitle: 500,
  descriptionHtml: 50_000,
  vendor: 100,
  type: 100,
  optionName: 100,
  optionValue: 100,
  sku: 100,
  image: 2000,
} as const;

/** The collection behind the main shop page. The API never adds a product to it by itself. */
export const MAIN_COLLECTION = 'all';

/** One variant as typed */
export interface VariantForm {
  /** Stable while the row lives, for React */
  key: number;
  sku: string;
  price: string;
  /** Empty for none */
  compareAt: string;
  stock: string;
  available: boolean;
  /** One text per option of the product, in the order of the options */
  values: string[];
  /** A URL or a path; empty for none. Set when the variant is made only: the API cannot change it later. */
  image: string;
}

export function emptyVariant(key: number, optionCount: number): VariantForm {
  return {
    key,
    sku: '',
    price: '',
    compareAt: '',
    stock: '0',
    available: true,
    values: Array.from({ length: optionCount }, () => ''),
    image: '',
  };
}

export interface NewProductForm {
  handle: string;
  title: string;
  subtitle: string;
  vendor: string;
  type: string;
  descriptionHtml: string;
  tags: string[];
  badges: string[];
  /** The names of the options, up to 3 */
  optionNames: string[];
  variants: VariantForm[];
  /** URLs or paths, the main image first. Empty rows are left out. */
  images: string[];
  /** Handles of the collections to list the product in */
  collections: string[];
}

/** A new product starts with one variant and in the main collection, so it shows on the shop page. */
export function emptyProduct(): NewProductForm {
  return {
    handle: '',
    title: '',
    subtitle: '',
    vendor: '',
    type: '',
    descriptionHtml: '',
    tags: [],
    badges: [],
    optionNames: [],
    variants: [emptyVariant(0, 0)],
    images: [],
    collections: [MAIN_COLLECTION],
  };
}

/** `POST /admin/products/:handle/variants`, and one entry of `variants` of a new product. Money is minor units. */
export interface NewVariantBody {
  sku: string;
  price: number;
  options?: string[];
  compareAtPrice?: number;
  inventory: number;
  available: boolean;
  /** A URL or a path. Left out for none. */
  image?: string;
}

/** `POST /admin/products` */
export interface NewProductBody {
  handle: string;
  title: string;
  vendor: string;
  type: string;
  variants: NewVariantBody[];
  subtitle?: string;
  descriptionHtml?: string;
  tags?: string[];
  badges?: string[];
  options?: string[];
  images?: string[];
  collections?: string[];
}

export interface VariantErrors {
  sku?: string;
  price?: string;
  compareAt?: string;
  stock?: string;
  image?: string;
  /** One entry per option; undefined where the value is fine */
  values: (string | undefined)[];
  /** About the row as a whole: the same values as another variant */
  row?: string;
}

export function variantHasErrors(errors: VariantErrors): boolean {
  return Boolean(
    errors.sku ||
      errors.price ||
      errors.compareAt ||
      errors.stock ||
      errors.image ||
      errors.row ||
      errors.values.some(Boolean),
  );
}

/** Every sentence of a variant's errors, each with the name of its field, for one list under the row. */
export function variantProblems(errors: VariantErrors, optionNames: readonly string[]): string[] {
  const problems: string[] = [];
  if (errors.sku) problems.push(`SKU: ${errors.sku}`);
  errors.values.forEach((message, index) => {
    if (message) problems.push(`${optionNames[index]?.trim() || `Option ${index + 1}`}: ${message}`);
  });
  if (errors.price) problems.push(`Price: ${errors.price}`);
  if (errors.compareAt) problems.push(`Compare-at price: ${errors.compareAt}`);
  if (errors.stock) problems.push(`Stock: ${errors.stock}`);
  if (errors.image) problems.push(`Image: ${errors.image}`);
  if (errors.row) problems.push(errors.row);
  return problems;
}

/**
 * One variant, checked on its own: the SKU, one value per option, the amounts and the stock.
 * `optionCount` is the number of options of the product. Null body when something is wrong.
 */
export function buildVariant(
  form: VariantForm,
  optionCount: number,
  fractionDigits: number,
): { body: NewVariantBody | null; errors: VariantErrors } {
  const errors: VariantErrors = { values: [] };
  const sku = form.sku.trim();
  if (!sku) errors.sku = 'Enter a SKU.';
  else if (sku.length > PRODUCT_LIMITS.sku) errors.sku = `Use at most ${PRODUCT_LIMITS.sku} characters.`;

  const values: string[] = [];
  for (let index = 0; index < optionCount; index += 1) {
    const value = (form.values[index] ?? '').trim();
    values.push(value);
    if (!value) errors.values[index] = 'Enter a value.';
    else if (value.length > PRODUCT_LIMITS.optionValue) {
      errors.values[index] = `Use at most ${PRODUCT_LIMITS.optionValue} characters.`;
    } else errors.values[index] = undefined;
  }

  const price = parseMoney(form.price, fractionDigits);
  if (!price.ok) errors.price = price.message;
  const compareAt = form.compareAt.trim() ? parseMoney(form.compareAt, fractionDigits) : null;
  if (compareAt && !compareAt.ok) errors.compareAt = compareAt.message;
  const stock = parseStock(form.stock);
  if (!stock.ok) errors.stock = stock.message;
  const image = form.image.trim();
  if (image.length > PRODUCT_LIMITS.image) errors.image = `Use at most ${PRODUCT_LIMITS.image} characters.`;

  if (variantHasErrors(errors) || !price.ok || !stock.ok || (compareAt && !compareAt.ok)) {
    return { body: null, errors };
  }
  const body: NewVariantBody = { sku, price: price.minorUnits, inventory: stock.units, available: form.available };
  if (optionCount > 0) body.options = values;
  if (compareAt) body.compareAtPrice = compareAt.minorUnits;
  if (image) body.image = image;
  return { body, errors };
}

export interface NewProductErrors {
  handle?: string;
  title?: string;
  subtitle?: string;
  vendor?: string;
  type?: string;
  descriptionHtml?: string;
  /** One entry per option name */
  optionNames: (string | undefined)[];
  /** About the variants as a whole: none, too many, or several without options */
  variantList?: string;
  /** One entry per variant */
  variants: VariantErrors[];
  /** One entry per image row */
  images: (string | undefined)[];
  imageList?: string;
}

const required = (value: string, what: string, max: number): string | undefined => {
  const text = value.trim();
  if (!text) return `A product needs ${what}.`;
  if (text.length > max) return `Use at most ${max} characters.`;
  return undefined;
};

/**
 * The body of `POST /admin/products` from the form, or the errors that stop it. `body` is null while
 * anything is wrong. Empty optional parts are left out of the body, so the API uses its defaults.
 */
export function buildNewProduct(
  form: NewProductForm,
  fractionDigits: number,
): { body: NewProductBody | null; errors: NewProductErrors } {
  const errors: NewProductErrors = { optionNames: [], variants: [], images: [] };
  errors.handle = checkHandle(form.handle, HANDLE_MAX.product) ?? undefined;
  errors.title = required(form.title, 'a title', PRODUCT_LIMITS.title);
  errors.vendor = required(form.vendor, 'a vendor', PRODUCT_LIMITS.vendor);
  errors.type = required(form.type, 'a type', PRODUCT_LIMITS.type);
  if (form.subtitle.trim().length > PRODUCT_LIMITS.subtitle) {
    errors.subtitle = `Use at most ${PRODUCT_LIMITS.subtitle} characters.`;
  }
  if (form.descriptionHtml.trim().length > PRODUCT_LIMITS.descriptionHtml) {
    errors.descriptionHtml = `Use at most ${PRODUCT_LIMITS.descriptionHtml.toLocaleString('en-US')} characters.`;
  }

  const names = form.optionNames.slice(0, MAX_OPTIONS).map((name) => name.trim());
  names.forEach((name, index) => {
    if (!name) errors.optionNames[index] = 'Name the option, or remove it.';
    else if (name.length > PRODUCT_LIMITS.optionName) {
      errors.optionNames[index] = `Use at most ${PRODUCT_LIMITS.optionName} characters.`;
    } else if (names.indexOf(name) !== index) errors.optionNames[index] = 'This option is named twice.';
    else errors.optionNames[index] = undefined;
  });

  if (form.variants.length === 0) errors.variantList = 'A product needs at least one variant.';
  else if (form.variants.length > MAX_VARIANTS) {
    errors.variantList = `A product has at most ${MAX_VARIANTS} variants.`;
  } else if (names.length === 0 && form.variants.length > 1) {
    errors.variantList =
      'A product without options has exactly one variant. Add an option the variants differ in (such as Size), or remove the extra variants.';
  }

  const variants: NewVariantBody[] = [];
  const skus = new Map<string, number>();
  const combinations = new Map<string, number>();
  form.variants.forEach((variant, index) => {
    const built = buildVariant(variant, names.length, fractionDigits);
    const sku = variant.sku.trim();
    if (sku && !built.errors.sku) {
      const first = skus.get(sku);
      if (first === undefined) skus.set(sku, index);
      else built.errors.sku = `Variant ${first + 1} has this SKU already.`;
    }
    const values = names.map((_, position) => (variant.values[position] ?? '').trim());
    if (names.length > 0 && values.every(Boolean)) {
      const key = JSON.stringify(values);
      const first = combinations.get(key);
      if (first === undefined) combinations.set(key, index);
      else built.errors.row = `Variant ${first + 1} has the same ${names.length === 1 ? 'value' : 'values'} already.`;
    }
    errors.variants.push(built.errors);
    if (built.body && !variantHasErrors(built.errors)) variants.push(built.body);
  });

  const images: string[] = [];
  form.images.forEach((image, index) => {
    const text = image.trim();
    if (text.length > PRODUCT_LIMITS.image) errors.images[index] = `Use at most ${PRODUCT_LIMITS.image} characters.`;
    else errors.images[index] = undefined;
    if (text) images.push(text);
  });
  if (images.length > MAX_IMAGES) errors.imageList = `A product has at most ${MAX_IMAGES} images.`;

  const invalid =
    Boolean(
      errors.handle ||
        errors.title ||
        errors.subtitle ||
        errors.vendor ||
        errors.type ||
        errors.descriptionHtml ||
        errors.variantList ||
        errors.imageList,
    ) ||
    errors.optionNames.some(Boolean) ||
    errors.images.some(Boolean) ||
    errors.variants.some(variantHasErrors);
  if (invalid) return { body: null, errors };

  const body: NewProductBody = {
    handle: form.handle,
    title: form.title.trim(),
    vendor: form.vendor.trim(),
    type: form.type.trim(),
    variants,
  };
  if (form.subtitle.trim()) body.subtitle = form.subtitle.trim();
  if (form.descriptionHtml.trim()) body.descriptionHtml = form.descriptionHtml.trim();
  const tags = cleanLabels(form.tags);
  if (tags.length > 0) body.tags = tags;
  const badges = cleanLabels(form.badges);
  if (badges.length > 0) body.badges = badges;
  if (names.length > 0) body.options = names;
  if (images.length > 0) body.images = images;
  const collections = [...new Set(form.collections)];
  if (collections.length > 0) body.collections = collections;
  return { body, errors };
}

/** Whether the admin has typed anything into a new-product form. */
export function isProductFormDirty(form: NewProductForm): boolean {
  const start = emptyProduct();
  const blankVariant = (variant: VariantForm) =>
    !variant.sku.trim() && !variant.price.trim() && !variant.compareAt.trim() && variant.stock.trim() === '0' &&
    variant.available && variant.values.every((value) => !value.trim()) && !variant.image.trim();
  return (
    [form.handle, form.title, form.subtitle, form.vendor, form.type, form.descriptionHtml].some((text) => text.trim()) ||
    form.tags.length > 0 ||
    form.badges.length > 0 ||
    form.optionNames.length > 0 ||
    form.images.some((image) => image.trim()) ||
    form.variants.length !== 1 ||
    !form.variants.every(blankVariant) ||
    form.collections.join(',') !== start.collections.join(',')
  );
}

/** The form after an option was added: every variant gets an empty value for it. */
export function addOption(form: NewProductForm): NewProductForm {
  if (form.optionNames.length >= MAX_OPTIONS) return form;
  return {
    ...form,
    optionNames: [...form.optionNames, ''],
    variants: form.variants.map((variant) => ({ ...variant, values: [...variant.values, ''] })),
  };
}

/** The form after the option at `index` was removed, with that value taken out of every variant. */
export function removeOption(form: NewProductForm, index: number): NewProductForm {
  if (index < 0 || index >= form.optionNames.length) return form;
  const without = <T,>(list: readonly T[]) => list.filter((_, position) => position !== index);
  return {
    ...form,
    optionNames: without(form.optionNames),
    variants: form.variants.map((variant) => ({ ...variant, values: without(variant.values) })),
  };
}
