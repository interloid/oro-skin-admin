import { describe, expect, it } from 'vitest';
import {
  addOption,
  buildNewProduct,
  buildVariant,
  emptyProduct,
  emptyVariant,
  isProductFormDirty,
  removeOption,
  variantProblems,
  type NewProductForm,
  type VariantForm,
} from './product-create';

const variant = (key: number, changes: Partial<VariantForm> = {}): VariantForm => ({
  ...emptyVariant(key, 0),
  sku: `SKU-${key}`,
  price: '12.50',
  ...changes,
});

const simple = (changes: Partial<NewProductForm> = {}): NewProductForm => ({
  ...emptyProduct(),
  handle: 'zz-test',
  title: 'Test serum',
  vendor: 'Oroskin',
  type: 'Serum',
  variants: [variant(0)],
  ...changes,
});

describe('buildNewProduct', () => {
  it('builds the smallest product: one variant, no options, in the main collection', () => {
    const { body, errors } = buildNewProduct(simple(), 2);
    expect(body).toEqual({
      handle: 'zz-test',
      title: 'Test serum',
      vendor: 'Oroskin',
      type: 'Serum',
      variants: [{ sku: 'SKU-0', price: 1250, inventory: 0, available: true }],
      collections: ['all'],
    });
    expect(errors.variants).toHaveLength(1);
  });

  it('starts a new form with "all" ticked, because the API adds a product to no collection by itself', () => {
    expect(emptyProduct().collections).toEqual(['all']);
    expect(buildNewProduct(simple(), 2).body?.collections).toEqual(['all']);
  });

  it('leaves collections out when every one is unticked, and sends each ticked one once', () => {
    expect(buildNewProduct(simple({ collections: [] }), 2).body).not.toHaveProperty('collections');
    expect(buildNewProduct(simple({ collections: ['all', 'makeup', 'all'] }), 2).body?.collections).toEqual(['all', 'makeup']);
  });

  it('converts typed amounts exactly, without floating point', () => {
    const { body } = buildNewProduct(
      simple({
        optionNames: ['Size'],
        variants: [
          variant(0, { price: '19.99', compareAt: '1,234.56', stock: '25', values: ['30 ml'] }),
          variant(1, { price: '.5', compareAt: '', stock: '0', values: ['50 ml'], available: false }),
          variant(2, { price: '0.07', compareAt: '12', values: ['75 ml'] }),
        ],
      }),
      2,
    );
    expect(body?.variants).toEqual([
      { sku: 'SKU-0', price: 1999, compareAtPrice: 123456, inventory: 25, available: true, options: ['30 ml'] },
      { sku: 'SKU-1', price: 50, inventory: 0, available: false, options: ['50 ml'] },
      { sku: 'SKU-2', price: 7, compareAtPrice: 1200, inventory: 0, available: true, options: ['75 ml'] },
    ]);
  });

  it('follows the decimals of the currency', () => {
    expect(buildNewProduct(simple({ variants: [variant(0, { price: '1250' })] }), 0).body?.variants[0]?.price).toBe(1250);
    const yen = buildNewProduct(simple({ variants: [variant(0, { price: '12.50' })] }), 0);
    expect(yen.body).toBeNull();
    expect(yen.errors.variants[0]?.price).toBe('This currency has no decimals.');
  });

  it.each(['', '12.345', '$12', '-1', '12,5', '1e3'])('refuses the price %j and builds nothing', (price) => {
    const { body, errors } = buildNewProduct(simple({ variants: [variant(0, { price })] }), 2);
    expect(body).toBeNull();
    expect(errors.variants[0]?.price).toBeDefined();
  });

  it('refuses a bad compare-at price and a bad stock', () => {
    const { body, errors } = buildNewProduct(simple({ variants: [variant(0, { compareAt: 'ten', stock: '1.5' })] }), 2);
    expect(body).toBeNull();
    expect(errors.variants[0]?.compareAt).toBeDefined();
    expect(errors.variants[0]?.stock).toBeDefined();
  });

  it('sends the option names trimmed and one value per option, in the order of the options', () => {
    const { body } = buildNewProduct(
      simple({
        optionNames: [' Shade ', 'Size'],
        variants: [variant(0, { values: [' Fair ', '30 ml'] }), variant(1, { values: ['Deep', '30 ml'] })],
      }),
      2,
    );
    expect(body?.options).toEqual(['Shade', 'Size']);
    expect(body?.variants.map((entry) => entry.options)).toEqual([
      ['Fair', '30 ml'],
      ['Deep', '30 ml'],
    ]);
  });

  it('leaves options out of a product without options, in the product and in its variant', () => {
    const { body } = buildNewProduct(simple(), 2);
    expect(body).not.toHaveProperty('options');
    expect(body?.variants[0]).not.toHaveProperty('options');
  });

  it('refuses several variants without an option', () => {
    const { body, errors } = buildNewProduct(simple({ variants: [variant(0), variant(1)] }), 2);
    expect(body).toBeNull();
    expect(errors.variantList).toContain('exactly one variant');
  });

  it('refuses a product without variants', () => {
    const { body, errors } = buildNewProduct(simple({ variants: [] }), 2);
    expect(body).toBeNull();
    expect(errors.variantList).toBe('A product needs at least one variant.');
  });

  it('refuses a variant that lacks a value for an option', () => {
    const { body, errors } = buildNewProduct(
      simple({ optionNames: ['Shade', 'Size'], variants: [variant(0, { values: ['Fair', ' '] })] }),
      2,
    );
    expect(body).toBeNull();
    expect(errors.variants[0]?.values).toEqual([undefined, 'Enter a value.']);
  });

  it('refuses an option without a name and an option named twice', () => {
    const { body, errors } = buildNewProduct(
      simple({ optionNames: ['Size', ' ', 'Size'], variants: [variant(0, { values: ['a', 'b', 'c'] })] }),
      2,
    );
    expect(body).toBeNull();
    expect(errors.optionNames).toEqual([undefined, 'Name the option, or remove it.', 'This option is named twice.']);
  });

  it('refuses two variants with the same values, and names the first', () => {
    const { body, errors } = buildNewProduct(
      simple({
        optionNames: ['Size'],
        variants: [variant(0, { values: ['30 ml'] }), variant(1, { values: [' 30 ml '] })],
      }),
      2,
    );
    expect(body).toBeNull();
    expect(errors.variants[0]?.row).toBeUndefined();
    expect(errors.variants[1]?.row).toBe('Variant 1 has the same value already.');
  });

  it('refuses a SKU that is used twice in the form, and an empty one', () => {
    const { body, errors } = buildNewProduct(
      simple({
        optionNames: ['Size'],
        variants: [
          variant(0, { sku: 'A-1', values: ['S'] }),
          variant(1, { sku: ' A-1 ', values: ['M'] }),
          variant(2, { sku: ' ', values: ['L'] }),
        ],
      }),
      2,
    );
    expect(body).toBeNull();
    expect(errors.variants.map((entry) => entry.sku)).toEqual([
      undefined,
      'Variant 1 has this SKU already.',
      'Enter a SKU.',
    ]);
  });

  it('checks the handle and the required texts', () => {
    const { body, errors } = buildNewProduct(simple({ handle: 'Zz Test', title: ' ', vendor: '', type: '' }), 2);
    expect(body).toBeNull();
    expect(errors.handle).toBeDefined();
    expect(errors.title).toBe('A product needs a title.');
    expect(errors.vendor).toBe('A product needs a vendor.');
    expect(errors.type).toBe('A product needs a type.');
  });

  it('sends the optional texts trimmed and only when they are filled', () => {
    const { body } = buildNewProduct(
      simple({
        subtitle: ' Light ',
        descriptionHtml: ' <p>Hi</p> ',
        tags: ['vegan', ' vegan ', 'spf'],
        badges: ['New'],
        images: [' /images/a.webp ', '', 'https://cdn.example/b.webp', '   '],
      }),
      2,
    );
    expect(body).toMatchObject({
      subtitle: 'Light',
      descriptionHtml: '<p>Hi</p>',
      tags: ['vegan', 'spf'],
      badges: ['New'],
      images: ['/images/a.webp', 'https://cdn.example/b.webp'],
    });
    const bare = buildNewProduct(simple({ images: ['', ' '] }), 2).body;
    for (const key of ['subtitle', 'descriptionHtml', 'tags', 'badges', 'images']) expect(bare).not.toHaveProperty(key);
  });
});

