import { describe, expect, it } from 'vitest';
import {
  addProduct,
  buildNewCollection,
  collectionChanges,
  collectionToForm,
  EMPTY_COLLECTION,
  moveProduct,
  parsePosition,
  removeProduct,
  sameOrder,
} from './collections';
import type { AdminCollection } from './schemas';

const LIST = ['serum', 'cream', 'mist'];

describe('the ordered product list of a collection', () => {
  it('adds a product at the end, once', () => {
    expect(addProduct(LIST, 'oil')).toEqual(['serum', 'cream', 'mist', 'oil']);
    expect(addProduct(LIST, 'cream')).toEqual(LIST);
    expect(addProduct([], 'oil')).toEqual(['oil']);
  });

  it('removes a product and keeps the order of the rest', () => {
    expect(removeProduct(LIST, 'cream')).toEqual(['serum', 'mist']);
    expect(removeProduct(LIST, 'nothing')).toEqual(LIST);
  });

  it('moves a product up and down', () => {
    expect(moveProduct(LIST, 2, -1)).toEqual(['serum', 'mist', 'cream']);
    expect(moveProduct(LIST, 0, 1)).toEqual(['cream', 'serum', 'mist']);
  });

  it('leaves the list alone when a move would leave it', () => {
    expect(moveProduct(LIST, 0, -1)).toEqual(LIST);
    expect(moveProduct(LIST, 2, 1)).toEqual(LIST);
    expect(moveProduct(LIST, 7, -1)).toEqual(LIST);
    expect(moveProduct([], 0, 1)).toEqual([]);
  });

  it('never changes the list it was given', () => {
    const list = [...LIST];
    addProduct(list, 'oil');
    removeProduct(list, 'serum');
    moveProduct(list, 0, 1);
    expect(list).toEqual(LIST);
  });

  it('tells the same order from another one', () => {
    expect(sameOrder(LIST, [...LIST])).toBe(true);
    expect(sameOrder(LIST, ['cream', 'serum', 'mist'])).toBe(false);
    expect(sameOrder(LIST, ['serum', 'cream'])).toBe(false);
  });
});

describe('parsePosition', () => {
  it('reads a whole number from 0 up', () => {
    expect(parsePosition('0')).toEqual({ ok: true, position: 0 });
    expect(parsePosition(' 12 ')).toEqual({ ok: true, position: 12 });
    expect(parsePosition('2147483647')).toEqual({ ok: true, position: 2147483647 });
  });
  it.each(['', '-1', '1.5', 'two', '1e3', '2147483648', '99999999999999999999'])('refuses %j', (text) => {
    expect(parsePosition(text).ok).toBe(false);
  });
});

const STORED: AdminCollection = {
  id: 4,
  handle: 'skincare',
  title: 'Skincare',
  description: 'Everything for the face.',
  image: '/images/skincare.webp',
  productHandles: LIST,
  position: 2,
  updatedAt: '2026-11-28T17:56:59.061Z',
};

describe('collectionChanges', () => {
  it('sends nothing when nothing differs, spaces around a text included', () => {
    const form = collectionToForm(STORED);
    expect(collectionChanges(STORED, form)).toEqual({ changes: {}, errors: {} });
    expect(collectionChanges(STORED, { ...form, title: ' Skincare ', description: 'Everything for the face.  ' })).toEqual({
      changes: {},
      errors: {},
    });
  });

  it('sends only the fields that differ', () => {
    const form = { ...collectionToForm(STORED), title: 'Skin care', position: '0' };
    expect(collectionChanges(STORED, form).changes).toEqual({ title: 'Skin care', position: 0 });
  });

  it('sends the whole product list in its new order', () => {
    const form = { ...collectionToForm(STORED), productHandles: moveProduct(addProduct(LIST, 'oil'), 3, -1) };
    expect(collectionChanges(STORED, form).changes).toEqual({ productHandles: ['serum', 'cream', 'oil', 'mist'] });
    expect(collectionChanges(STORED, { ...form, productHandles: [] }).changes).toEqual({ productHandles: [] });
  });

  it('sends null for an emptied image and nothing for one that was already empty', () => {
    expect(collectionChanges(STORED, { ...collectionToForm(STORED), image: '  ' }).changes).toEqual({ image: null });
    const bare = { ...STORED, image: null };
    expect(collectionChanges(bare, collectionToForm(bare)).changes).toEqual({});
    expect(collectionChanges(bare, { ...collectionToForm(bare), image: ' /a.webp ' }).changes).toEqual({ image: '/a.webp' });
  });

  it('refuses an empty title and a position that is not a number, and sends neither', () => {
    const result = collectionChanges(STORED, { ...collectionToForm(STORED), title: ' ', position: 'first' });
    expect(result.errors.title).toBe('A collection needs a title.');
    expect(result.errors.position).toBeDefined();
    expect(result.changes.position).toBeUndefined();
  });
});

describe('buildNewCollection', () => {
  it('sends the handle and the title, and leaves empty fields to the defaults of the API', () => {
    expect(buildNewCollection('gift-sets', { ...EMPTY_COLLECTION, title: ' Gift sets ' })).toEqual({
      body: { handle: 'gift-sets', title: 'Gift sets' },
      errors: {},
    });
  });

  it('sends every field that is filled', () => {
    const { body, errors } = buildNewCollection('gift-sets', {
      title: 'Gift sets',
      description: ' For giving. ',
      image: ' https://cdn.example/g.webp ',
      position: '3',
      productHandles: ['serum', 'mist'],
    });
    expect(errors).toEqual({});
    expect(body).toEqual({
      handle: 'gift-sets',
      title: 'Gift sets',
      description: 'For giving.',
      image: 'https://cdn.example/g.webp',
      position: 3,
      productHandles: ['serum', 'mist'],
    });
  });

  it('reports a missing title and a bad position', () => {
    const { errors } = buildNewCollection('x', { ...EMPTY_COLLECTION, position: '-2' });
    expect(Object.keys(errors).sort()).toEqual(['position', 'title']);
  });
});