describe('buildVariant, for "Add variant" on a product', () => {
  it('builds a variant with one value per option of the product', () => {
    const { body } = buildVariant(variant(0, { sku: ' ZZ-2 ', price: '8', compareAt: '10', stock: '3', values: ['Rose', '50 ml'] }), 2, 2);
    expect(body).toEqual({
      sku: 'ZZ-2',
      price: 800,
      compareAtPrice: 1000,
      inventory: 3,
      available: true,
      options: ['Rose', '50 ml'],
    });
  });

  it('is null and says why when a value or the price is missing', () => {
    const { body, errors } = buildVariant(variant(0, { price: '', values: ['Rose'] }), 2, 2);
    expect(body).toBeNull();
    expect(errors.values).toEqual([undefined, 'Enter a value.']);
    expect(variantProblems(errors, ['Scent', 'Size'])).toEqual(['Size: Enter a value.', 'Price: Enter an amount.']);
  });

  it('sends the image trimmed when there is one, and leaves it out when empty', () => {
    const url = 'http://localhost:4000/uploads/products/2026/11/rose-3f9c1a0b7d24.webp';
    expect(buildVariant(variant(0, { image: ` ${url} ` }), 0, 2).body?.image).toBe(url);
    expect(buildVariant(variant(0, { image: '  ' }), 0, 2).body).not.toHaveProperty('image');
  });

  it('refuses an image address over 2000 characters', () => {
    const { body, errors } = buildVariant(variant(0, { image: `https://x.example/${'a'.repeat(2000)}` }), 0, 2);
    expect(body).toBeNull();
    expect(variantProblems(errors, [])).toEqual(['Image: Use at most 2000 characters.']);
  });
});

describe('the options of the form', () => {
  it('adds an option with an empty value in every variant, up to three', () => {
    let form = simple({ variants: [variant(0), variant(1)] });
    form = addOption(form);
    expect(form.optionNames).toEqual(['']);
    expect(form.variants.map((entry) => entry.values)).toEqual([[''], ['']]);
    form = addOption(addOption(addOption(form)));
    expect(form.optionNames).toHaveLength(3);
    expect(form.variants[0]?.values).toHaveLength(3);
  });

  it('removes an option together with its value in every variant', () => {
    const form = removeOption(
      simple({
        optionNames: ['Shade', 'Size'],
        variants: [variant(0, { values: ['Fair', '30 ml'] }), variant(1, { values: ['Deep', '50 ml'] })],
      }),
      0,
    );
    expect(form.optionNames).toEqual(['Size']);
    expect(form.variants.map((entry) => entry.values)).toEqual([['30 ml'], ['50 ml']]);
    expect(buildNewProduct(form, 2).body?.variants.map((entry) => entry.options)).toEqual([['30 ml'], ['50 ml']]);
  });
});

describe('isProductFormDirty', () => {
  it('is clean for a fresh form and dirty after any entry', () => {
    expect(isProductFormDirty(emptyProduct())).toBe(false);
    expect(isProductFormDirty({ ...emptyProduct(), title: 'x' })).toBe(true);
    expect(isProductFormDirty({ ...emptyProduct(), collections: [] })).toBe(true);
    expect(isProductFormDirty(addOption(emptyProduct()))).toBe(true);
    expect(isProductFormDirty({ ...emptyProduct(), variants: [variant(0)] })).toBe(true);
    expect(isProductFormDirty({ ...emptyProduct(), variants: [{ ...emptyVariant(0, 0), image: '/images/a.webp' }] })).toBe(true);
  });
});
